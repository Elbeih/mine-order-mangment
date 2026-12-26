"use client";

import { useEffect } from "react";
import { useI18n } from "@/lib/i18n/client";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);

  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-2xl">{t.page.errorTitle}</h1>
      <p className="mt-2 mb-6">{t.page.errorBody}</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        {t.page.retry}
      </button>
    </main>
  );
}
