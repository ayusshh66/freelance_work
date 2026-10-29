// The live catalog is fetched from Supabase via useProducts(); no local demo array.
export type ProductVariant = { id: string; label: string; price: number };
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
};
export function getVariant(product: Product, variantId?: string): ProductVariant {
  return product.variants.find((v) => v.id === variantId) ?? product.variants[0];
}
export const formatPrice = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
