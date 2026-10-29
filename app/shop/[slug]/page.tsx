"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag } from "lucide-react";
import { formatPrice, getVariant, type Product } from "@/lib/catalog";
import { useCart, useProducts } from "@/components/Providers";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductCard } from "@/components/ProductCard";

function ProductDetails({ product }: { product: Product }) {
  const { add } = useCart();
  const { products } = useProducts();
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  useEffect(() => { setVariantId(product.variants[0].id); setQuantity(1); setAdded(false); }, [product.id, product.variants]);
  const selectedVariant = getVariant(product, variantId);
  const isSoldOut = product.availability === "sold_out";
  const availabilityLabel = isSoldOut ? "Sold out" : product.availability === "made_to_order" ? "Made to order" : "Confirm on WhatsApp";
  return <>
    <div className="product-page">
      <div className="product-hero-photo"><ProductGallery key={product.id} product={product}/></div>
      <div className="product-info">
        <Link href="/shop" className="back-link"><ArrowLeft size={16}/> All candles</Link>
        <p className="eyebrow muted">HOUSE OF JANKIBALLABH</p>
        <h1>{product.name}</h1>
        <p className="product-price-large">{formatPrice(selectedVariant.price)}</p>
        <p className="product-description">{product.description}</p>
        <div className="product-facts">
          <p><span>Fragrance / Type</span>{product.notes}</p>
          <p><span>Availability</span>{availabilityLabel}</p>
        </div>
        <div className="pack-selector" role="group" aria-label="Choose pack">
          <p className="pack-heading">Choose pack / option</p>
          <div className="pack-choices">
            {product.variants.map((variant) => <button key={variant.id} type="button" className={variantId === variant.id ? "selected" : ""} aria-pressed={variantId === variant.id} onClick={() => { setVariantId(variant.id); setAdded(false); }}>
              <span>{variant.label}</span><strong>{formatPrice(variant.price)}</strong>
            </button>)}
          </div>
        </div>
        <div className="purchase-row">
          <div className="qty-picker">
            <button type="button" disabled={isSoldOut} onClick={() => setQuantity((q) => Math.max(1, q-1))} aria-label="Decrease quantity"><Minus size={17}/></button>
            <span>{quantity}</span>
            <button type="button" disabled={isSoldOut} onClick={() => setQuantity((q) => Math.min(20, q+1))} aria-label="Increase quantity"><Plus size={17}/></button>
          </div>
          <button type="button" disabled={isSoldOut} className="button button-dark add-button" onClick={() => { add(product.id, quantity, selectedVariant.id); setAdded(true); }}>
            <ShoppingBag size={18}/>{isSoldOut ? "Sold out" : added ? "Added to bag ✓" : "Add to bag"}
          </button>
        </div>
        {added && <Link href="/cart" className="text-link go-to-cart">View your bag <ArrowRight size={17}/></Link>}
        <p className="delivery-note">Please confirm availability, payment and shipping with House of JankiBallabh on WhatsApp.</p>
      </div>
    </div>
    <section className="section related-section">
      <div className="section-heading"><div><p className="eyebrow muted">EXPLORE MORE</p><h2>More candles</h2></div></div>
      <div className="product-grid">{products.filter((p) => p.id !== product.id).slice(0, 4).map((p) => <ProductCard key={p.id} product={p}/>)}</div>
    </section>
  </>;
}
export default function ProductPage() {
  const params = useParams();
  const { products, loading, error } = useProducts();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const product = products.find((p) => p.slug === slug);
  if (loading) return <div className="page-loading">Loading candle...</div>;
  if (error) return <div className="empty-state"><h2>Could not load product.</h2><p>{error}</p></div>;
  if (!product) return <section className="empty-state"><h1>Candle not found.</h1><Link href="/shop" className="text-link">Back to shop <ArrowRight size={18}/></Link></section>;
  return <ProductDetails key={product.id} product={product}/>;
}
