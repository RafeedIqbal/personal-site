// Legacy packing rows store grams as a bare number. Keep supplied units
// on the label and convert once for the shared kg allowance.
const factors = {
  kg: 1000,
  g: 1,
  mg: 0.001,
  lb: 453.59237,
  oz: 28.349523125,
};
function symbol(unit: string) {
  if (/^(?:kilogram|kg)/i.test(unit)) return "kg";
  if (/^(?:milligram|mg)/i.test(unit)) return "mg";
  if (/^(?:pound|lb)/i.test(unit)) return "lb";
  if (/^(?:ounce|oz)/i.test(unit)) return "oz";
  return "g";
}
export function packWeight(meta?: string) {
  const label = meta?.trim() ?? "";
  const weight =
    /^((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)\s*((?:kilo|milli)?grams?|[km]?gs?|lbs?|pounds?|oz|ounces?)?$/i.exec(
      label,
    );
  if (!weight) return { label };
  const unit = symbol(weight[2] ?? "");
  const grams = Number(weight[1].replaceAll(",", "")) * factors[unit];
  if (!Number.isFinite(grams) || grams > 1e9) return { label };
  return { label: weight[2] ? label : weight[1] + " g", grams };
}
export function packedBag(rows: { meta?: string }[], quantities: Record<number, number>) {
  const items = rows.map((row) => packWeight(row.meta));
  let grams = 0,
    missing = 0,
    packed = 0;
  items.forEach((item, i) => {
    const n = quantities[i] ?? 0;
    if (n <= 0) return;
    packed++;
    if (item.grams === undefined) missing++;
    else grams += item.grams * n;
  });
  return {
    items,
    kg: grams / 1000,
    packed,
    missing,
    weighed: items.some((item) => item.grams !== undefined),
  };
}
