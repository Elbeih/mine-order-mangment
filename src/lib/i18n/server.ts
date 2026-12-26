import "server-only";
import { cookies } from "next/headers";
import { dictionaries, type Lang } from "./dictionaries";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "ar" ? "ar" : "en";
}

export async function getI18n() {
  const lang = await getLang();
  return { lang, t: dictionaries[lang] };
}
