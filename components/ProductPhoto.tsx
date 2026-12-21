"use client";
import Image from "next/image";
import { useState } from "react";
import type { Product } from "@/lib/catalog";

type PhotoProps = { src: string; alt: string; className?: string; sizes: string; priority?: boolean };
export function CandleImage({ src, alt, sizes, className, priority }: PhotoProps) {
  const [failed, setFailed] = useState("");
  if (!src || failed === src)
    return (
      <span className="jb-photo-fallback" role="img" aria-label={alt + " – image unavailable"}>
        JB
      </span>
    );
  return (
    <Image
      fill
      className={className}
      alt={alt}
      src={src}
      sizes={sizes}
      priority={priority}
      unoptimized={!src.startsWith("/")}
      onError={() => setFailed(src)}
    />
  );
}

export function ProductPhoto({ product }: { product: Product }) {
  return (
    <div className="product-photo" style={{ background: product.shade }}>
      <CandleImage src={product.image} alt={product.name} sizes="130px" />
    </div>
  );
}
