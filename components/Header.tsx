"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, ShoppingBag, UserRound, Menu, X, ArrowUpRight } from "lucide-react";

import { useCart, useProducts } from "./Providers";

export function Header() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { count } = useCart();
  const { products } = useProducts();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => { setSearchOpen(false); setMenuOpen(false); }, [pathname]);
  const suggestions = products.filter((p) => `${p.name} ${p.category} ${p.notes}`.toLowerCase().includes(query.toLowerCase())).slice(0, 4);
  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setSearchOpen(false);
    router.push(`/shop?q=${encodeURIComponent(query.trim())}`);
  }
  return <>
    <header className="site-header">
      <Link href="/" className="wordmark" aria-label="House of JankiBallabh home"><span className="wordmark-initial">JB</span><span>HOUSE OF<br/>JANKIBALLABH</span></Link>
      <nav className={`main-nav ${menuOpen ? "main-nav-open" : ""}`} aria-label="Main navigation">
        <Link href="/">Home</Link><Link href="/shop">Shop all</Link><Link href="/account">Account</Link>
      </nav>
      <div className="header-actions">
        <button onClick={() => setSearchOpen((v) => !v)} aria-label="Search products" aria-expanded={searchOpen}><Search size={21}/><span className="header-text">Search</span></button>
        <Link href="/account" aria-label="Account" className="header-account"><UserRound size={20}/></Link>
        <Link href="/cart" aria-label={`Cart with ${count} items`}><ShoppingBag size={21}/><span className="cart-count">{count}</span></Link>
        <button className="mobile-menu" onClick={() => setMenuOpen((v) => !v)} aria-label="Toggle menu">{menuOpen ? <X size={23}/> : <Menu size={23}/>}</button>
      </div>
    </header>
    {searchOpen && <div className="search-panel">
      <form onSubmit={search} className="search-form"><Search size={25}/><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the collection..." aria-label="Search candles"/><button className="text-link" type="submit">Search <ArrowUpRight size={18}/></button><button type="button" onClick={() => setSearchOpen(false)} aria-label="Close search"><X size={22}/></button></form>
      <div className="search-suggestions"><p className="eyebrow muted">{query ? "MATCHING CANDLES" : "DISCOVER OUR CANDLES"}</p>{suggestions.length ? suggestions.map((p) => <Link key={p.id} href={`/shop/${p.slug}`} onClick={() => setSearchOpen(false)}>{p.name} <ArrowUpRight size={15}/></Link>) : <p>No candles found. Try another search.</p>}</div>
    </div>}
  </>;
}
