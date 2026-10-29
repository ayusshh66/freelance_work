"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Sparkle } from "lucide-react";
import { useProducts } from "@/components/Providers";
import { ProductCard } from "@/components/ProductCard";
import { ProductPhoto } from "@/components/ProductPhoto";
import { CircularRevealHeading } from "@/components/ui/circular-reveal-heading";
import { ImageTrail } from "@/components/ui/image-trail";
import { MorphText } from "@/components/ui/morph-text";

/**
 * House of JankiBallabh — the original editorial homepage.
 * Products come from Supabase through useProducts().
 * There is no shop search, filter, or category UI on this page.
 * Image Trail occupies #jb-home-animation-slot using only published product images.
 */
export default function HomePage() {
  const { products, loading, error } = useProducts();

  // Show up to four EXISTING published products — never invented demo items.
  const favourites = [
    ...products.filter((product) => product.featured),
    ...products.filter((product) => !product.featured),
  ].slice(0, 4);

  const giftingProduct =
    products.find((product) => product.slug === "peaches-and-promises") ??
    products[products.length - 1];

  // Only product images published by your admin in Supabase.
  // No generic / stock images or fabricated products.
  const trailImages = products
    .filter((product) => Boolean(product.image))
    .map((product) => ({ src: product.image, alt: product.name }));

  // The four hover photos are existing House of JankiBallabh candles.
  // Read live image paths so admin-uploaded photos are reflected automatically.
  const circleItems = [
    {
      text: "CANDLES",
      image: products.find((product) => product.slug === "golden-petals")?.image ?? "/products/golden-petals/cover.webp",
    },
    {
      text: "FRAGRANCE",
      image: products.find((product) => product.slug === "velvet-letters")?.image ?? "/products/velvet-letters/cover.webp",
    },
    {
      text: "WARMTH",
      image: products.find((product) => product.slug === "echoes-of-sun")?.image ?? "/products/echoes-of-sun/cover.webp",
    },
    {
      text: "GIFTING",
      image: products.find((product) => product.slug === "sacred-earth")?.image ?? "/products/sacred-earth/cover.webp",
    },
  ];

  return (
    <>
      {/* 1 — DARK GREEN EDITORIAL HERO */}
      <section className="hero" aria-labelledby="jb-hero-heading">
        <div className="hero-copy">
          <p className="eyebrow hero-overline">
            <Sparkle size={15} aria-hidden="true" />
            ART OF SLOW LIVING
          </p>

          <h1 id="jb-hero-heading">
            Light a little
            <br />
            <em>magic.</em>
          </h1>

          <p className="hero-subtitle">
            Handcrafted candles to fill the little moments with warmth,
            wonder and a touch of everyday beauty.
          </p>

          <Link href="/shop" className="button button-cream">
            Explore our candles <ArrowUpRight size={18} aria-hidden="true" />
          </Link>

          <div className="hero-serial">
            EST. WITH LOVE <span>✳</span> HOUSE OF JB
          </div>
        </div>

        <div className="hero-visual">
          {/* Vengeance UI image trail: only your published product images. */}
          <ImageTrail
            id="jb-home-animation-slot"
            className="hero-image jb-trail-hero"
            images={trailImages}
            threshold={74}
            minDelay={45}
            duration={1100}
            maxItems={9}
            rotationRange={34}
            imageClassName="jb-trail-photo"
          >
            <div className="jb-trail-message">
              <span className="eyebrow">CURIOUS?</span>
              <h2>Move to reveal <em>the glow.</em></h2>
              <p>{loading ? "Loading the collection..." : "Hover to discover our candles."}</p>
            </div>
          </ImageTrail>
          <div className="hero-stamp" aria-hidden="true">
            <Image src="/brand-logo.png" alt="" width={130} height={130} />
          </div>
          <p className="hero-photo-caption">A little light goes a long way. / 01</p>
        </div>
      </section>

      {/* 2 — MOVING SAGE TEXT STRIP */}
      <div className="marquee" aria-hidden="true">
        <div>
          SMALL RITUALS, BIG FEELINGS ✳ MADE WITH CARE ✳ LIGHT YOUR SPACE ✳
          SMALL RITUALS, BIG FEELINGS ✳ MADE WITH CARE ✳ LIGHT YOUR SPACE ✳
          SMALL RITUALS, BIG FEELINGS ✳ MADE WITH CARE ✳ LIGHT YOUR SPACE ✳
        </div>
      </div>

      {/* 3 — LARGE TYPOGRAPHIC INTRO */}
      <section className="section section-intro">
        <p className="eyebrow muted">WELCOME TO OUR WORLD</p>
        <h2 className="jb-intro-static-heading">
          Not just a candle.
          <span className="sr-only"> A feeling, a memory, a moment.</span>
        </h2>
        <div className="jb-intro-morph-wrap" aria-hidden="true">
          <MorphText
            words={["A feeling.", "A memory.", "A moment."]}
            interval={5000}
            fontSize="clamp(2.4rem, 6.6vw, 6.3rem)"
            fontFamily='var(--display, "Cormorant Garamond", Georgia, serif)'
            className="jb-intro-morph"
          />
        </div>
        <Link href="/shop" className="text-link">
          Discover the collection <ArrowUpRight size={19} aria-hidden="true" />
        </Link>
      </section>

      {/* 4 — FOUR REAL FEATURED PRODUCTS; SHOP CONTROLS STAY IN /shop */}
      <section className="section featured-section" aria-labelledby="jb-favourites-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow muted">CURATED FOR YOU</p>
            <h2 id="jb-favourites-heading">
              Our favourites<span className="heading-star">✳</span>
            </h2>
          </div>
          <Link href="/shop" className="text-link">
            Shop all candles <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <p>Loading candles...</p>
        ) : error ? (
          <p role="alert">Could not load candles: {error}</p>
        ) : favourites.length ? (
          <div className="product-grid">
            {favourites.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <p>Featured products will appear here after they are published.</p>
        )}
      </section>

      {/* 5 — SAGE BRAND STORY */}
      <section className="brand-story">
        <div className="story-mark jb-story-mark">
          <CircularRevealHeading
            items={circleItems}
            size="md"
            className="jb-circular-reveal"
            centerText={
              <Image
                src="/brand-logo.png"
                alt="House of JankiBallabh emblem"
                width={145}
                height={145}
                className="rounded-full"
              />
            }
          />
        </div>
        <div className="story-content">
          <p className="eyebrow">A STORY IN EVERY FLAME</p>
          <h2>
            Quiet luxury.
            <br />
            <em>Everyday warmth.</em>
          </h2>
          <p>
            We believe the smallest rituals often become our most treasured
            ones. Our collection celebrates thoughtful details, beautiful
            fragrances and meaningful gifting.
          </p>
          <Link href="/shop" className="button button-outline">
            Find your favourite <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 6 — GIFTING / CLOSING SECTION */}
      <section className="section bottom-feature">
        <div>
          <p className="eyebrow muted">A LITTLE SOMETHING SPECIAL</p>
          <h2>
            Give the gift
            <br />
            <em>of glow.</em>
          </h2>
          <p>
            For birthdays, celebrations or simply because — discover candles
            worth sharing.
          </p>
          <Link className="text-link" href="/shop">
            Explore the collection <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
        </div>
        {giftingProduct && (
          <div className="bottom-feature-image">
            <ProductPhoto product={giftingProduct} />
          </div>
        )}
      </section>
    </>
  );
}
