import type { Metadata } from "next";
import { SignupForm } from "@/components/auth-form";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.signup };
}

export default function SignupPage() {
  return <SignupForm />;
}
