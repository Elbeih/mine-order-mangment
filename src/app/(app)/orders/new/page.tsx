import type { Metadata } from "next";
import { createOrder } from "@/actions/orders";
import { OrderForm } from "@/components/order-form";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.orders.add };
}

export default async function NewOrderPage() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-3xl">{t.orders.add}</h1>
      <div className="border-t-8 border-pending bg-sheet p-6">
        <OrderForm action={createOrder} mode="create" />
      </div>
    </div>
  );
}
