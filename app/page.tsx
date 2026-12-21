"use client";
// House of JankiBallabh adaptation of Kedhareswer's 21st.dev atelier template.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useProducts } from "@/components/Providers";
import { ProductGrid } from "@/components/ProductCard";
import { CandleImage } from "@/components/ProductPhoto";
import {
  Brocade,
  Damask,
  Emblem,
  Filigree,
  Flourish,
  Mandala,
  Paisley,
  Rosette,
  Seal,
} from "@/components/atelier/Ornaments";
import { useAtelierMotion, useEditorialMotion } from "@/components/atelier/useAtelierMotion";
import DarwazaPreloader from "@/components/atelier/DarwazaPreloader";
import { CandleEdit } from "@/components/atelier/CandleEdit";
import { GlowStudy } from "@/components/atelier/GlowStudy";

const seed = 7;
import { useSite } from "@/components/Site";
const s = {
  lead: "The house",
  title: "Favourites",
  blurb: "A few candles we love, for your own table or someone else’s.",
};
export default function HomePage() {
  const { site } = useSite();
  const h = {
    kicker: "The art of slow living",
    title: [site.headline, site.accent],
    sub: site.description,
    cta: site.cta,
    seal: site.store.toUpperCase() + " · CANDLES · ",
    photoKicker: "The house collection",
    photoTitle: "Moments of warmth",
    photoCta: site.secondary,
  };
  const { products, loading, error, refreshProducts } = useProducts();
  const favourites = [...products.filter((p) => p.featured), ...products.filter((p) => !p.featured)].slice(
    0,
    4,
  );
  const hero = products.find((p) => p.slug === "golden-petals") ?? favourites[0];
  // The overhead photograph is composed for a portrait window. Prefer
  // the current cover whenever the original product media is replaced.
  const heroImage =
    hero?.image === "/products/golden-petals/cover.webp" ? hero.images?.[0] || hero.image : hero?.image;
  const { root, panelRef, winImg, winSvg, winOuter, winInner, hold, release } = useAtelierMotion();
  return (
    <div ref={root} className="jb-home">
      {site.entrance === "on" && <DarwazaPreloader hold={hold} release={release} />}
      <section className="mat-hero" aria-label="House of JankiBallabh candles">
        <div className="mat-panel mat-panel-l">
          <Damask className="mat-panel-damask" />
          <Mandala seed={seed} className="mat-split-mandala is-l" />
          <Filigree corner="tl" seed={seed} className="mat-hero-fil is-tl" />
          <Filigree corner="bl" seed={seed + 2} className="mat-hero-fil is-bl" />
          <div className="mat-hero-copy">
            <p className="mat-kicker mat-rise">
              <Rosette size={12} /> {h.kicker} <Rosette size={12} />
            </p>
            <h1 className="mat-hero-title" aria-label={h.title.join(" ")}>
              {h.title.map((w, i) => (
                <span key={i} className="mat-line" aria-hidden="true">
                  <span className="mat-word">{w}</span>
                </span>
              ))}
            </h1>
            <Flourish className="mat-hero-flourish" />
            <p className="mat-hero-sub mat-rise">{h.sub}</p>
            <div className="mat-hero-actions mat-rise">
              <Link href={site.destination} className="mat-btn mat-btn-line">
                <Rosette size={16} /> {h.cta}
              </Link>
            </div>
          </div>
        </div>
        <div className="mat-panel mat-panel-r" ref={panelRef}>
          <Damask className="mat-panel-damask" />
          <Mandala seed={seed} className="mat-split-mandala is-r" />
          <Filigree corner="tr" seed={seed + 4} className="mat-hero-fil is-tr" />
          <Filigree corner="br" seed={seed + 6} className="mat-hero-fil is-br" />
          <div ref={winImg} className="mat-win-img">
            <div className="jb-arch-crop">
              <CandleImage
                src={site.hero || heroImage || "/products/golden-petals/extra-1.webp"}
                alt={hero?.name || "House of JankiBallabh candles"}
                sizes="(max-width: 900px) 100vw, 50vw"
                priority
              />
            </div>
          </div>
          <div className="mat-win-shade" aria-hidden="true" />
          <svg ref={winSvg} className="mat-win-lines" aria-hidden="true" preserveAspectRatio="none">
            <path
              ref={winOuter}
              className="mat-win-line mat-dr"
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path
              ref={winInner}
              className="mat-win-line mat-dr"
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth="0.9"
            />
          </svg>
          <Seal text={h.seal} className="mat-hero-seal" />
          <div className="mat-photo-label">
            <p className="mat-kicker mat-rise">
              <Rosette size={12} /> {h.photoKicker} <Rosette size={12} />
            </p>
            <h2 className="mat-photo-title mat-rise">{h.photoTitle}</h2>
            <Link href={site.secondaryLink} className="mat-btn mat-btn-ghost mat-rise">
              {h.photoCta} <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="mat-hero-frame" aria-hidden="true">
          <i className="is-t" />
          <i className="is-b" />
          <i className="is-l" />
          <i className="is-r" />
        </div>
        <Brocade className="mat-hero-split" vertical />
        <Brocade className="mat-hero-sill" />
      </section>
      <section id="favourites" className="mat-sellers" aria-labelledby="mat-sellers-title">
        <div className="mat-twin">
          <p className="mat-twin-l">{s.lead}</p>
          <div className="mat-twin-mid" aria-hidden="true">
            <Flourish className="mat-twin-flourish" seed={11} />
            <Emblem size={64} />
          </div>
          <h2 id="mat-sellers-title" className="mat-twin-r">
            {s.title}
          </h2>
        </div>
        <p className="mat-lede">{s.blurb}</p>
        {loading ? (
          <p className="jb-status" role="status">
            Loading candles…
          </p>
        ) : error ? (
          <div className="jb-status" role="alert">
            We couldn’t load the collection.{" "}
            <button className="text-link" onClick={refreshProducts}>
              Try again
            </button>
          </div>
        ) : favourites.length ? (
          <ProductGrid products={favourites} />
        ) : (
          <p className="jb-status">There are no published candles at the moment.</p>
        )}
        <Link href="/shop" className="mat-btn mat-btn-maroon">
          All candles <ArrowRight size={16} />
        </Link>
      </section>
      <Editorial />
    </div>
  );
}

function Editorial() {
  const { site } = useSite();
  const her = { kicker: site.store, title: site.storyTitle, body: site.story.split("\n") };
  const { editorial, decorate } = useEditorialMotion();
  return (
    <div ref={editorial}>
      <CandleEdit decorate={decorate} />
      {/* heritage */}
      <section id="story" className="mat-heritage" aria-labelledby="mat-heritage-title">
        <Damask className="mat-heritage-damask" />
        {decorate && (
          <>
            <Filigree corner="tl" seed={seed + 50} className="mat-her-fil is-tl" />
            <Filigree corner="tr" seed={seed + 51} className="mat-her-fil is-tr" />
            <Filigree corner="bl" seed={seed + 52} className="mat-her-fil is-bl" />
            <Filigree corner="br" seed={seed + 53} className="mat-her-fil is-br" />
            <Paisley seed={seed} className="mat-paisley-l" />
            <Paisley seed={seed + 1} className="mat-paisley-r" flip />
          </>
        )}
        <div className="mat-heritage-in">
          <p className="mat-kicker mat-rise">
            <Rosette size={12} /> {her.kicker} <Rosette size={12} />
          </p>
          <h2 id="mat-heritage-title" className="mat-h2 mat-rise">
            {her.title}
          </h2>
          <Flourish className="mat-heritage-flourish" seed={6} />
          {her.body.map((para, i) => (
            <p key={i} className="mat-heritage-p mat-rise">
              {para}
            </p>
          ))}
          <Link href="/shop" className="mat-btn mat-btn-maroon mat-rise">
            Find your favourite <ArrowRight size={16} />
          </Link>
          <Emblem size={72} className="mat-heritage-emblem" />
        </div>
      </section>
      <GlowStudy decorate={decorate} />
    </div>
  );
}
