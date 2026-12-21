import "server-only";
import { z } from "zod";
export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/);
export const amount = z.number().min(0).max(99999999).multipleOf(0.01);
export const basket = z.object({
  lines: z
    .array(z.object({ id, variantId: id, quantity: z.int().min(1).max(20) }))
    .min(1)
    .max(80),
  coupon: z.string().trim().max(32).toUpperCase().default(""),
});

export const stock = z.object({
  product: id,
  variant: id,
  stock: z.int().min(0).max(10000000).nullable(),
  previous: z.int().nullable(),
  threshold: z.int().min(0).max(10000000).nullable(),
  reason: z.string().trim().min(2).max(200),
});

export const order = z.object({
  id: z.uuid(),
  revision: z.int(),
  status: z.enum(["awaiting_whatsapp", "confirmed", "packed", "shipped", "completed", "cancelled"]),
  reviewed: z.boolean(),
  paid: amount,
  refunded: amount,
  courier: z.string().max(100),
  tracking: z.string().max(160),
  notes: z.string().max(3000),
  phone: z.string().max(30),
  customer: z.string().max(160),
});

export const manual = basket.extend({
  customer: z.string().trim().min(1).max(120),
  phone: z.string().regex(/^\d{8,15}$/),
});
