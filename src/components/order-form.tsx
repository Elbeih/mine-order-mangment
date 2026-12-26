"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useI18n } from "@/lib/i18n/client";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage } from "./field";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  mode: "create" | "edit";
  values?: Record<string, string>;
};

export function OrderForm({ action, mode, values = {} }: Props) {
  const { t } = useI18n();
  const [state, formAction, pending] = useActionState(action, {});
  const idle = mode === "create" ? t.orders.add : t.orders.save;
  const busy = mode === "create" ? t.orders.adding : t.orders.saving;

  return (
    <form action={formAction} noValidate className="grid gap-5">
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="customer_name" label={t.orders.customer} defaultValue={values.customer_name} state={state} />
        <Field
          name="customer_phone"
          type="tel"
          dir="ltr"
          label={t.orders.phone}
          defaultValue={values.customer_phone}
          state={state}
        />
      </div>
      <Field name="product_name" label={t.orders.product} defaultValue={values.product_name} state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          name="quantity"
          inputMode="numeric"
          label={t.orders.quantity}
          defaultValue={values.quantity ?? "1"}
          state={state}
        />
        <Field
          name="unit_price"
          inputMode="decimal"
          label={t.orders.price}
          defaultValue={values.unit_price}
          state={state}
        />
      </div>
      <Field
        name="notes"
        multiline
        label={`${t.orders.notes} (${t.orders.optional})`}
        defaultValue={values.notes}
        state={state}
      />
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={pending}>
          {pending ? busy : idle}
        </button>
        {mode === "create" && (
          <Link href="/orders" className="btn btn-plain">
            {t.orders.cancel}
          </Link>
        )}
      </div>
    </form>
  );
}
