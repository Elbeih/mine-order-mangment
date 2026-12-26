import { describe, expect, it } from "vitest";
import { loginSchema, orderSchema, parseForm, signupSchema, toSearchPattern } from "@/lib/validation";

function form(values: Record<string, string>) {
  const data = new FormData();
  Object.entries(values).forEach(([name, value]) => data.set(name, value));
  return data;
}

const order = {
  customer_name: " Mona Adel ",
  customer_phone: "010 1234-5678",
  product_name: "Keyboard",
  quantity: "2",
  unit_price: "99.50",
  notes: "",
};

describe("order form", () => {
  it("cleans valid input", () => {
    expect(parseForm(orderSchema, form(order)).data).toEqual({
      customer_name: "Mona Adel",
      customer_phone: "01012345678",
      product_name: "Keyboard",
      quantity: 2,
      unit_price: 99.5,
      notes: null,
    });
  });

  it("accepts Arabic digits", () => {
    const { data } = parseForm(
      orderSchema,
      form({ ...order, customer_phone: "٠١٠١٢٣٤٥٦٧٨", quantity: "١٢", unit_price: "٥٫٢٥" }),
    );
    expect(data).toMatchObject({ customer_phone: "01012345678", quantity: 12, unit_price: 5.25 });
  });

  it.each([
    ["customer_name", " ", "customerName"],
    ["customer_phone", "abc", "phone"],
    ["product_name", "", "productName"],
    ["quantity", "0", "quantity"],
    ["quantity", "1.5", "quantity"],
    ["quantity", "10001", "quantity"],
    ["unit_price", "-1", "price"],
    ["unit_price", "1.234", "price"],
    ["unit_price", "1000000.01", "price"],
    ["notes", "x".repeat(501), "notes"],
  ])("rejects %s = %j", (field, value, message) => {
    expect(parseForm(orderSchema, form({ ...order, [field]: value })).state?.errors).toEqual({ [field]: message });
  });

  it("reports every missing field", () => {
    expect(Object.keys(parseForm(orderSchema, form({})).state?.errors ?? {})).toEqual([
      "customer_name",
      "customer_phone",
      "product_name",
      "quantity",
      "unit_price",
    ]);
  });
});

describe("account forms", () => {
  it("never sends the password back to the page", () => {
    const { state } = parseForm(loginSchema, form({ email: "wrong", password: "secret123" }));
    expect(state).toEqual({ errors: { email: "email" }, values: { email: "wrong" } });
  });

  it("requires 8 characters on sign-up", () => {
    const { state } = parseForm(signupSchema, form({ full_name: "Mona", email: "a@b.co", password: "short" }));
    expect(state?.errors).toEqual({ password: "passwordLength" });
  });
});

it("escapes search wildcards", () => {
  expect(toSearchPattern("50%_٣")).toBe("%50\\%\\_3%");
});
