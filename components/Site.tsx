"use client";
import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { siteDefaults, type Site, type Collection } from "@/lib/store";
import { Providers } from "./Providers";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BagProvider } from "./Bag";
import SmoothScroll from "./SmoothScroll";
type Published = { managed?: boolean; site: Site; collections: Collection[] };
const Store = createContext<Published>({ site: siteDefaults, collections: [] });
export const useSite = () => useContext(Store);
export function Shell({
  children,
  value,
  preview = false,
}: {
  children: ReactNode;
  value: Published;
  preview?: boolean;
}) {
  const path = usePathname();
  if (path.startsWith("/admin") && !preview) return children;
  return (
    <Store.Provider value={value}>
      <SmoothScroll />
      <Providers>
        <div className="mat-root">
          <BagProvider>
            <div className="mat-page">
              <Header />
              <main id="content" tabIndex={-1}>
                {children}
              </main>
              <Footer />
            </div>
          </BagProvider>
        </div>
      </Providers>
    </Store.Provider>
  );
}
