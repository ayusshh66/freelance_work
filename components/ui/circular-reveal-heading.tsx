"use client";

import React, { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface TextItem {
  text: string;
  image: string;
}

interface CircularRevealHeadingProps {
  items: TextItem[];
  centerText: React.ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg";
}

// Original 21st.dev component dimensions, motion and hover behavior.
// Only the neutral colors have been replaced with House of JankiBallabh colors.
const sizeConfig = {
  sm: {
    container: "h-[300px] w-[300px]",
    fontSize: "text-xs",
    tracking: "tracking-[0.25em]",
    radius: 160,
    gap: 40,
    imageSize: "w-[75%] h-[75%]",
  },
  md: {
    container: "h-[400px] w-[400px]",
    fontSize: "text-sm",
    tracking: "tracking-[0.3em]",
    radius: 160,
    gap: 30,
    imageSize: "w-[75%] h-[75%]",
  },
  lg: {
    container: "h-[500px] w-[500px]",
    fontSize: "text-base",
    tracking: "tracking-[0.35em]",
    radius: 160,
    gap: 20,
    imageSize: "w-[75%] h-[75%]",
  },
};

function usePreloadImages(images: string[]) {
  const [loaded, setLoaded] = useState(false);
  // A stable dependency avoids repeatedly preloading images on every render.
  const imageKey = images.join("\u0001");

  useEffect(() => {
    let active = true;
    const urls = imageKey ? imageKey.split("\u0001") : [];
    if (!urls.length) {
      setLoaded(false);
      return;
    }
    setLoaded(false);
    Promise.all(
      urls.map(
        (url) =>
          new Promise<void>((resolve, reject) => {
            const image = new window.Image();
            image.onload = () => resolve();
            image.onerror = () => reject(new Error(`Could not preload ${url}`));
            image.src = url;
          }),
      ),
    )
      .then(() => {
        if (active) setLoaded(true);
      })
      .catch(() => {
        // Continue showing the logo if a linked product image isn't available.
        if (active) setLoaded(false);
      });
    return () => {
      active = false;
    };
  }, [imageKey]);

  return loaded;
}

function ImageOverlay({
  image,
  size,
}: {
  image: string;
  size: "sm" | "md" | "lg";
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
    >
      <motion.img
        src={image}
        alt=""
        className={`${sizeConfig[size].imageSize} rounded-full object-cover`}
        style={{ filter: "brightness(0.9)" }}
      />
    </motion.div>
  );
}

export function CircularRevealHeading({
  items,
  centerText,
  className = "",
  size = "md",
}: CircularRevealHeadingProps) {
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const config = sizeConfig[size];
  const imagesLoaded = usePreloadImages(items.map((item) => item.image));
  const gradientId = useId().replace(/:/g, "");
  const pathId = `${gradientId}-curve`;
  const fillId = `${gradientId}-gradient`;

  const totalItems = items.length;
  const totalGapDegrees = config.gap * totalItems;
  const availableDegrees = 360 - totalGapDegrees;
  const segmentDegrees = totalItems > 0 ? availableDegrees / totalItems : 0;

  return (
    <motion.div
      whileHover={{
        boxShadow: "20px 20px 40px #8d9e83, -20px -20px 40px #F7F3E8",
      }}
      whileTap={{ scale: 0.98 }}
      animate={{ y: [0, -8, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      className={`relative overflow-hidden rounded-full bg-[#F7F3E8] shadow-[16px_16px_32px_#8d9e83,-16px_-16px_32px_#F7F3E8] transition-all duration-500 ease-out ${config.container} ${className}`}
    >
      <AnimatePresence>
        {activeImage && imagesLoaded && (
          <ImageOverlay image={activeImage} size={size} />
        )}
      </AnimatePresence>

      <motion.div
        className="absolute inset-[2px] rounded-full bg-[#F7F3E8]"
        style={{
          boxShadow: "inset 6px 6px 12px #cbd4b9, inset -6px -6px 12px #ffffff",
        }}
      />
      <motion.div
        className="absolute inset-[12px] rounded-full bg-[#F7F3E8]"
        style={{
          boxShadow: "inset 4px 4px 8px #cbd4b9, inset -4px -4px 8px #ffffff",
        }}
      />

      <motion.div className="absolute inset-0 flex items-center justify-center">
        <AnimatePresence>
          {!activeImage && (
            <motion.div
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="relative z-10 rounded-3xl bg-[#F7F3E8] p-4"
              whileHover={{
                boxShadow: "inset 3px 3px 6px #cbd4b9, inset -3px -3px 6px #ffffff",
              }}
            >
              {centerText}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <motion.div
        className="absolute inset-0"
        initial={{ rotate: 0 }}
        animate={{ rotate: 360 }}
        transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
      >
        <svg viewBox="0 0 400 400" className="h-full w-full" aria-label="House of JankiBallabh — candles, fragrance, warmth and gifting">
          <defs>
            <linearGradient id={fillId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#344E41" />
              <stop offset="100%" stopColor="#A3B18A" />
            </linearGradient>
            <path
              id={pathId}
              fill="none"
              d={`M 200,200 m -${config.radius},0 a ${config.radius},${config.radius} 0 1,1 ${config.radius * 2},0 a ${config.radius},${config.radius} 0 1,1 -${config.radius * 2},0`}
            />
          </defs>
          {items.map((item, index) => {
            const startPosition = index * (segmentDegrees + config.gap);
            const startOffset = `${(startPosition / 360) * 100}%`;
            return (
              <g key={`${item.text}-${index}`}>
                <text
                  className={`${config.fontSize} ${config.tracking} cursor-pointer font-medium uppercase transition-all duration-300`}
                  onMouseEnter={() => imagesLoaded && setActiveImage(item.image)}
                  onMouseLeave={() => setActiveImage(null)}
                  style={{ fill: `url(#${fillId})` }}
                >
                  <textPath
                    href={`#${pathId}`}
                    startOffset={startOffset}
                    textLength={`${segmentDegrees * 1.8}`}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {item.text}
                  </textPath>
                </text>
              </g>
            );
          })}
        </svg>
      </motion.div>
    </motion.div>
  );
}
