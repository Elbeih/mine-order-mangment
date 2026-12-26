"use client";

import { useI18n } from "@/lib/i18n/client";
import type { FormState } from "@/lib/validation";

type Props = {
  name: string;
  label: string;
  state: FormState;
  hint?: string;
  multiline?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement>;

/** A labelled input that shows its own error and keeps what was typed. */
export function Field({ name, label, state, hint, multiline, defaultValue, ...input }: Props) {
  const { t } = useI18n();
  const error = state.errors?.[name];
  const describedBy = [error && `${name}-error`, hint && `${name}-hint`].filter(Boolean).join(" ");
  const shared = {
    id: name,
    name,
    className: "field",
    defaultValue: state.values?.[name] ?? defaultValue,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy || undefined,
  };

  return (
    <div>
      <label htmlFor={name} className="mb-1 block font-medium">
        {label}
      </label>
      {multiline ? <textarea {...shared} rows={3} maxLength={500} /> : <input {...shared} {...input} />}
      {hint && (
        <p id={`${name}-hint`} className="mt-1 text-sm text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm font-medium text-danger">
          {t.errors[error]}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="empty:hidden">
      {state.message && (
        <p className="border-s-4 border-danger bg-cancelled/40 px-3 py-2">{t.errors[state.message]}</p>
      )}
    </div>
  );
}
