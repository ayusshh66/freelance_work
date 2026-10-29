"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Product } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import { useCart } from "./Providers";
import { ProductPhoto } from "./ProductPhoto";

export function ProductCard({ product }: { product: Product }) {
  const { add } = useCart();
  const isSoldOut = product.availability === "sold_out";
  return <article className="product-card">
    <div className="product-card-media">
      <Link href={`/shop/${product.slug}`} aria-label={`View ${product.name}`}><ProductPhoto product={product} /></Link>
      {product.variants.length > 1
        ? <Link className="quick-add" href={`/shop/${product.slug}`} aria-label={`Choose a pack for ${product.name}`} title="Choose pack"><Plus size={19}/></Link>
        : <button className="quick-add" disabled={isSoldOut} onClick={() => add(product.id, 1, product.variants[0].id)} aria-label={isSoldOut ? `${product.name} sold out` : `Add ${product.name} to cart`} title={isSoldOut ? "Sold out" : "Add to cart"}><Plus size={19}/></button>}
    </div>
    {isSoldOut && <span className="product-sold-out">Sold out</span>}
    <div className="product-card-details">
      <div><Link href={`/shop/${product.slug}`} className="product-name">{product.name}</Link><p className="eyebrow muted">{product.notes}</p></div>
      <span className="price">{product.variants.length > 1 ? "From " : ""}{formatPrice(product.price)}</span>
    </div>
  </article>;
}
