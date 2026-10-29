"use client";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

export function ProductPhoto({ product, className = "" }: { product: Product; className?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`product-photo ${className}`} style={{ background: product.shade }}>
      {!failed && <img src={product.image} alt={product.name} loading="lazy" onError={() => setFailed(true)} />}
      {failed && <div className="candle-art" aria-hidden="true"><i className="flame" /><i className="wick" /><i className="vessel" /><span>JB</span></div>}
    </div>
  );
}
