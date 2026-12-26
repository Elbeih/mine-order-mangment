import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/notice";
import { STATUS_PAPER } from "@/components/status";
import { StatusSelect } from "@/components/status-select";
import { requireUser } from "@/lib/auth";
import type { OrderStatus } from "@/lib/database.types";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { ORDER_STATUSES, statusSchema, toSearchPattern } from "@/lib/validation";

const PAGE_SIZE = 10;
const COLUMNS = "id, order_number, customer_name, customer_phone, product_name, quantity, total, status, created_at";

type Params = Record<"q" | "status" | "page" | "notice", string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.orders.title };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function ordersUrl({ q, status, page }: { q?: string; status?: OrderStatus; page?: number }) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (page && page > 1) params.set("page", String(page));
  return params.size ? `/orders?${params}` : "/orders";
}

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const [{ supabase }, { lang, t }, params] = await Promise.all([requireUser(), getI18n(), searchParams]);

  // Everything in the URL is untrusted, so bad values fall back to the defaults.
  const q = one(params.q).trim().slice(0, 100);
  const status = statusSchema.safeParse(one(params.status)).data;
  const page = /^[1-9]\d{0,5}$/.test(one(params.page)) ? Number(one(params.page)) : 1;

  let query = supabase
    .from("orders")
    .select(COLUMNS, { count: "exact" })
    .order("order_number", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("search_text", toSearchPattern(q));

  const [orders, counts] = await Promise.all([
    query,
    supabase.from("order_status_counts").select("status, order_count, total_value"),
  ]);

  // PGRST103: the requested page is past the end, for example after a delete.
  if (orders.error?.code === "PGRST103") redirect(ordersUrl({ q, status }));
  if (orders.error) throw new Error(orders.error.message);
  if (counts.error) throw new Error(counts.error.message);

  const rows = orders.data;
  const pageCount = Math.max(1, Math.ceil((orders.count ?? 0) / PAGE_SIZE));
  const summary = ORDER_STATUSES.map((value) => {
    const row = counts.data.find((item) => item.status === value);
    return { status: value, count: row?.order_count ?? 0, value: row?.total_value ?? 0 };
  });
  const tabs = [
    {
      status: undefined,
      label: t.orders.all,
      paper: "bg-sheet",
      count: summary.reduce((sum, item) => sum + item.count, 0),
      value: summary.reduce((sum, item) => sum + item.value, 0),
    },
    ...summary.map((item) => ({ ...item, label: t.status[item.status], paper: STATUS_PAPER[item.status] })),
  ];

  return (
    <>
      <Notice notice={one(params.notice)} />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl">{t.orders.title}</h1>
        <Link href="/orders/new" className="btn btn-primary">
          {t.orders.add}
        </Link>
      </div>

      {/* Summary and filter in one: each tab is a coloured copy filed behind the list. */}
      <nav aria-label={t.orders.filterLabel} className="-mx-4 overflow-x-auto px-4 pt-2">
        <ul className="flex min-w-max items-end gap-1 md:min-w-0">
          {tabs.map((tab) => {
            const active = tab.status === status;
            return (
              <li key={tab.label} className="md:flex-1">
                <Link
                  href={ordersUrl({ q, status: tab.status })}
                  aria-current={active ? "page" : undefined}
                  className={`block min-w-36 rounded-t-md px-4 -outline-offset-4! ${tab.paper} ${
                    active ? "pt-4 pb-4 font-semibold" : "pt-2 pb-3 hover:pb-4"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    {tab.label}
                    <span className="text-2xl font-semibold tabular-nums">{formatNumber(tab.count, lang)}</span>
                  </span>
                  <span className="block text-sm font-normal tabular-nums">{formatMoney(tab.value, lang)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section className={`pt-2 ${status ? STATUS_PAPER[status] : "bg-sheet"}`}>
        <div className="bg-sheet">
          <form role="search" action="/orders" className="flex flex-wrap items-center gap-3 border-b border-rule p-4">
            {status && <input type="hidden" name="status" value={status} />}
            <input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              maxLength={100}
              aria-label={t.orders.search}
              placeholder={t.orders.searchPlaceholder}
              className="field min-w-0 flex-1 basis-56 placeholder:text-ink-soft"
            />
            <button className="btn btn-plain">{t.orders.search}</button>
            {q && (
              <Link href={ordersUrl({ status })} className="link">
                {t.orders.clear}
              </Link>
            )}
          </form>

          {rows.length === 0 ? (
            <div className="px-4 py-16 text-center">
              <h2 className="text-xl">{q || status ? t.orders.noMatchTitle : t.orders.emptyTitle}</h2>
              <p className="mt-1">{q || status ? t.orders.noMatchBody : t.orders.emptyBody}</p>
            </div>
          ) : (
            <table className="block w-full md:table">
              <thead className="sr-only md:not-sr-only md:table-header-group">
                <tr className="border-b border-rule text-start text-sm">
                  {[t.orders.order, t.orders.customer, t.orders.product].map((heading) => (
                    <th key={heading} scope="col" className="px-4 py-3 text-start font-medium">
                      {heading}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3 text-end font-medium">
                    {t.orders.total}
                  </th>
                  <th scope="col" className="w-48 px-4 py-3 text-start font-medium">
                    {t.orders.statusLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {rows.map((order) => (
                  <tr
                    key={order.id}
                    className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-rule p-4 last:border-b-0 md:table-row md:align-top"
                  >
                    <td className="md:px-4 md:py-3">
                      <Link href={`/orders/${order.id}`} className="link tabular-nums">
                        {order.order_number}
                      </Link>
                      <span className="block text-sm text-ink-soft">{formatDate(order.created_at, lang)}</span>
                    </td>
                    <td className="col-span-2 row-start-2 min-w-0 wrap-anywhere md:px-4 md:py-3">
                      <bdi>{order.customer_name}</bdi>
                      <span className="block text-sm text-ink-soft">
                        <bdi dir="ltr">{order.customer_phone}</bdi>
                      </span>
                    </td>
                    <td className="col-span-2 row-start-3 min-w-0 wrap-anywhere md:px-4 md:py-3">
                      <bdi>{order.product_name}</bdi>
                      <span className="block text-sm text-ink-soft">
                        {t.orders.quantity}: {formatNumber(order.quantity, lang)}
                      </span>
                    </td>
                    <td className="text-end font-medium whitespace-nowrap tabular-nums md:px-4 md:py-3">
                      {formatMoney(order.total, lang)}
                    </td>
                    <td className="col-span-2 row-start-4 md:px-4 md:py-3">
                      <StatusSelect id={order.id} orderNumber={order.order_number} status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {pageCount > 1 && (
            <nav
              aria-label={t.orders.pages}
              className="flex items-center justify-between gap-4 border-t border-rule px-4 py-3"
            >
              {page > 1 ? (
                <Link href={ordersUrl({ q, status, page: page - 1 })} className="btn btn-plain">
                  {t.orders.previous}
                </Link>
              ) : (
                <span />
              )}
              <span className="tabular-nums">
                {t.orders.page} {formatNumber(page, lang)} {t.orders.of} {formatNumber(pageCount, lang)}
              </span>
              {page < pageCount ? (
                <Link href={ordersUrl({ q, status, page: page + 1 })} className="btn btn-plain">
                  {t.orders.next}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
}
