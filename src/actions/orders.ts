"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { ErrorKey } from "@/lib/i18n/dictionaries";
import { orderSchema, parseForm, statusSchema, type FormState } from "@/lib/validation";

const isId = (value: unknown): value is string => z.uuid().safeParse(value).success;

function logged(error: { code?: string; message: string }): ErrorKey {
  console.error("Database error:", error.code, error.message);
  return "unexpected";
}

export async function createOrder(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const form = parseForm(orderSchema, formData);
  if (form.state) return form.state;

  const { data, error } = await supabase.from("orders").insert(form.data).select("id").single();
  if (error) return { message: logged(error), values: form.values };

  revalidatePath("/orders");
  redirect(`/orders/${data.id}?notice=created`);
}

export async function updateOrder(id: string, _: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const form = parseForm(orderSchema, formData);
  if (form.state) return form.state;
  if (!isId(id)) return { message: "orderMissing", values: form.values };

  const { data, error } = await supabase.from("orders").update(form.data).eq("id", id).select("id").maybeSingle();
  if (error) return { message: logged(error), values: form.values };
  if (!data) return { message: "orderMissing", values: form.values };

  revalidatePath("/orders");
  redirect(`/orders/${id}?notice=updated`);
}

export async function updateStatus(id: string, status: string): Promise<{ error?: ErrorKey }> {
  const { supabase } = await requireUser();
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { error: "invalidStatus" };
  if (!isId(id)) return { error: "orderMissing" };

  const { data, error } = await supabase
    .from("orders")
    .update({ status: parsed.data })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { error: logged(error) };
  if (!data) return { error: "orderMissing" };

  // The database trigger has already written the history row.
  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  return {};
}

export async function deleteOrder(id: string): Promise<{ error?: ErrorKey }> {
  const { supabase } = await requireUser();
  if (!isId(id)) return { error: "orderMissing" };

  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) return { error: logged(error) };

  revalidatePath("/orders");
  redirect("/orders?notice=deleted");
}
