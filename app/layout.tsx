import SmoothScroll from "@/components/SmoothScroll";
import "lenis/dist/lenis.css";
import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";

export const metadata: Metadata = { title: "House of JankiBallabh | Thoughtfully crafted candles", description: "A considered collection of candles for everyday rituals and thoughtful gifting." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <SmoothScroll />
    <Providers><Header /><main>{children}</main><Footer /></Providers></body></html>;
}
