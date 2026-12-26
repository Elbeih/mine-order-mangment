import { getI18n } from "@/lib/i18n/server";

/** Confirms the last action. `notice` comes from the URL, so unknown values show nothing. */
export async function Notice({ notice }: { notice?: string }) {
  const { t } = await getI18n();
  if (notice !== "created" && notice !== "updated" && notice !== "deleted") return null;
  return (
    <p role="status" className="mb-6 border-s-4 border-ink bg-sheet px-4 py-3 font-medium">
      {t.notice[notice]}
    </p>
  );
}
