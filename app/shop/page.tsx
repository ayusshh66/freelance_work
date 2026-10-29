"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { useProducts } from "@/components/Providers";
import { ProductCard } from "@/components/ProductCard";

type Filter = string;
function ShopContent() {
  const params = useSearchParams();
  const { products, loading, error } = useProducts();
  const [category, setCategory] = useState<Filter>("All candles");
  const categories = useMemo(() => {
    const names = new Set(products.map((p) => p.category).filter(Boolean));
    if (products.some((p) => p.variants.some((v) => v.label.toLowerCase().includes("unscented")))) names.add("Unscented");
    return ["All candles", ...Array.from(names)];
  }, [products]);
  const [search, setSearch] = useState(params.get("q") || "");
  const [sort, setSort] = useState("featured");
  const urlQuery = params.get("q") || "";
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  if (lastUrlQuery !== urlQuery) { setLastUrlQuery(urlQuery); setSearch(urlQuery); }
  const filtered = useMemo(() => {
    const result = products.filter((p) => {
      const hasUnscented = p.variants.some((v) => v.label.toLowerCase().includes("unscented"));
      const categoryMatch = category === "All candles" || p.category === category || (category === "Unscented" && hasUnscented);
      const queryMatch = `${p.name} ${p.notes} ${p.description} ${p.variants.map((v) => v.label).join(" ")}`.toLowerCase().includes(search.trim().toLowerCase());
      return categoryMatch && queryMatch;
    });
    if (sort === "low") return [...result].sort((a, b) => a.price - b.price);
    if (sort === "high") return [...result].sort((a, b) => b.price - a.price);
    if (sort === "name") return [...result].sort((a, b) => a.name.localeCompare(b.name));
    return result;
  }, [category, search, sort, products]);
  if (loading) return <div className="page-loading">Loading candles...</div>;
  if (error) return <div className="empty-state"><h2>Could not load products.</h2><p>{error}</p></div>;
  return <div className="shop-page">
    <section className="page-banner"><p className="eyebrow muted">THE JB COLLECTION</p><h1>For the love<br/><em>of candles.</em></h1><p>Discover our House of JankiBallabh candle collection.</p></section>
    <div className="shop-toolbar"><div className="category-tabs" role="group" aria-label="Product categories">{categories.map((c) => <button key={c} aria-pressed={category === c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>{c}</button>)}</div>
      <div className="toolbar-controls"><label className="shop-search"><Search size={17}/><input aria-label="Filter products" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search candles"/></label><label className="sort-control"><SlidersHorizontal size={16}/><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name: A to Z</option></select></label></div>
    </div>
    <div className="shop-results"><p className="eyebrow muted">{filtered.length} PRODUCTS</p>{filtered.length ? <div className="product-grid shop-grid">{filtered.map((p) => <ProductCard product={p} key={p.id}/>)}</div> : <div className="empty-state"><h2>No candles found</h2><p>Try another search.</p><button className="button button-dark" onClick={() => { setSearch(""); setCategory("All candles"); }}>Clear filters</button></div>}</div>
  </div>;
}
export default function ShopPage() { return <Suspense fallback={<div className="page-loading">Loading collection...</div>}><ShopContent/></Suspense>; }
