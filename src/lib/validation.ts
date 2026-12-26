import { z } from "zod";
import type { ErrorKey } from "./i18n/dictionaries";

export const ORDER_STATUSES = ["pending", "processing", "completed", "cancelled"] as const;
export const statusSchema = z.enum(ORDER_STATUSES);

/** Arabic keyboards type ٠١٢ and ۰۱۲. Store and compare plain 0-9. */
export function toLatinDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".");
}

// Error messages are dictionary keys, so one schema serves both languages.
const key = (k: ErrorKey) => k;

const text = (min: number, max: number, message: ErrorKey) =>
  z.string({ error: key(message) }).trim().min(min, key(message)).max(max, key(message));

const digits = (message: ErrorKey) => z.string({ error: key(message) }).transform((v) => toLatinDigits(v).trim());

export const orderSchema = z.object({
  customer_name: text(2, 100, "customerName"),
  customer_phone: digits("phone")
    .transform((v) => v.replace(/[\s()-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{7,15}$/, key("phone"))),
  product_name: text(2, 150, "productName"),
  quantity: digits("quantity")
    .pipe(z.string().regex(/^\d{1,5}$/, key("quantity")))
    .transform(Number)
    .pipe(z.number().min(1, key("quantity")).max(10000, key("quantity"))),
  unit_price: digits("price")
    .pipe(z.string().regex(/^\d{1,7}(\.\d{1,2})?$/, key("price")))
    .transform(Number)
    .pipe(z.number().max(1000000, key("price"))),
  notes: z
    .string()
    .trim()
    .max(500, key("notes"))
    .optional()
    .transform((v) => v || null),
});

const email = z.string({ error: key("email") }).trim().toLowerCase().pipe(z.email(key("email")));

export const loginSchema = z.object({
  email,
  password: z.string({ error: key("passwordRequired") }).min(1, key("passwordRequired")),
});

export const signupSchema = z.object({
  full_name: text(2, 80, "fullName"),
  email,
  password: z.string({ error: key("passwordLength") }).min(8, key("passwordLength")).max(72, key("passwordLength")),
});

export type FormState = {
  /** Message shown above the form. */
  message?: ErrorKey;
  /** One message per invalid field. */
  errors?: Record<string, ErrorKey>;
  /** What the person typed, so a failed submit never empties the form. */
  values?: Record<string, string>;
  /** Sign-up worked, but the email address must be confirmed first. */
  checkEmail?: boolean;
};

/** Validates a form and returns either clean data or a state ready to show. */
export function parseForm<T extends z.ZodType>(schema: T, formData: FormData) {
  const raw = Object.fromEntries(
    [...formData].filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  const values = Object.fromEntries(
    Object.entries(raw).filter(([name]) => name !== "password" && !name.startsWith("$")),
  );
  const result = schema.safeParse(raw);
  if (result.success) return { data: result.data as z.infer<T>, values };

  const errors: Record<string, ErrorKey> = {};
  for (const issue of result.error.issues) {
    errors[String(issue.path[0])] ??= issue.message as ErrorKey;
  }
  return { state: { errors, values } satisfies FormState };
}

/** Escapes LIKE wildcards so searching for "50%" finds "50%". */
export function toSearchPattern(query: string) {
  return `%${toLatinDigits(query).replace(/[\\%_]/g, "\\$&")}%`;
}
