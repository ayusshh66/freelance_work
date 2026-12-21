"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

let scroll: Lenis | undefined;
let modalCount = 0;

// Dialog content scrolls natively, including the short Darwaza camera track.
// The document keeps its real position for Next navigation and history restores.
export function useModal(open = true) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    modalCount++;
    scroll?.stop();
    const dismiss = () => dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    window.addEventListener("popstate", dismiss);
    return () => {
      window.removeEventListener("popstate", dismiss);
      dialog.close();
      modalCount--;
      if (modalCount === 0) {
        scroll?.start();
        ScrollTrigger.refresh(true);
      }
    };
  }, [open]);
  return ref;
}

export default function SmoothScroll() {
  const path = usePathname();
  const native = path.startsWith("/admin") || path.startsWith("/auth") || path === "/account";
  useEffect(() => {
    if (native) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({
        autoRaf: false,
        lerp: 0.095,
        smoothWheel: true,
        stopInertiaOnNavigate: true,
      });
      scroll = lenis;
      if (modalCount) lenis.stop();
      const tick = (seconds: number) => lenis.raf(seconds * 1000);
      gsap.ticker.add(tick);
      lenis.on("scroll", ScrollTrigger.update);
      return () => {
        gsap.ticker.remove(tick);
        lenis.destroy();
        scroll = undefined;
      };
    });
    return () => media.revert();
  }, [native]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (!active) return;
      scroll?.resize();
      ScrollTrigger.refresh(true);
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(document.body);
    document.fonts.ready.then(refresh);
    refresh();
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [path]);
  return null;
}
