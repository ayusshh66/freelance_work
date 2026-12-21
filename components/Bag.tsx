"use client";
import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import Link from "next/link";
import { X, Minus, Plus, Trash2, ArrowRight } from "lucide-react";
import { availablePack, formatPrice, getVariant } from "@/lib/catalog";
import { useCart, useProducts } from "./Providers";
import { ProductPhoto } from "./ProductPhoto";
import { Brocade, Emblem } from "./atelier/Ornaments";
import { useModal } from "./SmoothScroll";

const OpenBag = createContext<() => void>(() => {});
export const useBag = () => useContext(OpenBag);

export function CartItems({ close }: { close?: () => void }) {
  const { lines, setQuantity, remove } = useCart();
  const { products } = useProducts();
  return (
    <div className="cart-items">
      {lines.map((line) => {
        const product = products.find((p) => p.id === line.id);
        if (!product || !product.variants.some((v) => v.id === line.variantId && availablePack(v)))
          return (
            <div className="cart-item" key={`${line.id}-${line.variantId}`}>
              <div className="cart-item-copy">
                <strong>Product or pack unavailable</strong>
                <p className="eyebrow muted">Please remove this item to continue.</p>
              </div>
              <button
                className="icon-button"
                onClick={() => remove(line.id, line.variantId)}
                aria-label="Remove unavailable product"
              >
                <Trash2 size={18} />
              </button>
            </div>
          );
        const variant = getVariant(product, line.variantId);
        return (
          <div className="cart-item" key={`${line.id}-${line.variantId}`}>
            <Link onClick={close} href={`/shop/${product.slug}`} className="cart-thumb">
              <ProductPhoto product={product} />
            </Link>
            <div className="cart-item-copy">
              <Link onClick={close} href={`/shop/${product.slug}`} className="cart-item-name">
                {product.name}
              </Link>
              <p className="eyebrow muted">
                {variant.label}
                {product.availability === "sold_out" && " · Sold out"}
              </p>
              <span>{formatPrice(variant.price)} / pack</span>
              <div className="qty-picker small">
                <button
                  onClick={() => setQuantity(line.id, line.variantId, line.quantity - 1)}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <span>{line.quantity}</span>
                <button
                  onClick={() => setQuantity(line.id, line.variantId, line.quantity + 1)}
                  disabled={line.quantity >= 20}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <div className="cart-item-right">
              <span>{formatPrice(variant.price * line.quantity)}</span>
              <button
                className="icon-button"
                onClick={() => remove(line.id, line.variantId)}
                aria-label={`Remove ${product.name} ${variant.label}`}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function BagProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = () => setOpen(false);
  const ref = useModal(open);
  const { total, count } = useCart();
  return (
    <OpenBag.Provider value={show}>
      {children}
      <dialog
        ref={ref}
        className="mat-drawer"
        aria-label="Your bag"
        data-lenis-prevent=""
        onCancel={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="jb-drawer-body">
          <div className="mat-drawer-head">
            <p>
              Your bag <span>{count}</span>
            </p>
            <button aria-label="Close bag" onClick={close}>
              <X size={20} />
            </button>
          </div>
          <Brocade className="mat-drawer-edge" />
          {!count ? (
            <div className="mat-drawer-empty">
              <Emblem size={84} />
              <p>Your bag is empty.</p>
              <Link className="mat-btn mat-btn-maroon" href="/shop" onClick={close}>
                Explore candles
              </Link>
            </div>
          ) : (
            <>
              <div className="mat-drawer-list">{open && <CartItems close={close} />}</div>
              <div className="mat-drawer-foot">
                <div className="mat-drawer-total">
                  <span>Subtotal</span>
                  <b>{formatPrice(total)}</b>
                </div>
                <Link href="/cart" onClick={close} className="mat-btn mat-btn-maroon mat-btn-wide">
                  Review bag &amp; checkout <ArrowRight size={16} />
                </Link>
                <small>Confirm availability and shipping on WhatsApp.</small>
              </div>
            </>
          )}
        </div>
      </dialog>
    </OpenBag.Provider>
  );
}
