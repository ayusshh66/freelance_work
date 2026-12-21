"use client";
import { useState, useRef, useEffect, useLayoutEffect, type FormEvent } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Search, UserRound, ShoppingBag, ChevronDown, ArrowUpRight, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { formatPrice } from "@/lib/catalog";
import { categoriesFor, productMatches } from "@/lib/discovery";
import { Brocade, Damask, Rosette } from "./atelier/Ornaments";
import { useAuth, useProducts, useCart } from "./Providers";
import { useBag } from "./Bag";
import { useModal } from "./SmoothScroll";

import { useSite } from "./Site";
const nav = [
  ["Home", "/"],
  ["Shop", "/shop"],
  ["The Candle Edit", "/#collections"],
  ["Our Story", "/#story"],
  ["The Glow", "/#glow"],
];

function SearchPanel({ close }: { close: () => void }) {
  const ref = useModal();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { products, loading, error } = useProducts();
  const suggestions = products.filter((p) => productMatches(p, query)).slice(0, 5);
  function search(e: FormEvent) {
    e.preventDefault();
    close();
    router.push("/shop?q=" + encodeURIComponent(query.trim()));
  }
  return (
    <dialog
      ref={ref}
      data-lenis-prevent=""
      className="jb-search"
      aria-label="Search the collection"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <form className="search-form" role="search" onSubmit={search}>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search candles…"
            aria-label="Search candles"
          />
          <button type="submit" aria-label="Submit search">
            <Search />
          </button>
          <button type="button" aria-label="Close search" onClick={close}>
            <X />
          </button>
        </form>
        <div className="search-suggestions">
          <p className="eyebrow muted">{query ? "Matching candles" : "Discover our candles"}</p>
          {loading ? (
            <p>Loading candles…</p>
          ) : error ? (
            <p>Couldn’t load the collection.</p>
          ) : suggestions.length ? (
            suggestions.map((p) => (
              <Link key={p.id} href={"/shop/" + p.slug} onClick={close}>
                {p.name}
                <ArrowUpRight size={15} />
              </Link>
            ))
          ) : (
            <p>No candles found. Try another search.</p>
          )}
        </div>
      </div>
    </dialog>
  );
}

function BagButton({ mini = false }: { mini?: boolean }) {
  const { count } = useCart();
  const open = useBag();
  return (
    <button
      type="button"
      className={"mat-bag-btn " + (mini ? "mat-mini-bag" : "mat-icon-btn")}
      aria-label={"Your bag, " + count + " items"}
      onClick={open}
    >
      <ShoppingBag size={20} />
      <span className={"mat-bag-badge" + (count ? " is-on" : "")} aria-hidden="true">
        {count}
      </span>
    </button>
  );
}

export function Header() {
  const { site, collections } = useSite();
  const marquee = Array.from({ length: 4 }, () => site.announcements.split("\n")).flat();
  const path = usePathname();
  const { products } = useProducts();
  const { total } = useCart();
  const { user } = useAuth();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const navbar = useRef<HTMLElement>(null);
  const categories = categoriesFor(products);
  const quiet = path.startsWith("/auth") || path === "/account" || path === "/admin";
  useEffect(() => {
    if (!menu) return;
    function outside(e: PointerEvent) {
      if (!navbar.current?.contains(e.target as Node)) setMenu(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menu]);
  useLayoutEffect(() => {
    const el = navbar.current?.parentElement;
    if (!el) return;
    const ctx = gsap.context(() => {
      const bar = el.querySelector(".mat-progress i") as HTMLElement | null;
      const navbar = el.querySelector(".mat-navbar") as HTMLElement | null;
      const band = el.querySelector(".mat-band") as HTMLElement | null;
      // once the brand band has scrolled away, the nav picks up the wordmark and the bag
      const stick = () =>
        navbar?.classList.toggle("is-stuck", !!band && band.getBoundingClientRect().bottom <= 1);
      ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          if (bar) bar.style.transform = "scaleX(" + self.progress.toFixed(4) + ")";
          stick();
        },
        onRefresh: stick,
      });
      if (quiet) return;
      const mm = gsap.matchMedia(el);
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // header: the band prints, the wordmark gathers, the tabs drop in
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .from(".mat-strip-in > *", { y: -12, autoAlpha: 0, duration: 0.8, stagger: 0.08 }, 0)
          .from(
            ".mat-word-ch",
            {
              yPercent: 120,
              rotateX: -80,
              autoAlpha: 0,
              duration: 1.2,
              stagger: 0.035,
              transformOrigin: "50% 100%",
            },
            0.1,
          )
          .from(".mat-band-side", { autoAlpha: 0, y: 10, duration: 1, stagger: 0.1 }, 0.3)
          .fromTo(
            ".mat-navbar .mat-brocade",
            { scaleX: 0 },
            { scaleX: 1, duration: 1.4, ease: "expo.inOut", transformOrigin: "50% 50%" },
            0.1,
          )
          .from(".mat-tab", { y: -16, autoAlpha: 0, duration: 0.8, stagger: 0.05 }, 0.45);
      });
    }, el);
    return () => ctx.revert();
  }, [quiet]);
  return (
    <>
      <a className="jb-skip" href="#content">
        Skip to content
      </a>
      <div className="mat-strip" data-quiet={quiet}>
        <div className="mat-strip-in">
          <div className="mat-marquee" aria-hidden="true">
            <div className="mat-marquee-track">
              {marquee.map((line, i) => (
                <span key={i}>
                  <Rosette size={11} /> {line}
                </span>
              ))}
            </div>
          </div>
          <p className="mat-sr">{site.announcements.split("\n").join(". ")}</p>
          <button className="mat-search" onClick={() => setSearch(true)}>
            Search the collection <Search size={17} />
          </button>
        </div>
      </div>
      <div className="mat-band">
        <Damask className="mat-band-damask" />
        <div className="mat-band-in">
          <div className="mat-band-side is-left">
            <Image
              src={site.logo || "/brand-logo.png"}
              unoptimized={!!site.logo}
              alt=""
              width={54}
              height={54}
            />
            <span>
              Candle Atelier<small>Slow living, thoughtful gifting</small>
            </span>
          </div>
          <Link className="mat-wordmark" href="/" aria-label="House of JankiBallabh home">
            {site.store === "House of JankiBallabh" && <small>House of</small>}
            <span>
              {(site.store === "House of JankiBallabh" ? "JANKIBALLABH" : site.store.toUpperCase())
                .split("")
                .map((ch, i) => (
                  <span key={i} className="mat-word-ch">
                    {ch}
                  </span>
                ))}
            </span>
          </Link>
          <div className="mat-band-side is-right">
            <button
              className="mat-icon-btn mat-only-narrow"
              aria-label="Search"
              onClick={() => setSearch(true)}
            >
              <Search size={19} />
            </button>
            <Link href="/account" className="mat-icon-btn" aria-label={user ? "Your account" : "Sign in"}>
              <UserRound size={20} />
            </Link>
            <BagButton />
            <Link href="/cart" className="mat-band-total mat-only-wide">
              {formatPrice(total)}
            </Link>
          </div>
        </div>
      </div>
      <header
        ref={navbar}
        className="mat-navbar"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setMenu(false);
            navbar.current?.querySelector<HTMLButtonElement>(".mat-burger")?.focus();
          }
        }}
      >
        <Brocade className="mat-navbar-edge" />
        <div className="mat-navbar-in">
          <Link href="/" className="mat-mini-mark" onClick={() => setMenu(false)}>
            <Rosette size={19} /> JB
          </Link>
          <button
            className="mat-burger"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="main-nav"
            onClick={() => setMenu((v) => !v)}
          >
            <span className="mat-burger-lines" aria-hidden="true">
              <i />
              <i />
            </span>
            Menu
          </button>
          <nav
            id="main-nav"
            className={"mat-nav" + (menu ? " is-open" : "")}
            data-lenis-prevent=""
            aria-label="Primary"
          >
            {nav.map(([title, href]) => {
              const shop = href === "/shop" && categories.length > 0;
              return (
                <div className="mat-tab" key={href}>
                  <Link
                    href={href}
                    onClick={() => setMenu(false)}
                    aria-current={path === href ? "page" : undefined}
                  >
                    {title}
                    {shop && <ChevronDown size={13} />}
                  </Link>
                  {shop && (
                    <div className="mat-sub">
                      <Rosette size={16} className="mat-sub-rosette" />
                      {collections.map((c) => (
                        <Link key={c.id} href={"/shop?collection=" + c.id}>
                          {c.name}
                        </Link>
                      ))}
                      {categories.map((c) => (
                        <Link
                          key={c}
                          href={"/shop?category=" + encodeURIComponent(c)}
                          onClick={() => setMenu(false)}
                        >
                          {c}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mat-tab mat-only-narrow">
              <Link href="/account" onClick={() => setMenu(false)}>
                My account
              </Link>
            </div>
          </nav>
          <button
            className="jb-mini-search"
            aria-label="Search"
            onClick={() => {
              setMenu(false);
              setSearch(true);
            }}
          >
            <Search size={18} />
          </button>
          <BagButton mini />
        </div>
        <Brocade className="mat-navbar-edge" />
        <div className="mat-progress" aria-hidden="true">
          <i />
        </div>
      </header>
      {search && <SearchPanel close={() => setSearch(false)} />}
    </>
  );
}
