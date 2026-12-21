import type { Availability, Product } from "./catalog";

export const availability: Record<Availability, string> = {
  enquire: "Confirm on WhatsApp",
  sold_out: "Sold out",
  made_to_order: "Made to order",
  in_stock: "In stock",
};
export function productMatches(p: Product, query: string) {
  return [
    p.name,
    p.category,
    p.notes,
    p.description,
    p.specs?.Tags,
    p.specs?.SKU,
    p.specs?.["Short description"],
    ...p.variants.map((v) => v.label),
  ]
    .join(" ")
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}
export function categoriesFor(products: Product[]) {
  const names = new Set(products.map((p) => p.category).filter(Boolean));
  if (products.some(hasUnscented)) names.add("Unscented");
  return Array.from(names);
}
export function hasUnscented(product: Product) {
  return product.variants.some((v) => v.label.toLowerCase().includes("unscented"));
}
