import "server-only";
import { z } from "zod";
import { check, allow, type Actor, rpc } from "./db";
import { id, amount, stock, order, manual } from "./orders";
import { siteDefaults, type Site, type Staff } from "../store";
const short = z.string().trim().max(120);
const required = short.min(1);
const text = z.string().trim().max(3000);
const image = z.string().max(500);
const product = z.object({
  id,
  name: required,
  slug: z
    .string()
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  category: required,
  notes: text,
  description: text,
  image,
  images: z.array(image).max(40),
  video: image.nullable(),
  shade: z.string().regex(/^#[\da-f]{6}$/i),
  featured: z.boolean(),
  published: z.boolean(),
  position: z.int(),
  availability: z.enum(["enquire", "made_to_order", "in_stock", "sold_out"]),
  specs: z.record(
    z
      .string()
      .max(100)
      .regex(/^[\w ]+$/),
    text,
  ),
  revision: z.int().optional(),
  variants: z
    .array(
      z.object({
        id,
        label: required,
        price: amount.positive(),
        original: amount.nullish(),
        sku: short.optional(),
        pack: z.int().positive().max(100000).optional(),
        disabled: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(100),
});

function content(input: unknown) {
  const { body, publish } = z.object({ body: z.record(z.string(), text), publish: z.boolean() }).parse(input);
  const site = Object.fromEntries(
    Object.keys(siteDefaults).map((k) => [k, body[k] ?? siteDefaults[k as keyof Site]]),
  ) as Site;

  for (const k of ["cta", "secondary", "giftCta", "eveningCta", "editorialCta"] as const)
    check(site[k].length > 0 && site[k].length <= 40, "Button labels must contain 1 to 40 characters.");
  check(!site.whatsapp || /^\d{8,15}$/.test(site.whatsapp), "Use international digits for WhatsApp.");
  check(
    !site.social ||
      /^https:\/\/(www\.)?(instagram\.com|facebook\.com|pinterest\.com)\/[\w./-]+$/i.test(site.social),
    "Use an HTTPS Instagram, Facebook or Pinterest profile.",
  );
  for (const d of [
    site.destination,
    site.secondaryLink,
    site.editorialLink,
    site.eveningLink,
    site.giftLink || "/shop",
  ]) {
    check(
      /^\/(shop(\/[a-z0-9-]+|\?(q|category)=[\w%+-]+)?|cart|account|#(story|collections|favourites|glow))?$/.test(
        d,
      ),
      "Choose a valid store destination.",
    );
  }
  check(
    site.headline &&
      site.headline.length <= 18 &&
      site.accent &&
      site.accent.length <= 16 &&
      site.store &&
      site.store.length <= 40 &&
      site.cta &&
      site.secondary &&
      ["on", "off"].includes(site.entrance),
    "Check the store name, hero and button labels.",
  );

  return { body: site, publish };
}
export async function manage(user: Actor, me: Staff, action: string, input: unknown) {
  allow(me);
  const schemas = {
    stock,
    order,
    manual,
    product,
    bulk: z.object({
      ids: z.array(id).min(1).max(500),
      mode: z.enum(["publish", "unpublish", "archive", "delete"]),
    }),
    category: z.object({ from: required, to: required }),
    collection: z.object({
      id: z.uuid(),
      name: required,
      description: text,
      image,
      position: z.int(),
      featured: z.boolean(),
      hidden: z.boolean(),
      members: z.array(id).max(2000),
    }),
    promo: z.object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9_-]{2,32}$/),
      kind: z.enum(["fixed", "percent"]),
      amount: z.int().positive(),
      minimum: z.int().min(0),
      product: id.nullable(),
      starts: z.iso.datetime().nullable(),
      ends: z.iso.datetime().nullable(),
      cap: z.int().positive().nullable(),
      active: z.boolean(),
    }),
    label: z.object({ url: image, label: required }),
    threshold: z.int().min(0).max(100000),
    role: z.object({ email: z.email(), role: z.enum(["viewer", "manager", "super", "remove"]) }),
  };
  if (action === "content") return rpc("content", content(input), user);
  check(Object.hasOwn(schemas, action), "Unknown action.");
  const value = schemas[action as keyof typeof schemas].parse(input);
  if (action === "product") {
    const x = product.parse(value);
    check(!x.published || x.image, "Published products need a cover.");
    check(
      new Set(x.variants.map((v) => v.id)).size === x.variants.length &&
        x.variants.every((v) => v.original == null || v.original >= v.price),
      "Check pack IDs and original prices.",
    );
  }
  return rpc(action, value, user);
}
