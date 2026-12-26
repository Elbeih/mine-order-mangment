"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updateStatus } from "@/actions/orders";
import type { OrderStatus } from "@/lib/database.types";
import { useI18n } from "@/lib/i18n/client";
import type { ErrorKey } from "@/lib/i18n/dictionaries";
import { ORDER_STATUSES } from "@/lib/validation";
import { STATUS_PAPER } from "./status";

/** Changes the status right away, and goes back to the saved one if it fails. */
export function StatusSelect({ id, orderNumber, status }: { id: string; orderNumber: number; status: OrderStatus }) {
  const { t } = useI18n();
  const [shown, setShown] = useOptimistic(status);
  const [error, setError] = useState<ErrorKey>();
  const [pending, startTransition] = useTransition();

  function change(next: OrderStatus) {
    setError(undefined);
    startTransition(async () => {
      setShown(next);
      try {
        const result = await updateStatus(id, next);
        if (result.error) setError(result.error);
      } catch {
        setError("unexpected");
      }
    });
  }

  return (
    <div>
      <select
        aria-label={`${t.orders.statusOf} ${orderNumber}`}
        className={`min-h-11 w-full min-w-32 rounded-sm border border-ink/40 px-2 font-medium md:min-h-9 ${STATUS_PAPER[shown]}`}
        value={shown}
        disabled={pending}
        onChange={(event) => change(event.target.value as OrderStatus)}
      >
        {ORDER_STATUSES.map((value) => (
          <option key={value} value={value} className="bg-sheet">
            {t.status[value]}
          </option>
        ))}
      </select>
      <p role="alert" className="text-sm font-medium text-danger">
        {error && t.errors[error]}
      </p>
    </div>
  );
}
