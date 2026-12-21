import SmoothScroll from "@/components/SmoothScroll";
import "lenis/dist/lenis.css";
import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import "./globals.css";
import { BagProvider } from "@/components/Bag";
import "./atelier.css";
import "./storefront.css";
export const metadata: Metadata = {
  title: "House of JankiBallabh | Thoughtfully crafted candles",
  description: "A considered collection of candles for everyday rituals and thoughtful gifting.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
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
      </body>
    </html>
  );
}
