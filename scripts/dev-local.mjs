// Runs the app without a Supabase account: `npm run dev:local`
//
// It loads the real migration into PGlite (PostgreSQL compiled to run inside
// Node.js) and answers the few Supabase API calls this app makes. The database
// rules are the real ones; only the API in front of them is a stand-in.
// Data lives in memory and is reset on every start. Never used in production.
import { spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { PGlite, types } from "@electric-sql/pglite";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const demo = { email: "demo@example.com", password: "demo-password" };

// --- Database ---------------------------------------------------------------
const db = await PGlite.create({ parsers: { [types.NUMERIC]: Number, [types.INT8]: Number } });

// What Supabase provides before any migration runs.
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    password_hash text not null,
    raw_user_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.user_id', true), '')::uuid
  $$;
  grant usage on schema auth, public to anon, authenticated;
`);
for (const file of readdirSync(new URL("supabase/migrations/", root)).sort()) {
  await db.exec(read(`supabase/migrations/${file}`));
}
await db.exec(read("supabase/seed.sql"));

// --- Accounts ---------------------------------------------------------------
const secret = randomBytes(32);
const refreshTokens = new Map();
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const signature = (text) => createHmac("sha256", secret).update(text).digest("base64url");

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
}

function passwordMatches(password, stored) {
  const candidate = hashPassword(password, stored.split(":")[0]);
  return timingSafeEqual(Buffer.from(candidate), Buffer.from(stored));
}

async function addUser({ email, password, data = {} }) {
  const { rows } = await db.query(
    "insert into auth.users (email, password_hash, raw_user_meta_data) values ($1, $2, $3) returning *",
    [email, hashPassword(password), data],
  );
  return rows[0];
}

const findUser = async (column, value) =>
  (await db.query(`select * from auth.users where ${column} = $1`, [value])).rows[0];

const publicUser = (user) => ({
  id: user.id,
  email: user.email,
  aud: "authenticated",
  role: "authenticated",
  user_metadata: user.raw_user_meta_data,
  app_metadata: {},
});

function newSession(user) {
  const now = Math.floor(Date.now() / 1000);
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    ...publicUser(user),
    sub: user.id,
    session_id: randomUUID(),
    iat: now,
    exp: now + 3600,
  })}`;
  const refresh_token = randomUUID();
  refreshTokens.set(refresh_token, user.id);
  return {
    access_token: `${token}.${signature(token)}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token,
    user: publicUser(user),
  };
}

function userIdFrom(request) {
  const [header, payload, sign] = (request.headers.authorization ?? "").replace("Bearer ", "").split(".");
  if (!sign || sign !== signature(`${header}.${payload}`)) return null;
  const claims = JSON.parse(Buffer.from(payload, "base64url"));
  return claims.exp * 1000 > Date.now() ? claims.sub : null;
}

async function handleAuth(path, url, request, body) {
  if (path === "signup") {
    if (await findUser("email", body.email)) return [422, { code: "user_already_exists", message: "Already registered" }];
    return [200, newSession(await addUser(body))];
  }
  if (path === "token") {
    let user;
    if (url.searchParams.get("grant_type") === "refresh_token") {
      user = await findUser("id", refreshTokens.get(body.refresh_token) ?? null);
      if (!user) return [400, { code: "refresh_token_not_found", message: "Invalid refresh token" }];
    } else {
      user = await findUser("email", body.email);
      if (!user || !passwordMatches(body.password, user.password_hash)) {
        return [400, { code: "invalid_credentials", message: "Invalid login credentials" }];
      }
    }
    return [200, newSession(user)];
  }
  if (path === "user") {
    const user = await findUser("id", userIdFrom(request));
    return user ? [200, publicUser(user)] : [403, { code: "bad_jwt", message: "Invalid token" }];
  }
  if (path === "logout") return [204];
  return [404, { message: "Not found" }];
}

// --- Data API: only the query features this app uses --------------------------
const name = (value) => {
  if (!/^[a-z_]+$/.test(value)) throw new Error(`Unsupported name: ${value}`);
  return value;
};

function selectList(table, select) {
  const author = table === "orders" ? "created_by" : "changed_by";
  return select
    .split(",")
    .map((column) => {
      if (column === "*") return "t.*";
      if (column === "author:profiles(full_name)") {
        return `(select json_build_object('full_name', p.full_name) from public.profiles p where p.id = t.${author}) as author`;
      }
      return `t.${name(column)}`;
    })
    .join(", ");
}

async function handleData(tableName, url, request, body) {
  const table = name(tableName);
  const userId = userIdFrom(request);
  const params = url.searchParams;
  const values = [];
  const conditions = [];

  for (const [column, filter] of params) {
    if (["select", "order", "limit", "offset", "columns"].includes(column)) continue;
    const [, operator, value] = filter.match(/^(eq|ilike)\.(.*)$/s) ?? [];
    if (!operator) throw new Error(`Unsupported filter: ${filter}`);
    values.push(value);
    conditions.push(`t.${name(column)}::text ${operator === "eq" ? "=" : "ilike"} $${values.length}`);
  }
  const where = conditions.length ? ` where ${conditions.join(" and ")}` : "";
  const columns = selectList(table, params.get("select") ?? "*");
  const bind = (value) => `$${values.push(value)}`;

  return db.transaction(async (tx) => {
    // Same as Supabase: run as the caller's role, so policies and grants apply.
    await tx.query("select set_config('request.user_id', $1, true)", [userId ?? ""]);
    await tx.exec(`set local role ${userId ? "authenticated" : "anon"}`);

    let rows;
    const headers = {};
    if (request.method === "GET") {
      const count = (await tx.query(`select count(*) as n from public.${table} t${where}`, values)).rows[0].n;
      const offset = Number(params.get("offset") ?? 0);
      if (offset > 0 && offset >= count) return [416, { code: "PGRST103", message: "Range not satisfiable" }];
      const [orderColumn, direction] = (params.get("order") ?? "").split(".");
      const order = orderColumn ? ` order by t.${name(orderColumn)} ${direction === "desc" ? "desc" : "asc"}` : "";
      const limit = params.has("limit") ? ` limit ${Number(params.get("limit"))}` : "";
      const sql = `select ${columns} from public.${table} t${where}${order}${limit} offset ${offset}`;
      rows = (await tx.query(sql, values)).rows;
      headers["content-range"] = `${rows.length ? `${offset}-${offset + rows.length - 1}` : "*"}/${count}`;
    } else if (request.method === "POST") {
      const fields = Object.keys(body).map(name);
      const inputs = fields.map((field) => bind(body[field]));
      const sql = `insert into public.${table} as t (${fields}) values (${inputs}) returning ${columns}`;
      rows = (await tx.query(sql, values)).rows;
    } else if (request.method === "PATCH") {
      const changes = Object.keys(body).map((field) => `${name(field)} = ${bind(body[field])}`);
      rows = (await tx.query(`update public.${table} t set ${changes}${where} returning ${columns}`, values)).rows;
    } else if (request.method === "DELETE" && where) {
      await tx.query(`delete from public.${table} t${where}`, values);
      return [204];
    } else {
      return [405, { message: "Not supported" }];
    }

    if (!request.headers.accept?.includes("pgrst.object")) return [200, rows, headers];
    if (rows.length === 1) return [200, rows[0]];
    return [406, { code: "PGRST116", message: "Not one row", details: `The result contains ${rows.length} rows` }];
  });
}

const api = createServer(async (request, response) => {
  let result;
  try {
    let text = "";
    for await (const chunk of request) text += chunk;
    const body = text ? JSON.parse(text) : {};
    const url = new URL(request.url, "http://localhost");
    const [, service, path] = url.pathname.match(/^\/(auth|rest)\/v1\/([^/]+)$/) ?? [];
    if (service === "auth") result = await handleAuth(path, url, request, body);
    else if (service === "rest") result = await handleData(path, url, request, body);
    else result = [404, { message: "Not found" }];
  } catch (error) {
    result = [400, { code: error.code, message: error.message }];
  }
  const [status, payload, headers] = result;
  response.writeHead(status, {
    "content-type": "application/json",
    "x-supabase-api-version": "2024-01-01",
    ...headers,
  });
  response.end(payload === undefined ? undefined : JSON.stringify(payload));
});

// --- Start ------------------------------------------------------------------
await addUser({ ...demo, data: { full_name: "Demo User" } });
await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));

console.log(`\nLocal mode: temporary database, reset on every start.\nDemo login: ${demo.email} / ${demo.password}\n`);

const next = spawn(
  process.execPath,
  [fileURLToPath(new URL("node_modules/next/dist/bin/next", root)), "dev", ...process.argv.slice(2)],
  {
    cwd: fileURLToPath(root),
    stdio: "inherit",
    env: {
      ...process.env,
      SUPABASE_URL: `http://127.0.0.1:${api.address().port}`,
      SUPABASE_PUBLISHABLE_KEY: "local",
      DEMO_EMAIL: demo.email,
      DEMO_PASSWORD: demo.password,
    },
  },
);
next.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => next.kill(signal));
