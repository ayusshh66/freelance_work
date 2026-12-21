"use client";
import { CandleImage } from "./ProductPhoto";

import { useState } from "react";
import { Play } from "lucide-react";
import type { Product } from "@/lib/catalog";

type Media = { type: "image" | "video"; src: string };

export function ProductGallery({ product }: { product: Product }) {
  const images = [product.image, ...(product.images ?? [])].filter(
    (value, index, values) => value && values.indexOf(value) === index,
  );
  const media: Media[] = [
    ...images.map((src): Media => ({ type: "image", src })),
    ...(product.video ? [{ type: "video" as const, src: product.video }] : []),
  ];
  const [active, setActive] = useState(0);
  const chosen = media[active] ?? media[0];

  return (
    <div className="product-gallery" style={{ backgroundColor: product.shade }}>
      <div className="product-gallery-main">
        {!chosen ? (
          <span className="jb-photo-fallback">JB</span>
        ) : chosen.type === "video" ? (
          <video
            key={chosen.src}
            src={chosen.src}
            controls
            playsInline
            preload="metadata"
            poster={product.image}
            aria-label={`${product.name} product video`}
          >
            Your browser does not support video playback.
          </video>
        ) : (
          <CandleImage
            key={chosen.src}
            src={chosen.src}
            alt={
              product.specs?.[active === 0 ? "Cover alt" : "Photo " + (active - 1) + " alt"] ||
              `${product.name} — photo ${active + 1}`
            }
            sizes="(max-width: 850px) 100vw, 50vw"
            priority={active === 0}
          />
        )}
      </div>
      {media.length > 1 && (
        <div className="product-gallery-thumbs" role="group" aria-label="Product photos and videos">
          {media.map((item, index) => (
            <button
              key={`${item.type}-${item.src}`}
              type="button"
              className={active === index ? "active" : ""}
              onClick={() => setActive(index)}
              aria-label={item.type === "video" ? "Show product video" : `Show product photo ${index + 1}`}
              aria-pressed={active === index}
            >
              {item.type === "video" ? (
                <span className="product-gallery-video-thumb">
                  <Play size={22} fill="currentColor" /> Video
                </span>
              ) : (
                <CandleImage src={item.src} alt="" sizes="86px" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
