import { createContext, useContext, useState, type ReactNode } from "react";
import { couponCode } from "@/lib/fluid/price";
import type { Design, Part } from "@/lib/fluid/design";

// Only link pairs with a single unambiguous destination on the same canvas.
// Visitor interaction state belongs to this mounted page, never to a seed.
type Offer = { code: string; percent: number; active: boolean; toggle: () => void };
type Seats = { values: string[]; toggle: (name: string) => void };
type FormSnapshot = { fields: FormData; entries: { name: string; message: string }[] };
const Context = createContext<{ offer?: Offer; seats?: Seats; forms?: WeakMap<Part, FormSnapshot> }>({});
export const useInteractions = () => useContext(Context);

export default function Interactions({ design, children }: { design: Design; children: ReactNode }) {
  const [chosen, choose] = useState("");
  const [selected, set] = useState<string[]>([]);
  // Only Undo/Redo can remount the same Part. Reusing an ID for a new form
  // must never expose an old entry. Let unreachable undo points be collected.
  const [forms] = useState(() => new WeakMap<Part, FormSnapshot>());
  const single = (kind: string) => {
    const parts = design.parts.filter((p) => p.kind === kind);
    return parts.length === 1 ? parts[0] : undefined;
  };
  const coupon = single("coupon");
  const products = single("products");
  const seats =
    single("seating") && single("ticket")
      ? {
          values: selected,
          toggle: (value: string) =>
            set((previous) =>
              previous.includes(value) ? previous.filter((s) => s !== value) : [...previous, value],
            ),
        }
      : undefined;
  let offer: Offer | undefined;
  if (coupon && products) {
    const code = couponCode(coupon.text);
    const amount = Number(/(?:^|\s)(\d{1,2}|100)\s*%/.exec(coupon.title)?.[1]);
    // Complex and conditional discounts still support reveal and copy.
    if (
      amount &&
      /^[a-z0-9_-]{2,32}$/i.test(code) &&
      !/\b(over|minimum|up to|spend|orders? above|only|when)\b|%.*%|[$£€৳]/i.test(coupon.title)
    ) {
      const id = JSON.stringify([products.id, coupon.id, code, amount]);
      offer = {
        code,
        percent: amount,
        active: chosen === id,
        toggle: () => choose((previous) => (previous === id ? "" : id)),
      };
    }
  }
  return <Context.Provider value={{ offer, seats, forms }}>{children}</Context.Provider>;
}
