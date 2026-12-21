import type { Product } from "./catalog";
export const siteDefaults = {
  store: "House of JankiBallabh",
  logo: "",
  contact: "",
  whatsapp: "",
  social: "",
  policies: "",
  shipping: "",
  announcements:
    "Thoughtfully crafted candles\nSlow living · Thoughtful gifting\nA little light goes a long way\nOrder on WhatsApp",
  headline: "Light a little",
  accent: "magic.",
  description:
    "Thoughtfully crafted candles for quiet rituals, meaningful gifts and moments worth remembering.",
  hero: "",
  cta: "Explore the collection",
  destination: "/shop",
  secondary: "Discover our candles",
  secondaryLink: "/#favourites",
  gift: "The Gifting Edit",
  giftText: "For birthdays, celebrations or simply because.",
  giftImage: "",
  giftLink: "",
  giftCta: "Explore the gift",
  editorial: "Everyday rituals",
  editorialText: "A small pool of light beside a well-loved book.",
  editorialLink: "/shop",
  editorialCta: "Find a candle",
  evening: "After dusk",
  eveningText: "See how a single flame can change the room.",
  eveningLink: "/#glow",
  eveningCta: "Set the mood",
  storyTitle: "Every flame tells a story.",
  story:
    "We believe the smallest rituals often become our most treasured ones. Lighting a candle as the sun goes down. Setting the table for two. Taking a quiet minute for yourself.\nAt House of JankiBallabh, we bring those moments together in a collection of beautiful fragrances and thoughtful details, made to keep close or give to someone you love.",
  footer: "Slow living · Thoughtful gifting",
  copyright: "Made for the moments that glow",
  seoTitle: "House of JankiBallabh | Thoughtfully crafted candles",
  seoDescription: "A considered collection of candles for everyday rituals and thoughtful gifting.",
  entrance: "on",
};
export type Site = typeof siteDefaults;
export const protectedKeys = [
  "store",
  "logo",
  "contact",
  "whatsapp",
  "social",
  "policies",
  "shipping",
] as const;
export const specFields = [
  "Short description",
  "Tags",
  "SKU",
  "Fragrance notes",
  "Wax type",
  "Colour",
  "Dimensions",
  "Weight",
  "Wick type",
  "Burn time",
  "Care",
  "Safety",
  "Packaging",
  "Gifting",
] as const;
export type Collection = {
  id: string;
  name: string;
  description: string;
  image: string;
  position: number;
  featured: boolean;
  hidden: boolean;
  members: string[];
};
export type Inventory = { product: string; variant: string; stock: number | null; threshold: number | null };
export type Promo = {
  code: string;
  kind: "percent" | "fixed";
  amount: number;
  minimum: number;
  product: string | null;
  starts: string | null;
  ends: string | null;
  cap: number | null;
  active: boolean;
};
export type Staff = { id: string; email: string; role: "manager" | "super" | "viewer" };
export type Item = { id: string; variantId?: string; name: string; price: number; quantity: number };
export type Order = {
  id: string;
  reference: string;
  created_at: string;
  user_id: string | null;
  status: string;
  items: Item[];
  total: number;
  paid: number;
  refunded: number;
  customer: string;
  phone: string;
  courier: string;
  tracking: string;
  coupon: string;
  discount: number;
  notes: string;
  revision: number;
  validated: boolean;
  reviewed: boolean;
  confirmed_at: string | null;
};
export type Asset = { url: string; path: string; label: string; mime: string };
export type Audit = {
  id: string;
  actor: string;
  action: string;
  entity: string;
  target: string;
  created_at: string;
  changes: Record<string, unknown>;
};
export type Customer = { id: string; full_name: string; email: string; phone: string; created_at: string };
export type Version = { id: string; body: Site; published: boolean; created_at: string; actor: string };
export type Report = {
  created_at: string;
  status: string;
  total: number;
  paid: number;
  refunded: number;
  items: Item[];
};
export type Metric = { day: string; name: string; kind: string; hits: number };
export type Board = {
  events: Metric[];
  me: Staff;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  staff: Staff[];
  media: Asset[];
  audit: Audit[];
  versions: Version[];
  collections: Collection[];
  inventory: Inventory[];
  threshold: number;
  promos: Promo[];
  reports: Report[];
  registered: number;
};
export const stages: Record<string, string> = {
  awaiting_whatsapp: "Enquiry",
  confirmed: "Confirmed",
  packed: "Preparing",
  shipped: "Shipped",
  completed: "Delivered",
  cancelled: "Cancelled",
};
export const nextStages: Record<string, string[]> = {
  awaiting_whatsapp: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};
export const confirmed = (o: Report) => ["confirmed", "packed", "shipped", "completed"].includes(o.status);
export function payment(o: Report) {
  return o.refunded > 0 && o.refunded === o.paid
    ? "Refunded"
    : o.paid === 0
      ? "Unpaid"
      : o.paid - o.refunded >= o.total
        ? "Paid"
        : "Partially paid";
}
export const money = (n: number) => Math.round(n * 100) / 100;
export function csvCell(value: unknown) {
  const raw = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "");
  return (
    '"' +
    (/^[\s\u0000-\u001f]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(raw) ? "'" : "") +
    raw.replaceAll('"', '""') +
    '"'
  );
}
