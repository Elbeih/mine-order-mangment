import { LanguageSwitch } from "@/components/language-switch";
import { getI18n } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getI18n();
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-20">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-lg font-semibold">{t.appName}</p>
        <LanguageSwitch />
      </div>
      {/* Four copies of one order form, stacked with their edges showing. */}
      <div className="border border-rule bg-cancelled pb-2">
        <div className="bg-completed pb-2">
          <div className="bg-processing pb-2">
            <div className="bg-pending pb-2">
              <div className="bg-sheet p-6 sm:p-8">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
