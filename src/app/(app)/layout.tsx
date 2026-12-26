import Link from "next/link";
import { logout } from "@/actions/auth";
import { LanguageSwitch } from "@/components/language-switch";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ user }, { t }] = await Promise.all([requireUser(), getI18n()]);
  return (
    <>
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 py-2">
          <Link href="/orders" className="me-auto text-lg font-semibold">
            {t.appName}
          </Link>
          <bdi className="hidden max-w-56 truncate text-ink-soft sm:inline">{user.name}</bdi>
          <LanguageSwitch />
          <form action={logout}>
            <button className="link min-h-11">{t.auth.logout}</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </>
  );
}
