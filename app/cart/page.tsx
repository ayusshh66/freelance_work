"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { track } from "@/lib/events";
import { availablePack, formatPrice, getVariant } from "@/lib/catalog";
import { useCart, useAuth, useProducts } from "@/components/Providers";
import { supabase } from "@/lib/supabase";
import { useSite } from "@/components/Site";
import { verifiedDraft, makeWhatsAppUrl, whatsappNumber as defaultNumber } from "@/lib/whatsapp";
import { CartItems } from "@/components/Bag";
import { Flourish, Damask } from "@/components/atelier/Ornaments";
export default function CartPage() {
  const { lines, total, count } = useCart();
  const { user } = useAuth();
  const { products, loading, error: productsError } = useProducts();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const { site, managed } = useSite();
  const whatsappNumber = site.whatsapp || defaultNumber;
  const [coupon, change] = useState("");
  const [offer, setOffer] = useState<{ key: string; discount: number; total: number }>();
  const key = JSON.stringify({ lines, total, coupon });
  const quote = offer?.key === key ? offer : null;
  async function request(preview: boolean) {
    const token = user ? (await supabase?.auth.getSession())?.data.session?.access_token : null;
    if (user && !token) throw Error("Please sign in again.");
    const res = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: JSON.stringify({
        lines,
        coupon,
        preview,
        expected: quote?.total ?? Math.round(total * 100) / 100,
      }),
    });
    const q = await res.json();
    if (!res.ok) throw Error(q.error);
    return q;
  }
  async function checkout() {
    if (!lines.length || submitting || loading || productsError) return;
    if (
      lines.some(
        (line) =>
          !products
            .find((p) => p.id === line.id)
            ?.variants.some((v) => v.id === line.variantId && availablePack(v)),
      )
    ) {
      setError("Your cart contains a removed product or pack. Remove it to continue.");
      return;
    }
    if (lines.some((line) => products.find((p) => p.id === line.id)?.availability === "sold_out")) {
      setError("One or more candles in your cart are sold out. Remove them to continue.");
      return;
    }
    if (!whatsappNumber) {
      setError("Add NEXT_PUBLIC_WHATSAPP_NUMBER to .env.local first.");
      return;
    }
    track("checkout");
    setSubmitting(true);
    setError("");
    const code = `JB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    try {
      if (managed) {
        if (coupon && !quote) throw Error("Apply the code to review your discount first.");
        window.location.assign(verifiedDraft(await request(false), site.store));
        return;
      }
      if (user && supabase) {
        const orderItems = lines.map(({ id, variantId, quantity }) => {
          const product = products.find((item) => item.id === id)!;
          const variant = getVariant(product, variantId);
          // Preserve selected pack name in order history, without editing the account page.
          return { id, name: `${product.name} — ${variant.label}`, price: variant.price, quantity };
        });
        const { error: dbError } = await supabase
          .from("orders")
          .insert({
            user_id: user.id,
            reference: code,
            items: orderItems,
            total,
            status: "awaiting_whatsapp",
          });
        if (dbError) throw new Error(dbError.message);
      }
      // A WhatsApp link starts a message draft; the customer must press Send.
      window.location.assign(makeWhatsAppUrl(lines, products, user ? code : undefined));
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not save your order request: ${err.message}`
          : "Could not save your request.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="cart-page">
      <div className="page-banner short-banner">
        <Damask />
        <p className="eyebrow muted">YOUR SELECTION</p>
        <h1>
          Your <em>bag.</em>
        </h1>
        <Flourish />
        <p>
          {count} {count === 1 ? "pack" : "packs"} selected.
        </p>
      </div>
      {productsError && <p className="form-error">Could not load catalog: {productsError}</p>}
      {loading ? (
        <div className="page-loading">Loading your bag…</div>
      ) : !lines.length ? (
        <div className="empty-state">
          <h2>Your bag is still empty.</h2>
          <p>There&apos;s something lovely waiting for you.</p>
          <Link href="/shop" className="button button-dark">
            Explore candles <ArrowRight size={18} />
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <CartItems />
          <aside className="cart-summary">
            <p className="eyebrow muted">House of JankiBallabh</p>
            <h2>Order summary</h2>
            <div className="summary-line">
              <span>Subtotal</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <div className="summary-line">
              <span>Shipping</span>
              <span>Confirmed on WhatsApp</span>
            </div>
            {managed && (
              <>
                <label>
                  Coupon code{" "}
                  <input
                    className="jb-coupon"
                    value={coupon}
                    onChange={(e) => change(e.target.value.toUpperCase().trim())}
                    maxLength={32}
                  />
                </label>{" "}
                <button
                  className="text-link"
                  disabled={submitting || !coupon}
                  onClick={async () => {
                    setSubmitting(true);
                    setError("");
                    try {
                      setOffer({ ...(await request(true)), key });
                    } catch (e) {
                      setOffer(undefined);
                      setError(e instanceof Error ? e.message : "Please retry.");
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                >
                  Apply
                </button>
                {quote && (
                  <div className="summary-line">
                    Discount <strong>−{formatPrice(quote.discount)}</strong>
                  </div>
                )}
              </>
            )}
            <div className="summary-total">
              <span>Total before shipping</span>
              <strong>{formatPrice(quote?.total ?? total)}</strong>
            </div>
            <button
              onClick={checkout}
              disabled={submitting || loading || !!productsError || !whatsappNumber}
              className="button button-dark checkout-button"
            >
              <MessageCircle size={18} />
              {submitting ? "Preparing request..." : "Order on WhatsApp"}
            </button>
            {!whatsappNumber && <p className="form-error">WhatsApp orders are temporarily unavailable.</p>}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <p className="checkout-note">
              {managed
                ? "This records a pending enquiry. Send the WhatsApp draft to contact us. Discounts are subject to confirmation."
                : user
                  ? "A pending request will be saved in your account. Send the drafted WhatsApp message to complete your enquiry."
                  : "You can enquire without an account. Sign in first if you want the request saved to your order history."}
            </p>
            {!user && (
              <Link className="text-link" href="/account">
                Sign in for order history <ArrowRight size={16} />
              </Link>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
