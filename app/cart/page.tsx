"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, Trash2, MessageCircle } from "lucide-react";
import { formatPrice, getVariant } from "@/lib/catalog";
import { useCart, useAuth, useProducts } from "@/components/Providers";
import { supabase } from "@/lib/supabase";
import { makeWhatsAppUrl, whatsappNumber } from "@/lib/whatsapp";
import { ProductPhoto } from "@/components/ProductPhoto";

export default function CartPage() {
  const { lines, total, setQuantity, remove, count } = useCart();
  const { user } = useAuth();
  const { products, loading, error: productsError } = useProducts();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function checkout() {
    if (!lines.length || submitting || loading || productsError) return;
    if (lines.some((line) => !products.find((p) => p.id === line.id)?.variants.some((v) => v.id === line.variantId))) {
      setError("Your cart contains a removed product or pack. Remove it to continue."); return;
    }
    if (lines.some((line) => products.find((p) => p.id === line.id)?.availability === "sold_out")) {
      setError("One or more candles in your cart are sold out. Remove them to continue."); return;
    }
    if (!whatsappNumber) { setError("Add NEXT_PUBLIC_WHATSAPP_NUMBER to .env.local first."); return; }
    setSubmitting(true); setError("");
    const code = `JB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
    try {
      if (user && supabase) {
        const orderItems = lines.map(({ id, variantId, quantity }) => {
          const product = products.find((item) => item.id === id)!;
          const variant = getVariant(product, variantId);
          // Preserve selected pack name in order history, without editing the account page.
          return { id, name: `${product.name} — ${variant.label}`, price: variant.price, quantity };
        });
        const { error: dbError } = await supabase.from("orders").insert({ user_id: user.id, reference: code, items: orderItems, total, status: "awaiting_whatsapp" });
        if (dbError) throw new Error(dbError.message);
      }
      // A WhatsApp link starts a message draft; the customer must press Send.
      window.location.assign(makeWhatsAppUrl(lines, products, user ? code : undefined));
    } catch (err) {
      setError(err instanceof Error ? `Could not save your order request: ${err.message}` : "Could not save your request.");
      setSubmitting(false);
    }
  }

  return <div className="cart-page">
    <div className="page-banner short-banner"><p className="eyebrow muted">YOUR SELECTION</p><h1>Your <em>bag.</em></h1><p>{count} {count === 1 ? "pack" : "packs"} selected.</p></div>
    {productsError && <p className="form-error">Could not load catalog: {productsError}</p>}
    {!lines.length ? <div className="empty-state"><h2>Your bag is still empty.</h2><p>There&apos;s something lovely waiting for you.</p><Link href="/shop" className="button button-dark">Explore candles <ArrowRight size={18}/></Link></div>
      : <div className="cart-layout">
        <div className="cart-items">{lines.map((line) => {
          const product = products.find((p) => p.id === line.id);
          if (!product) return <div className="cart-item" key={`${line.id}-${line.variantId}`}>
            <div className="cart-item-copy"><strong>Product no longer available</strong><p className="eyebrow muted">Please remove this item to continue.</p></div>
            <button className="icon-button" onClick={() => remove(line.id, line.variantId)} aria-label="Remove unavailable product"><Trash2 size={18}/></button>
          </div>;
          const variant = getVariant(product, line.variantId);
          return <div className="cart-item" key={`${line.id}-${line.variantId}`}>
            <Link href={`/shop/${product.slug}`} className="cart-thumb"><ProductPhoto product={product}/></Link>
            <div className="cart-item-copy"><Link href={`/shop/${product.slug}`} className="cart-item-name">{product.name}</Link>
              <p className="eyebrow muted">{variant.label}</p><span>{formatPrice(variant.price)} / pack</span>
              <div className="qty-picker small"><button onClick={() => setQuantity(line.id, line.variantId, line.quantity - 1)} aria-label="Decrease quantity"><Minus size={15}/></button><span>{line.quantity}</span><button onClick={() => setQuantity(line.id, line.variantId, line.quantity + 1)} aria-label="Increase quantity"><Plus size={15}/></button></div>
            </div>
            <div className="cart-item-right"><span>{formatPrice(variant.price * line.quantity)}</span><button className="icon-button" onClick={() => remove(line.id, line.variantId)} aria-label={`Remove ${product.name} ${variant.label}`}><Trash2 size={18}/></button></div>
          </div>;
        })}</div>
        <aside className="cart-summary"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div><div className="summary-line"><span>Shipping</span><span>Confirmed on WhatsApp</span></div><div className="summary-total"><span>Total before shipping</span><strong>{formatPrice(total)}</strong></div>
          <button onClick={checkout} disabled={submitting || loading || !!productsError || !whatsappNumber} className="button button-dark checkout-button"><MessageCircle size={18}/>{submitting ? "Preparing request..." : "Order on WhatsApp"}</button>
          {!whatsappNumber && <p className="form-error">Set the WhatsApp number in .env.local to activate orders.</p>}{error && <p className="form-error" role="alert">{error}</p>}
          <p className="checkout-note">{user ? "A pending request will be saved in your account; send the drafted WhatsApp message to complete your enquiry." : "You can enquire without an account. Sign in first if you want the request saved to your order history."}</p>
          {!user && <Link className="text-link" href="/account">Sign in for order history <ArrowRight size={16}/></Link>}
        </aside>
      </div>}
  </div>;
}
