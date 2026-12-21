// The live catalog is fetched from Supabase via useProducts(); no local demo array.
export type ProductVariant = {
  id: string;
  label: string;
  price: number;
  sku?: string;
  pack?: number;
  original?: number | null;
  disabled?: boolean;
  empty?: boolean;
};
export type Availability = "enquire" | "in_stock" | "made_to_order" | "sold_out";
export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  variants: ProductVariant[];
  image: string;
  images: string[];
  video: string | null;
  shade: string;
  description: string;
  notes: string;
  availability: Availability;
  featured: boolean;
  published: boolean;
  position: number;
  archived?: boolean;
  revision?: number;
  specs?: Record<string, string>;
};
export function getVariant(product: Product, variantId?: string): ProductVariant {
  return (
    product.variants.find((v) => v.id === variantId) ??
    product.variants.find(availablePack) ??
    product.variants[0]
  );
}
export function availablePack(v: ProductVariant) {
  return !v.disabled && !v.empty;
}
export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
