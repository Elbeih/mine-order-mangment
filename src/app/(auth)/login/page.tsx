import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-form";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.login };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const demo = Boolean(process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD);
  return <LoginForm demo={demo} initial={error === "confirm" ? { message: "confirmFailed" } : {}} />;
}
