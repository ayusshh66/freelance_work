"use client";
// Adapted from Kedhareswer’s 21st.dev atelier template (supplied in references/).
import * as React from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { archPath } from "./Ornaments";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function useAtelierMotion() {
  const root = React.useRef<HTMLDivElement>(null);
  const reveal = React.useRef<gsap.core.Timeline | null>(null);
  const hold = React.useCallback(() => {
    reveal.current?.pause(0);
  }, []);
  const release = React.useCallback(() => {
    const tl = reveal.current;
    if (tl?.paused()) tl.play(0.8);
  }, []);
  // the hero window: a cusped arch regenerated every frame
  const panelRef = React.useRef(null as HTMLDivElement | null);
  const winImg = React.useRef(null as HTMLDivElement | null);
  const winSvg = React.useRef(null as SVGSVGElement | null);
  const winOuter = React.useRef(null as SVGPathElement | null);
  const winInner = React.useRef(null as SVGPathElement | null);
  const win = React.useRef({ W: 0, H: 0, grow: 1, open: 0 });

  const paint = React.useCallback(() => {
    const ws = win.current;
    const panel = panelRef.current;
    const img = winImg.current;
    if (!panel || !img || !ws.W) return;
    const { W, H, grow, open } = ws;
    const ah0 = Math.min(H * 0.625, (W * 0.74) / 0.82, H * 0.92 - 190);
    const aw0 = ah0 * 0.82;
    const ax0 = (W - aw0) / 2;
    const ay0 = Math.max(28, H * 0.08);
    const g = Math.min(1, Math.max(0, grow));
    const x = lerp(ax0, 0, open);
    const y = lerp(ay0 + ah0 * (1 - g), 0, open);
    const w = lerp(aw0, W, open);
    const hh = lerp(ah0 * g, H, open);
    const k = 1 - open;
    img.style.clipPath = 'path("' + archPath(x, y, w, hh, k, 4) + '")';
    panel.style.setProperty("--ax", ax0 + "px");
    panel.style.setProperty("--ay", ay0 + "px");
    panel.style.setProperty("--aw", aw0 + "px");
    panel.style.setProperty("--ah", ah0 + "px");
    panel.style.setProperty("--open", open.toFixed(3));
    winSvg.current?.setAttribute("viewBox", "0 0 " + W + " " + H);
    winOuter.current?.setAttribute("d", archPath(x - 12, y - 16, w + 24, hh + 16 + 12 * g, k, 4));
    winInner.current?.setAttribute("d", archPath(x + 8, y + 10, Math.max(0, w - 16), Math.max(0, hh - 18), k, 4));
  }, []);

  React.useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const measure = () => {
      win.current.W = panel.clientWidth;
      win.current.H = panel.clientHeight;
      paint();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [paint]);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const media = gsap.matchMedia(el);
    media.add(
      { all: "all", motion: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 901px)" },
      (c) => {
        const { motion, wide } = c.conditions as { motion: boolean; wide: boolean };
        const proxy = win.current;
        if (!motion) {
          proxy.grow = 1;
          proxy.open = 0;
          paint();
          return;
        }
        // hero: panels open like doors, the frame and filigree draw, the window rises
        proxy.grow = 0;
        proxy.open = 0;
        paint();
        reveal.current = gsap
          .timeline({ defaults: { ease: "expo.out" }, delay: 0.15 })
          .fromTo(
            ".mat-panel-l",
            { clipPath: wide ? "inset(0 100% 0 0)" : "inset(0 0 100% 0)" },
            { clipPath: "inset(0 0% 0 0)", duration: 1.5, ease: "expo.inOut" },
            0,
          )
          .fromTo(
            ".mat-panel-r",
            { clipPath: wide ? "inset(0 0 0 100%)" : "inset(100% 0 0 0)" },
            { clipPath: "inset(0 0 0 0%)", duration: 1.5, ease: "expo.inOut" },
            0.08,
          )
          .fromTo(
            ".mat-hero-frame i",
            { scaleX: 0, scaleY: 0 },
            { scaleX: 1, scaleY: 1, duration: 1.6, ease: "expo.inOut", stagger: 0.06 },
            0.5,
          )
          .fromTo(
            ".mat-hero .mat-filigree .mat-dr",
            { "--draw": 1 },
            { "--draw": 0, duration: 2.4, ease: "power2.inOut", stagger: 0.02 },
            0.6,
          )
          .from(".mat-hero .mat-filigree .mat-fl", { autoAlpha: 0, duration: 1, stagger: 0.015 }, 1.4)
          .fromTo(
            ".mat-split-mandala .mat-ring path",
            { "--draw": 1 },
            { "--draw": 0, duration: 2.4, ease: "power2.inOut", stagger: 0.003 },
            0.7,
          )
          .from(".mat-split-mandala", { rotate: -90, duration: 2.8 }, 0.5)
          .from(".mat-hero-title .mat-word", { yPercent: 115, rotate: 3, duration: 1.4, stagger: 0.14 }, 1.0)
          .fromTo(
            ".mat-hero-flourish .mat-dr",
            { "--draw": 1 },
            { "--draw": 0, duration: 1.6, ease: "power2.inOut" },
            1.4,
          )
          .from(
            ".mat-hero-flourish .mat-fl",
            { autoAlpha: 0, scale: 0, transformOrigin: "50% 50%", duration: 0.8, stagger: 0.04 },
            1.7,
          )
          .from(".mat-panel-l .mat-rise", { y: 22, autoAlpha: 0, duration: 1, stagger: 0.08 }, 1.3)
          .to(proxy, { grow: 1, duration: 1.8, ease: "expo.inOut", onUpdate: paint }, 0.7)
          .fromTo(
            ".mat-win-line",
            { "--draw": 1 },
            { "--draw": 0, duration: 2, ease: "power2.inOut", stagger: 0.15 },
            1.1,
          )
          .fromTo(".mat-win-img img", { scale: 1.25 }, { scale: 1, duration: 2.6, ease: "power3.out" }, 0.7)
          .from(".mat-hero-seal", { scale: 0, rotate: -180, duration: 1.4, ease: "back.out(1.6)" }, 1.8)
          .from(".mat-panel-r .mat-rise", { y: 22, autoAlpha: 0, duration: 1, stagger: 0.08 }, 1.6)
          .timeScale(1.35);

        // hero scroll: the arch swings open into the whole panel; the mandala turns
        gsap.to(proxy, {
          open: 1,
          ease: "none",
          onUpdate: paint,
          scrollTrigger: {
            trigger: ".mat-panel-r",
            start: wide ? "top 14%" : "center center",
            end: "bottom 15%",
            scrub: 0.6,
          },
        });
        gsap
          .timeline({ scrollTrigger: { trigger: ".mat-hero", start: "top top", end: "bottom top", scrub: 0.6 } })
          .to(".mat-split-mandala", { rotate: 70, ease: "none" }, 0)
          .to(".mat-hero-copy", { yPercent: 22, autoAlpha: 0.2, ease: "none" }, 0)
          .to(".mat-hero .mat-filigree", { scale: 1.12, ease: "none" }, 0);
        gsap.to(".mat-seal-turn", { rotate: 360, svgOrigin: "0 0", duration: 26, ease: "none", repeat: -1 });

        // twin heading: the medallion turns in, the words slide off it
        gsap
          .timeline({
            scrollTrigger: { trigger: ".mat-twin", start: "top 82%", toggleActions: "play none none none" },
            defaults: { ease: "expo.out" },
          })
          .from(".mat-twin .mat-emblem", { scale: 0, rotate: -180, duration: 1.4 }, 0)
          .from(".mat-twin-l", { x: 60, autoAlpha: 0, duration: 1.3 }, 0.2)
          .from(".mat-twin-r", { x: -60, autoAlpha: 0, duration: 1.3 }, 0.2)
          .fromTo(".mat-twin .mat-dr", { "--draw": 1 }, { "--draw": 0, duration: 1.6, ease: "power2.inOut" }, 0.3)
          .from(".mat-twin .mat-fl", { autoAlpha: 0, duration: 0.8 }, 0.9)
          .from(".mat-sellers > .mat-lede", { y: 18, autoAlpha: 0, duration: 1 }, 0.5);
      },
    );
    return () => {
      media.revert();
      reveal.current = null;
    };
  }, [paint]);
  return { root, panelRef, winImg, winSvg, winOuter, winInner, hold, release };
}

// Keep all content and links server-rendered. Generate the more intricate
// below-fold SVGs just before the edit reaches the viewport, then bind GSAP.
export function useEditorialMotion() {
  const editorial = React.useRef<HTMLDivElement>(null);
  const [decorate, setDecorate] = React.useState(false);
  React.useEffect(() => {
    const el = editorial.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          setDecorate(true);
        }
      },
      { rootMargin: "900px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  React.useLayoutEffect(() => {
    const el = editorial.current;
    if (!el || !decorate) return;
    const media = gsap.matchMedia(el);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      // section heads: flourish draws from the lotus outward
      gsap.utils.toArray(".mat-head").forEach((head) => {
        const node = head as HTMLElement;
        gsap
          .timeline({ scrollTrigger: { trigger: node, start: "top 82%", toggleActions: "play none none none" } })
          .from(
            node.querySelectorAll(".mat-rise"),
            { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08, ease: "power3.out" },
            0,
          )
          .fromTo(
            node.querySelectorAll(".mat-dr"),
            { "--draw": 1 },
            { "--draw": 0, duration: 1.6, ease: "power2.inOut" },
            0.2,
          )
          .from(node.querySelectorAll(".mat-fl"), { autoAlpha: 0, duration: 0.7, stagger: 0.03 }, 0.6);
      });

      // bento: tiles unfold, the framed label draws, the list deals in
      gsap
        .timeline({
          scrollTrigger: { trigger: ".mat-bento", start: "top 78%", toggleActions: "play none none none" },
          defaults: { ease: "expo.out" },
        })
        .from(
          ".mat-bento > *",
          { clipPath: "inset(10% 10% 10% 10%)", autoAlpha: 0, duration: 1.3, stagger: 0.1 },
          0,
        )
        .fromTo(
          ".mat-frame-box i",
          { scaleX: 0, scaleY: 0 },
          { scaleX: 1, scaleY: 1, duration: 1.2, ease: "expo.inOut", stagger: 0.05 },
          0.5,
        )

        .fromTo(
          ".mat-bento .mat-filigree .mat-dr",
          { "--draw": 1 },
          { "--draw": 0, duration: 2, ease: "power2.inOut" },
          0.4,
        );
      if (el.querySelector(".mat-design-row")) {
        gsap.from(".mat-design-row", {
          x: 26,
          opacity: 0.3,
          duration: 0.8,
          stagger: 0.06,
          scrollTrigger: { trigger: ".mat-designs", start: "top 84%" },
        });
      }
      gsap.fromTo(
        ".mat-tile-img",
        { yPercent: -5 },
        {
          yPercent: 5,
          ease: "none",
          scrollTrigger: { trigger: ".mat-bento", start: "top bottom", end: "bottom top", scrub: true },
        },
      );

      // collection plates: they lift out of the page; each medallion turns with scroll
      gsap.from(".mat-plate", {
        y: 70,
        rotateX: -14,
        transformPerspective: 900,
        transformOrigin: "50% 100%",
        autoAlpha: 0,
        duration: 1.3,
        stagger: 0.1,
        ease: "expo.out",
        scrollTrigger: { trigger: ".mat-plates", start: "top 85%", toggleActions: "play none none none" },
      });
      gsap.to(".mat-plate-mandala", {
        rotate: 120,
        ease: "none",
        scrollTrigger: { trigger: ".mat-plates", start: "top bottom", end: "bottom top", scrub: true },
      });

      // heritage: the paisleys draw themselves, then sway with scroll
      gsap
        .timeline({
          scrollTrigger: { trigger: ".mat-heritage", start: "top 70%", toggleActions: "play none none none" },
        })
        .fromTo(
          ".mat-heritage .mat-paisley .mat-dr",
          { "--draw": 1 },
          { "--draw": 0, duration: 3, ease: "power2.inOut", stagger: 0.08 },
          0,
        )
        .from(".mat-heritage .mat-paisley .mat-fills", { autoAlpha: 0, duration: 1.6, ease: "power2.out" }, 1.2)
        .fromTo(
          ".mat-heritage .mat-filigree .mat-dr",
          { "--draw": 1 },
          { "--draw": 0, duration: 2.2, ease: "power2.inOut" },
          0.2,
        )
        .from(".mat-heritage .mat-filigree .mat-fl", { autoAlpha: 0, duration: 1 }, 1.2)
        .from(
          ".mat-heritage-in .mat-rise",
          { y: 26, autoAlpha: 0, duration: 1, stagger: 0.08, ease: "power3.out" },
          0.3,
        )
        .fromTo(
          ".mat-heritage-in .mat-dr",
          { "--draw": 1 },
          { "--draw": 0, duration: 1.6, ease: "power2.inOut" },
          0.6,
        )
        .from(".mat-heritage-in .mat-emblem", { scale: 0, rotate: -120, duration: 1.4, ease: "back.out(1.6)" }, 1);
      gsap
        .timeline({
          scrollTrigger: { trigger: ".mat-heritage", start: "top bottom", end: "bottom top", scrub: true },
        })
        .fromTo(".mat-paisley-l", { yPercent: 8, rotate: -16 }, { yPercent: -8, rotate: -6, ease: "none" }, 0)
        .fromTo(".mat-paisley-r", { yPercent: 8, rotate: 16 }, { yPercent: -8, rotate: 6, ease: "none" }, 0);

      // the candlelight study
      gsap
        .timeline({
          scrollTrigger: { trigger: ".mat-studysec", start: "top 72%", toggleActions: "play none none none" },
        })
        .from(
          ".mat-studysec .mat-rise",
          { y: 26, autoAlpha: 0, duration: 1, stagger: 0.07, ease: "power3.out" },
          0,
        )
        .fromTo(
          ".mat-study-flourish .mat-dr",
          { "--draw": 1 },
          { "--draw": 0, duration: 1.4, ease: "power2.inOut" },
          0.3,
        )
        .from(".mat-thaali-rim", { rotate: -90, scale: 0.7, duration: 1.8, ease: "expo.out" }, 0.1)
        .fromTo(
          ".mat-glow-mandala .mat-ring path",
          { "--draw": 1 },
          { "--draw": 0, duration: 2.4, ease: "power2.inOut", stagger: 0.004 },
          0.4,
        );
    });
    return () => media.revert();
  }, [decorate]);
  return { editorial, decorate };
}

export function useProductReveal(ids: string) {
  const grid = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!grid.current) return;
    const media = gsap.matchMedia(grid.current);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      // arched products: frames draw, photos settle into them
      gsap.utils.toArray(".mat-product").forEach((card, i) => {
        const node = card as HTMLElement;
        gsap
          .timeline({
            scrollTrigger: { trigger: node, start: "top 96%", toggleActions: "play none none none" },
            delay: (i % 4) * 0.1,
          })
          .from(node, { y: 32, opacity: 0.3, duration: 0.9, ease: "expo.out" }, 0)
          .fromTo(
            node.querySelectorAll(".mat-arch-line"),
            { "--draw": 1 },
            { "--draw": 0, duration: 1.8, ease: "power2.inOut", stagger: 0.12 },
            0.1,
          );
      });
    });
    return () => media.revert();
  }, [ids]);
  return grid;
}
