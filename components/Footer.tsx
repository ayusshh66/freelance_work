import Link from "next/link";
export function Footer() {
  return <footer className="footer">
    <div className="footer-top"><div><p className="eyebrow">HOUSE OF JANKIBALLABH</p><h2>Made for the<br/><em>moments that glow.</em></h2></div><div className="footer-links"><Link href="/shop">Shop candles ↗</Link><Link href="/account">Your account ↗</Link><Link href="/cart">Your bag ↗</Link></div></div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} House of JankiBallabh</span><span>Slow living, thoughtful gifting.</span><span>Handcrafted with care.</span></div>
  </footer>;
}
