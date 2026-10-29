"use client";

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
        {chosen.type === "video" ? (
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
          <img
            key={chosen.src}
            src={chosen.src}
            alt={`${product.name} — photo ${active + 1}`}
            loading={active === 0 ? "eager" : "lazy"}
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
                <span className="product-gallery-video-thumb"><Play size={22} fill="currentColor"/> Video</span>
              ) : (
                <img src={item.src} alt="" loading="lazy" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
