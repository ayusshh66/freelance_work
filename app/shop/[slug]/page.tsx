"use client";

import { useParams } from "next/navigation";
import { track } from "@/lib/events";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag } from "lucide-react";
import { specFields } from "@/lib/store";
import { availablePack, formatPrice, getVariant, type Product } from "@/lib/catalog";
import { useCart, useProducts } from "@/components/Providers";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductGrid } from "@/components/ProductCard";
import { availability } from "@/lib/discovery";
import { useBag } from "@/components/Bag";
import { SectionHead, Flourish } from "@/components/atelier/Ornaments";
function ProductDetails({ product }: { product: Product }) {
  useEffect(() => {
    track("view", product.id);
  }, [product.id]);
  const { add } = useCart();
  const { products } = useProducts();
  const [variantId, setVariantId] = useState(getVariant(product).id);
  const [quantity, setQuantity] = useState(1);
  const openBag = useBag();
  const selectedVariant = getVariant(product, variantId);
  const isSoldOut = product.availability === "sold_out" || !availablePack(selectedVariant);
  const related = products.filter((p) => p.id !== product.id).slice(0, 4);
  return (
    <>
      <div className="product-page">
        <div className="product-hero-photo">
          <ProductGallery key={product.id} product={product} />
        </div>
        <div className="product-info">
          <Link href="/shop" className="back-link">
            <ArrowLeft size={16} /> All candles
          </Link>
          <p className="eyebrow muted">{product.category}</p>
          <h1>{product.name}</h1>
          <Flourish />
          <p className="product-price-large">
            {selectedVariant.original && <del>{formatPrice(selectedVariant.original)} </del>}
            {formatPrice(selectedVariant.price)}
          </p>
          <p className="product-description">{product.description}</p>
          <div className="product-facts">
            {specFields.slice(3).map((k) =>
              product.specs?.[k] ? (
                <p key={k}>
                  <span>{k}</span>
                  {product.specs[k]}
                </p>
              ) : null,
            )}
            {selectedVariant.pack && (
              <p>
                <span>Units per pack</span>
                {selectedVariant.pack}
              </p>
            )}
            <p>
              <span>Fragrance / Type</span>
              {product.notes}
            </p>
            <p>
              <span>Availability</span>
              {availability[product.availability]}
            </p>
          </div>
          <div className="pack-selector" role="group" aria-label="Choose pack">
            <p className="pack-heading">Choose your pack</p>
            <div className="pack-choices">
              {product.variants.map((variant) => (
                <button
                  key={variant.id}
                  disabled={!availablePack(variant)}
                  type="button"
                  className={selectedVariant.id === variant.id ? "selected" : ""}
                  aria-pressed={selectedVariant.id === variant.id}
                  onClick={() => {
                    setVariantId(variant.id);
                  }}
                >
                  <span>
                    {variant.label}
                    {!availablePack(variant) && " · Unavailable"}
                  </span>
                  <strong>{formatPrice(variant.price)}</strong>
                </button>
              ))}
            </div>
          </div>
          <div className="purchase-row">
            <div className="qty-picker">
              <button
                type="button"
                disabled={isSoldOut || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={17} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                disabled={isSoldOut || quantity >= 20}
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
              >
                <Plus size={17} />
              </button>
            </div>
            <button
              type="button"
              disabled={isSoldOut}
              className="button button-dark add-button"
              onClick={() => {
                add(product.id, quantity, selectedVariant.id);
                openBag();
              }}
            >
              <ShoppingBag size={18} />
              {isSoldOut ? "Sold out" : "Add to bag"}
            </button>
          </div>
          <p className="delivery-note">
            Please confirm availability, payment and shipping with House of JankiBallabh on WhatsApp.
          </p>
        </div>
      </div>
      {related.length > 0 && (
        <section className="section related-section">
          <SectionHead kicker="Explore more" title="More candles" />
          <ProductGrid products={related} />
        </section>
      )}
    </>
  );
}
export default function ProductPage() {
  const params = useParams();
  const { products, loading, error } = useProducts();
  const slug = typeof params.slug === "string" ? params.slug : "";
  const product = products.find((p) => p.slug === slug);
  if (loading) return <div className="page-loading">Loading candle...</div>;
  if (error)
    return (
      <div className="empty-state">
        <h2>Could not load product.</h2>
        <p>{error}</p>
      </div>
    );
  if (!product)
    return (
      <section className="empty-state">
        <h1>Candle not found.</h1>
        <Link href="/shop" className="text-link">
          Back to shop <ArrowRight size={18} />
        </Link>
      </section>
    );
  return <ProductDetails key={product.id} product={product} />;
}
