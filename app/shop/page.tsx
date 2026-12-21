"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { useProducts } from "@/components/Providers";
import { categoriesFor, productMatches, hasUnscented } from "@/lib/discovery";
import { ProductGrid } from "@/components/ProductCard";
import { Damask, Flourish, Mandala } from "@/components/atelier/Ornaments";

import { useSite } from "@/components/Site";
import { CandleImage } from "@/components/ProductPhoto";
function Collection() {
  const params = useSearchParams();
  return (
    <ShopContent
      key={params.toString()}
      query={params.get("q") ?? ""}
      initialCategory={params.get("category") ?? "All candles"}
    />
  );
}
function ShopContent({ query, initialCategory }: { query: string; initialCategory: string }) {
  const { products, loading, error, refreshProducts } = useProducts();
  const [category, setCategory] = useState(initialCategory);
  const { collections } = useSite();
  const params = useSearchParams();
  const [group, choose] = useState(params.get("collection") || "");
  const current = collections.find((c) => c.id === group);
  const categories = ["All candles", ...categoriesFor(products)];
  const [search, setSearch] = useState(query);
  const [sort, setSort] = useState("featured");
  const filtered = useMemo(() => {
    const result = products.filter((p) => {
      return (
        (category === "All candles" ||
          category === p.category ||
          (category === "Unscented" && hasUnscented(p))) &&
        (!current || current.members.includes(p.id)) &&
        productMatches(p, search)
      );
    });
    if (sort === "low") return [...result].sort((a, b) => a.price - b.price);
    if (sort === "high") return [...result].sort((a, b) => b.price - a.price);
    if (sort === "name") return [...result].sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [category, search, sort, products, current]);
  if (loading) return <div className="page-loading">Loading candles...</div>;
  if (error)
    return (
      <div className="empty-state" role="alert">
        <h2>We couldn’t load the collection.</h2>
        <button className="button button-dark" onClick={refreshProducts}>
          Try again
        </button>
      </div>
    );
  return (
    <div className="shop-page">
      <section className="page-banner">
        <Damask />
        <Mandala seed={13} className="jb-edge left" />
        <Mandala seed={13} className="jb-edge right" />
        <p className="eyebrow muted">House of JankiBallabh</p>
        <h1>
          {current ? (
            current.name
          ) : (
            <>
              The <em>Collection</em>
            </>
          )}
        </h1>
        <Flourish />
        {current && (
          <>
            <p>{current.description}</p>
            {current.image && (
              <div style={{ position: "relative", width: 180, height: 130, margin: "auto" }}>
                <CandleImage src={current.image} alt={current.name} sizes="180px" />
              </div>
            )}
          </>
        )}
      </section>
      <div className="shop-toolbar">
        <div className="category-tabs" role="group" aria-label="Product categories">
          {categories.map((c) => (
            <button
              key={c}
              aria-pressed={category === c}
              className={category === c ? "active" : ""}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="toolbar-controls">
          {!!collections.length && (
            <label className="sort-control">
              <select aria-label="Collections" value={group} onChange={(e) => choose(e.target.value)}>
                <option value="">All collections</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="shop-search">
            <Search size={17} />
            <input
              aria-label="Filter products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search candles"
            />
          </label>
          <label className="sort-control">
            <SlidersHorizontal size={16} />
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products">
              <option value="featured">Featured</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </label>
        </div>
      </div>
      <div className="shop-results">
        <p className="eyebrow muted" role="status">
          {filtered.length} {filtered.length === 1 ? "candle" : "candles"}
        </p>
        {filtered.length ? (
          <ProductGrid products={filtered} />
        ) : !products.length ? (
          <div className="empty-state">
            <h2>No candles are available yet.</h2>
          </div>
        ) : (
          <div className="empty-state">
            <h2>No candles found</h2>
            <p>Try another search or category.</p>
            <button
              className="button button-dark"
              onClick={() => {
                setSearch("");
                choose("");
                setCategory("All candles");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export default function ShopPage() {
  return (
    <Suspense fallback={<div className="page-loading">Loading collection...</div>}>
      <Collection />
    </Suspense>
  );
}
