import Link from "next/link";
export default function NotFound() { return <div className="empty-state"><h1>Page not found.</h1><p>This little corner doesn&apos;t exist.</p><Link href="/" className="button button-dark">Return home</Link></div>; }
