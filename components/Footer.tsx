"use client";
import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { gsap } from "gsap";
import { Brocade, Damask, Mandala, Emblem, Flourish } from "./atelier/Ornaments";

import { Consent } from "./Consent";
import { useSite } from "./Site";
const seed = 7;
const columns = [
  {
    title: "Candles",
    links: [
      ["Shop all", "/shop"],
      ["House favourites", "/#favourites"],
      ["The Candle Edit", "/#collections"],
    ],
  },
  {
    title: "The house",
    links: [
      ["Our story", "/#story"],
      ["The Art of the Glow", "/#glow"],
    ],
  },
  {
    title: "Your visit",
    links: [
      ["Your bag", "/cart"],
      ["Account & orders", "/account"],
    ],
  },
];
export function Footer() {
  const { site } = useSite();
  const ref = useRef<HTMLElement>(null);
  const path = usePathname();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || path !== "/") return;
    const media = gsap.matchMedia(el);
    media.add("(prefers-reduced-motion: no-preference)", () => {
      // footer: the medallion turns with the last of the scroll
      gsap.to(".mat-footer-mandala", {
        rotate: 90,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top bottom", end: "bottom bottom", scrub: true },
      });
      gsap.from(".mat-footer-brand > *", {
        y: 24,
        autoAlpha: 0,
        duration: 1,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%", toggleActions: "play none none none" },
      });
    });
    return () => media.revert();
  }, [path]);
  return (
    <footer ref={ref} className="mat-footer">
      <Brocade className="mat-footer-edge" />
      <Damask className="mat-footer-damask" />
      <Mandala seed={seed + 40} className="mat-footer-mandala" fill={false} strokeWidth={0.5} />
      <div className="mat-footer-brand">
        <Emblem size={56} />
        <p className="mat-footer-name">{site.store}</p>
        <p className="mat-footer-tag">{site.footer}</p>
        <Flourish className="mat-footer-flourish" seed={13} />
      </div>
      <div className="mat-footer-in">
        <div className="mat-footer-cols">
          {(site.contact || site.shipping || site.policies || site.social || site.whatsapp) && (
            <div>
              <p>{site.contact}</p>
              {site.social && <a href={site.social}>Social</a>}
              {site.whatsapp && <a href={"https://wa.me/" + site.whatsapp}>WhatsApp</a>}
              {site.shipping && (
                <details>
                  <summary>Shipping</summary>
                  {site.shipping}
                </details>
              )}
              {site.policies && (
                <details>
                  <summary>Policies</summary>
                  {site.policies}
                </details>
              )}
            </div>
          )}
          {columns.map(({ title, links }) => (
            <div key={title}>
              <p>{title}</p>
              {links.map(([text, href]) => (
                <Link href={href} key={href}>
                  {text}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mat-footer-bottom">
        <span>
          © {new Date().getFullYear()} {site.store}
        </span>
        <Consent />
        <span>{site.copyright}</span>
      </div>
    </footer>
  );
}
