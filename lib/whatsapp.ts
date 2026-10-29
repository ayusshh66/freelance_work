import { formatPrice, getVariant, type Product } from "./catalog";
import type { CartLine } from "@/components/Providers";
export const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/\D/g, "");
export function makeWhatsAppUrl(lines: CartLine[], products: Product[], code?: string) {
  const summary = lines.map((line) => {
    const p = products.find((item) => item.id === line.id);
    if (!p) return "";
    const v = getVariant(p, line.variantId);
    return `• ${p.name} (${v.label}) × ${line.quantity} = ${formatPrice(v.price * line.quantity)}`;
  }).filter(Boolean).join("\n");
  const total = lines.reduce((sum, line) => {
    const p = products.find((item) => item.id === line.id);
    return sum + (p ? getVariant(p, line.variantId).price * line.quantity : 0);
  }, 0);
  const message = `Hello House of JankiBallabh! 🕯️\nI'd like to enquire about this order:\n\n${summary}\n\nTotal before shipping: ${formatPrice(total)}${code ? `\nRequest ID: ${code}` : ""}\n\nPlease confirm availability, delivery charges, and payment details.`;
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
