import "lenis/dist/lenis.css";
import "./globals.css";
import "./atelier.css";
import "./storefront.css";
import { Shell } from "@/components/Site";
import { liveSite } from "@/lib/server/site";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const { site } = await liveSite();
  return { title: site.seoTitle, description: site.seoDescription };
}
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell value={await liveSite()}>{children}</Shell>
      </body>
    </html>
  );
}
