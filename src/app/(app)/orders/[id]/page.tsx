import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { updateOrder } from "@/actions/orders";
import { DeleteOrder } from "@/components/delete-order";
import { Notice } from "@/components/notice";
import { OrderForm } from "@/components/order-form";
import { STATUS_PAPER } from "@/components/status";
import { StatusSelect } from "@/components/status-select";
import { requireUser } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.orders.details };
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const [{ supabase }, { lang, t }, { id }, { notice }] = await Promise.all([
    requireUser(),
    getI18n(),
    params,
    searchParams,
  ]);
  if (!z.uuid().safeParse(id).success) notFound();

  const [{ data: order, error }, history] = await Promise.all([
    supabase.from("orders").select("*, author:profiles(full_name)").eq("id", id).maybeSingle(),
    supabase
      .from("order_status_history")
      .select("id, to_status, from_status, changed_at, author:profiles(full_name)")
      .eq("order_id", id)
      .order("id", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  if (history.error) throw new Error(history.error.message);
  if (!order) notFound();

  return (
    <>
      <Notice notice={notice} />
      <Link href="/orders" className="link">
        {t.orders.back}
      </Link>
      <div className="mt-3 mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl tabular-nums">
            {t.orders.order} {order.order_number}
          </h1>
          <p className="mt-1 text-ink-soft">
            {t.orders.addedBy} <bdi>{order.author?.full_name ?? t.orders.unknownUser}</bdi>
            {lang === "ar" ? "، " : ", "}
            {formatDate(order.created_at, lang, true)}
          </p>
        </div>
        <p className="text-end">
          <span className="block text-ink-soft">{t.orders.total}</span>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(order.total, lang)}</span>
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="sheet p-6">
          <h2 className="mb-5 text-xl">{t.orders.details}</h2>
          <OrderForm
            action={updateOrder.bind(null, order.id)}
            mode="edit"
            values={{
              customer_name: order.customer_name,
              customer_phone: order.customer_phone,
              product_name: order.product_name,
              quantity: String(order.quantity),
              unit_price: String(order.unit_price),
              notes: order.notes ?? "",
            }}
          />
        </section>

        <div className="grid gap-6">
          <section className="sheet p-6">
            <h2 className="mb-3 text-xl">{t.orders.statusLabel}</h2>
            <StatusSelect id={order.id} orderNumber={order.order_number} status={order.status} />
          </section>
          <section className="sheet p-6">
            <h2 className="mb-4 text-xl">{t.orders.history}</h2>
            <ol className="grid gap-4">
              {history.data.map((entry) => (
                <li key={entry.id} className="flex gap-3">
                  <span aria-hidden className={`w-3 shrink-0 ${STATUS_PAPER[entry.to_status]}`} />
                  <span>
                    <span className="block font-medium">
                      {entry.from_status ? t.status[entry.to_status] : t.orders.created}
                    </span>
                    <span className="block text-sm text-ink-soft">
                      <bdi>{entry.author?.full_name ?? t.orders.unknownUser}</bdi>
                      <br />
                      {formatDate(entry.changed_at, lang, true)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <div>
            <DeleteOrder id={order.id} />
          </div>
        </div>
      </div>
    </>
  );
}
