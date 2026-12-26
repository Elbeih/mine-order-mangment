import type { Lang } from "./i18n/dictionaries";

// Arabic text with 0-9 digits, as used on most Egyptian business software.
const locale = { en: "en-EG", ar: "ar-EG-u-nu-latn" } as const;

export function formatMoney(value: number, lang: Lang) {
  return new Intl.NumberFormat(locale[lang], { style: "currency", currency: "EGP" }).format(value);
}

export function formatNumber(value: number, lang: Lang) {
  return new Intl.NumberFormat(locale[lang]).format(value);
}

export function formatDate(value: string, lang: Lang, withTime = false) {
  return new Intl.DateTimeFormat(locale[lang], {
    dateStyle: "medium",
    ...(withTime && { timeStyle: "short" }),
    timeZone: "Africa/Cairo",
  }).format(new Date(value));
}
