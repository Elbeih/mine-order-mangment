"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, loginAsDemo, signup } from "@/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import type { FormState } from "@/lib/validation";
import { Field, FormMessage } from "./field";

export function LoginForm({ demo, initial }: { demo: boolean; initial: FormState }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(login, initial);
  const [demoState, demoAction, demoPending] = useActionState(loginAsDemo, {});

  return (
    <>
      <h1 className="mb-6 text-2xl">{t.auth.login}</h1>
      <form action={action} noValidate className="grid gap-4">
        <FormMessage state={state} />
        <Field name="email" type="email" dir="ltr" autoComplete="email" label={t.auth.email} state={state} />
        <Field
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          label={t.auth.password}
          state={state}
        />
        <button className="btn btn-primary" disabled={pending || demoPending}>
          {pending ? t.auth.loggingIn : t.auth.login}
        </button>
      </form>
      {demo && (
        <form action={demoAction} className="mt-3 grid gap-3">
          <button className="btn btn-plain" disabled={pending || demoPending}>
            {demoPending ? t.auth.loggingIn : t.auth.demo}
          </button>
          <FormMessage state={demoState} />
        </form>
      )}
      <p className="mt-6">
        {t.auth.noAccount}{" "}
        <Link href="/signup" className="link">
          {t.auth.signup}
        </Link>
      </p>
    </>
  );
}

export function SignupForm() {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(signup, {});

  if (state.checkEmail) {
    return (
      <div role="status">
        <h1 className="mb-2 text-2xl">{t.auth.checkEmailTitle}</h1>
        <p className="mb-6">{t.auth.checkEmail}</p>
        <Link href="/login" className="btn btn-primary">
          {t.auth.login}
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="mb-6 text-2xl">{t.auth.signup}</h1>
      <form action={action} noValidate className="grid gap-4">
        <FormMessage state={state} />
        <Field name="full_name" autoComplete="name" label={t.auth.fullName} state={state} />
        <Field name="email" type="email" dir="ltr" autoComplete="email" label={t.auth.email} state={state} />
        <Field
          name="password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          label={t.auth.password}
          hint={t.auth.passwordHint}
          state={state}
        />
        <button className="btn btn-primary" disabled={pending}>
          {pending ? t.auth.creating : t.auth.signup}
        </button>
      </form>
      <p className="mt-6">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="link">
          {t.auth.login}
        </Link>
      </p>
    </>
  );
}
