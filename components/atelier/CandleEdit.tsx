"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { productMatches } from "@/lib/discovery";
import { useProducts } from "../Providers";
import { CandleImage } from "../ProductPhoto";
import { Damask, Emblem, Filigree, Mandala, SectionHead } from "./Ornaments";

const seed = 7;
import { useSite } from "../Site";
const fallbackPlates = [
  {
    title: "Everyday Glow",
    tone: "sand",
    query: "vanilla",
    blurb: "For the quiet hour between the last cup of tea and bedtime.",
  },
  {
    title: "Thoughtful Gifting",
    tone: "rose",
    query: "pack of 4",
    blurb: "A little light to share with the people who make you feel at home.",
  },
  {
    title: "Romantic Moments",
    tone: "maroon",
    query: "rose",
    blurb: "For dinner at home, long conversations and an extra place at the table.",
  },
  {
    title: "Festive Celebrations",
    tone: "plum",
    query: "marigold",
    blurb: "Welcome friends to a table set with flowers and candlelight.",
  },
];

export function CandleEdit({ decorate }: { decorate: boolean }) {
  const { products, loading } = useProducts();
  const { site, collections } = useSite();
  const highlights = [
    { title: site.editorial, blurb: site.editorialText, href: site.editorialLink, cta: site.editorialCta },
    { title: site.evening, blurb: site.eveningText, href: site.eveningLink, cta: site.eveningCta },
  ];
  const featured = collections.filter((c) => c.featured);
  const plates = featured.length
    ? featured.map((c, i) => ({
        title: c.name,
        blurb: c.description,
        tone: fallbackPlates[i % 4].tone,
        query: "",
        collection: c,
      }))
    : fallbackPlates.map((p) => ({ ...p, collection: null }));
  const [choice, setChoice] = useState("");
  const available = products.filter((p) => p.availability !== "sold_out");
  const gifting = available.find((p) => p.slug === "echoes-of-sun") ?? available[0];
  // Offer only searches that have live matches. New collections can also be
  // discovered by their actual category, even as fragrance notes change.
  const options = Array.from(
    new Set(["Marigold", "Rose", "Vanilla", "Peach", "Sage", ...available.map((p) => p.category)]),
  )
    .map((term) => ({ term, items: available.filter((p) => productMatches(p, term)) }))
    .filter((o) => o.items.length)
    .slice(0, 5);
  const chosen = options.find((o) => o.term === choice) ?? options[0];
  const queryUrl = (term: string) => "/shop?q=" + encodeURIComponent(term);
  return (
    <section id="collections" className="mat-edit" aria-label="The candle edit">
      <SectionHead kicker="Find your glow" title="The Candle Edit" />
      <div className="mat-bento">
        <article className="mat-tile">
          <div className="mat-tile-img">
            <CandleImage
              src={site.giftImage || gifting?.image || "/products/echoes-of-sun/cover.webp"}
              alt={gifting?.name || "A box of candles"}
              sizes="(max-width:1180px) 100vw, 50vw"
            />
          </div>
          <div className="mat-tile-shade" aria-hidden="true" />
          <div className="mat-frame-box">
            <i className="is-t" />
            <i className="is-b" />
            <i className="is-l" />
            <i className="is-r" />
            <p className="mat-kicker">For someone special</p>
            <h3>{site.gift}</h3>
            <p className="mat-frame-blurb">{site.giftText}</p>
            <Link
              className="mat-btn mat-btn-gold"
              href={site.giftLink || (gifting ? "/shop/" + gifting.slug : "/shop")}
            >
              {site.giftCta} <ArrowRight size={16} />
            </Link>
          </div>
        </article>
        {highlights.slice(0, 2).map((hl, i) => (
          <article key={hl.title} className={"mat-hl" + (i ? " is-deep" : "")}>
            <Damask className="mat-hl-damask" />
            {decorate && <Filigree corner="tl" seed={seed + 30 + i} className="mat-hl-fil" />}
            <div className="mat-hl-in">
              <h3>{hl.title}</h3>
              <p>{hl.blurb}</p>
              <Link className="mat-btn mat-btn-sm mat-btn-copper" href={hl.href}>
                {hl.cta}
              </Link>
            </div>
          </article>
        ))}
        <article className="mat-designs">
          {decorate && (
            <>
              <Filigree corner="tl" seed={seed + 40} className="mat-designs-fil is-tl" />
              <Filigree corner="tr" seed={seed + 41} className="mat-designs-fil is-tr" />
              <Filigree corner="bl" seed={seed + 42} className="mat-designs-fil is-bl" />
              <Filigree corner="br" seed={seed + 43} className="mat-designs-fil is-br" />
            </>
          )}
          <div className="mat-designs-in">
            <p className="mat-kicker">Candle finder</p>
            <h3>Find your glow</h3>
            <p className="mat-designs-blurb">Choose a note you love.</p>
            {chosen ? (
              <>
                <div className="mat-design-list" role="group" aria-label="Choose a fragrance or category">
                  {options.map(({ term }) => (
                    <button
                      type="button"
                      key={term}
                      aria-pressed={chosen.term === term}
                      className={"mat-design-row" + (chosen.term === term ? " is-on" : "")}
                      onClick={() => setChoice(term)}
                    >
                      {term}{" "}
                      <small>
                        <ArrowRight size={14} />
                      </small>
                    </button>
                  ))}
                </div>
                <p className="mat-design-sum" aria-live="polite">
                  {chosen.term} from <b>{formatPrice(Math.min(...chosen.items.map((p) => p.price)))}</b>
                </p>
                <Link className="mat-btn mat-btn-maroon" href={queryUrl(chosen.term)}>
                  See candles <ArrowRight size={16} />
                </Link>
              </>
            ) : loading ? (
              <p>Loading candles…</p>
            ) : (
              <Link className="mat-btn mat-btn-maroon" href="/shop">
                All candles
              </Link>
            )}
          </div>
        </article>
      </div>
      <div className="mat-plates">
        {plates.map((c, i) => (
          <article key={c.title} className={"mat-plate is-" + (c.tone ?? "sand")}>
            <Damask className="mat-plate-damask" />
            {decorate && (
              <Mandala seed={seed + 20 + i} className="mat-plate-mandala" fill={false} strokeWidth={0.6} />
            )}
            <div className="mat-plate-in">
              <Emblem size={34} />
              <h3>{c.title}</h3>
              <p>{c.blurb}</p>
              {c.collection ? (
                <Link
                  href={"/shop?collection=" + c.collection.id}
                  className="mat-btn mat-btn-sm mat-btn-copper"
                >
                  Explore
                </Link>
              ) : available.some((p) => productMatches(p, c.query)) ? (
                <Link href={queryUrl(c.query)} className="mat-btn mat-btn-sm mat-btn-copper">
                  {c.query}
                </Link>
              ) : (
                <Link href="/shop" className="mat-btn mat-btn-sm mat-btn-copper">
                  All candles
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
