"use client";

import React, { useId } from "react";

/**
 * JB adaptation of the Vengeance UI Morph Text component.
 * Same SVG alpha threshold + rotating blur/sharp word effect.
 * Uses the site's existing font; no shadcn/utility dependency needed.
 */
export interface MorphTextProps {
    words?: string[];
    interval?: number;
    subtext?: string;
    fontSize?: string;
    fontFamily?: string;
    className?: string;
    textClassName?: string;
    subtextClassName?: string;
}

export function MorphText({
    words = ["A feeling.", "A memory.", "A moment."],
    interval = 3000,
    subtext,
    fontSize = "clamp(2.4rem, 6.6vw, 6.3rem)",
    fontFamily = 'var(--display, "Cormorant Garamond", Georgia, serif)',
    className = "",
    textClassName = "",
    subtextClassName = "",
}: MorphTextProps) {
    const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
    const filterId = `jb-morph-filter-${uid}`;
    const animationName = `jb-morph-rotate-${uid}`;
    const fadeName = `jb-morph-subtext-${uid}`;
    const safeWords = words.length ? words : ["A feeling."];
    const count = safeWords.length;
    const wordSeconds = Math.max(500, interval) / 1000;
    const cycleSeconds = wordSeconds * count;
    const slot = 100 / count;
    const fade = Math.min(slot * 0.18, 6);
    const hold = slot - fade;
    // Start with the first word fully visible; subsequent words follow in order.
    const fadeOffsetSeconds = (fade / 100) * cycleSeconds;

    return (
        <div className={`jb-morph-root ${className}`}>
            <svg
                aria-hidden="true"
                focusable="false"
                style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
            >
                <defs>
                    <filter id={filterId}>
                        <feColorMatrix
                            in="SourceGraphic"
                            type="matrix"
                            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -9"
                            result="goo"
                        />
                        <feComposite in="SourceGraphic" in2="goo" operator="atop" />
                    </filter>
                </defs>
            </svg>

            <div
                className={`jb-morph-text ${textClassName}`}
                style={{ fontSize, fontFamily, filter: `url(#${filterId})` }}
            >
                <div className="jb-morph-rotator">
                    {safeWords.map((word, index) => (
                        <span
                            className="jb-morph-word"
                            key={`${word}-${index}`}
                            style={{
                                animationName,
                                animationDuration: `${cycleSeconds}s`,
                                animationDelay: `-${(count - index) * wordSeconds + fadeOffsetSeconds}s`,
                                animationTimingFunction: "ease-in-out",
                                animationIterationCount: "infinite",
                                animationFillMode: "both",
                            }}
                        >
                            {word}
                        </span>
                    ))}
                </div>
            </div>

            {subtext ? (
                <p
                    className={`jb-morph-subtext ${subtextClassName}`}
                    style={{ animation: `${fadeName} 1s ease-out 0.5s both`, fontFamily }}
                >
                    {subtext}
                </p>
            ) : null}

            <style>{`
        @keyframes ${animationName} {
          0% { opacity: 0; filter: blur(20px); transform: translate(-50%, -50%) scale(.82); }
          ${fade}% { opacity: 1; filter: blur(0px); transform: translate(-50%, -50%) scale(1); }
          ${hold}% { opacity: 1; filter: blur(0px); transform: translate(-50%, -50%) scale(1); }
          ${slot}% { opacity: 0; filter: blur(20px); transform: translate(-50%, -50%) scale(1.16); }
          100% { opacity: 0; filter: blur(20px); transform: translate(-50%, -50%) scale(1.16); }
        }
        @keyframes ${fadeName} {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
        </div>
    );
}

export default MorphText;
