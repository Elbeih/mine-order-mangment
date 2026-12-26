"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ErrorKey } from "@/lib/i18n/dictionaries";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, parseForm, signupSchema, type FormState } from "@/lib/validation";

const AUTH_ERRORS: Record<string, ErrorKey> = {
  invalid_credentials: "invalidCredentials",
  email_not_confirmed: "emailNotConfirmed",
  user_already_exists: "userExists",
  email_exists: "userExists",
  email_address_invalid: "email",
  weak_password: "weakPassword",
  over_request_rate_limit: "rateLimit",
  over_email_send_rate_limit: "rateLimit",
};

function authMessage(error: { code?: string; message: string }): ErrorKey {
  const known = AUTH_ERRORS[error.code ?? ""];
  if (!known) console.error("Auth error:", error.code, error.message);
  return known ?? "unexpected";
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const form = parseForm(loginSchema, formData);
  if (form.state) return form.state;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(form.data);
  if (error) return { message: authMessage(error), values: form.values };
  redirect("/orders");
}

export async function loginAsDemo(): Promise<FormState> {
  const { DEMO_EMAIL, DEMO_PASSWORD } = process.env;
  if (!DEMO_EMAIL || !DEMO_PASSWORD) return { message: "unexpected" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
  if (error) return { message: authMessage(error) };
  redirect("/orders");
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const form = parseForm(signupSchema, formData);
  if (form.state) return form.state;

  const { email, password, full_name } = form.data;
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name }, emailRedirectTo: origin ? `${origin}/auth/callback` : undefined },
  });
  if (error) return { message: authMessage(error), values: form.values };
  // No session means the project asks people to confirm their email first.
  if (!data.session) return { checkEmail: true };
  redirect("/orders");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function setLanguage(formData: FormData) {
  const lang = formData.get("lang") === "ar" ? "ar" : "en";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
