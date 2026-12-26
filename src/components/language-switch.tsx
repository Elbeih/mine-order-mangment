import { setLanguage } from "@/actions/auth";
import { getI18n } from "@/lib/i18n/server";

export async function LanguageSwitch() {
  const { lang, t } = await getI18n();
  const other = lang === "ar" ? "en" : "ar";
  return (
    <form action={setLanguage}>
      <button name="lang" value={other} lang={other} className="link min-h-11">
        {t.switchLanguage}
      </button>
    </form>
  );
}
