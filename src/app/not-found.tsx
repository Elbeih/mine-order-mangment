import Link from "next/link";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-2xl">{t.page.notFoundTitle}</h1>
      <p className="mt-2 mb-6">{t.page.notFoundBody}</p>
      <Link href="/orders" className="btn btn-primary">
        {t.orders.back}
      </Link>
    </main>
  );
}
