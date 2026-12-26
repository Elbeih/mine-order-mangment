import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

/**
 * Every protected page and action calls this. proxy.ts only improves the
 * experience; this check and the database policies are the real protection.
 */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const { email, user_metadata } = data.claims;
  const name = typeof user_metadata?.full_name === "string" ? user_metadata.full_name : "";
  return { supabase, user: { id: data.claims.sub, name: name || email || "" } };
}
