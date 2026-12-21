"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Sunrise, Sunset, Moon } from "lucide-react";
import { Mandala, Flourish, polar, scallopPath, Rosette } from "./Ornaments";

const moods = [
  { name: "Soft Morning", icon: Sunrise, caption: "Pale light, a fresh page and a slow start." },
  { name: "Golden Evening", icon: Sunset, caption: "The sun dips below the window. The table glows." },
  { name: "Midnight Glow", icon: Moon, caption: "A quiet room and a flicker of gold in the dark." },
];
export function GlowStudy({ decorate }: { decorate: boolean }) {
  const [mood, setMood] = useState(1);
  return (
    <section id="glow" className="mat-studysec" data-mood={mood} aria-label="The Art of the Glow">
      <div className="mat-study">
        <div className="mat-study-copy">
          <p className="mat-kicker mat-rise">
            <Rosette size={14} />A study in candlelight
          </p>
          <h2 className="mat-h2 mat-rise">The Art of the Glow</h2>
          <Flourish className="mat-study-flourish" seed={9} />
          <p className="mat-lede mat-rise" aria-live="polite">
            {moods[mood].caption}
          </p>
          <div className="mat-shades mat-rise" role="group" aria-label="Choose an ambience">
            {moods.map(({ name, icon: Icon }, i) => (
              <button
                key={name}
                className="mat-shade"
                type="button"
                aria-pressed={mood === i}
                onClick={() => setMood(i)}
              >
                <Icon size={18} /> {name}
              </button>
            ))}
          </div>
          <Link href="/shop" className="mat-btn mat-btn-maroon mat-rise">
            Explore candles <ArrowRight size={16} />
          </Link>
        </div>
        <div className="mat-thaali mat-rise" aria-hidden="true">
          <svg className="mat-thaali-rim" viewBox="-110 -110 220 220" aria-hidden="true">
            <path
              d={scallopPath(104, 48, 0)}
              fill="currentColor"
              fillOpacity="0.2"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <circle r="98" fill="none" stroke="currentColor" strokeWidth="2.4" />
            <circle r="93" fill="none" stroke="currentColor" strokeWidth="0.8" />
            {Array.from({ length: 48 }, (_, i) => {
              const [x, y] = polar(108.5, (i * Math.PI) / 24 + Math.PI / 48);
              return <circle key={i} cx={x} cy={y} r="1.3" fill="currentColor" />;
            })}
          </svg>
          <div className="mat-lantern">
            {decorate && <Mandala seed={18} className="mat-glow-mandala" strokeWidth={0.9} />}
            <div className="jb-halo" />
            <div className="jb-candle">
              <div className="jb-fire">
                <i />
              </div>
              <span>JB</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
