"use client";

import { useRef, useState, useTransition } from "react";
import { deleteOrder } from "@/actions/orders";
import { useI18n } from "@/lib/i18n/client";
import type { ErrorKey } from "@/lib/i18n/dictionaries";

export function DeleteOrder({ id }: { id: string }) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<ErrorKey>();
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(undefined);
    startTransition(async () => {
      const result = await deleteOrder(id);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <>
      <button type="button" className="link min-h-11 text-danger" onClick={() => dialog.current?.showModal()}>
        {t.orders.delete}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        className="m-auto w-[min(28rem,calc(100%-2rem))] border border-rule bg-sheet p-6 text-ink backdrop:bg-ink/60"
      >
        <h2 id="delete-title" className="text-xl">
          {t.orders.deleteQuestion}
        </h2>
        <p className="mt-2 mb-6">{t.orders.deleteWarning}</p>
        <p role="alert" className="font-medium text-danger">
          {error && t.errors[error]}
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-danger" disabled={pending} onClick={confirm}>
            {pending ? t.orders.deleting : t.orders.delete}
          </button>
          <button type="button" className="btn btn-plain" disabled={pending} onClick={() => dialog.current?.close()}>
            {t.orders.keep}
          </button>
        </div>
      </dialog>
    </>
  );
}
