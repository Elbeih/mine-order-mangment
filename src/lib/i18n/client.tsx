"use client";

import { createContext, useContext } from "react";
import { dictionaries, type Lang } from "./dictionaries";

const LangContext = createContext<Lang>("en");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext value={lang}>{children}</LangContext>;
}

export function useI18n() {
  const lang = useContext(LangContext);
  return { lang, t: dictionaries[lang] };
}
