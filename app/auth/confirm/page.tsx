"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function ConfirmEmailPage() {
  const [tokenHash, setTokenHash] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("type") === "email") {
      setTokenHash(params.get("token_hash") || "");
    }
    setLoaded(true);
    // Keep the one-time token out of the visible URL and copied links.
    window.history.replaceState(null, "", "/auth/confirm");
  }, []);

  async function confirmEmail() {
    if (!supabase || !tokenHash) return;
    setBusy(true);
    setError("");
    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    });
    setBusy(false);
    if (verifyError) {
      setError(verifyError.message + ". If the link expired, return to the Account page and request a new email.");
    } else {
      setTokenHash("");
      setMessage("Email verified successfully! You can now access your account.");
    }
  }

  return (
    <main style={{ background: "#F7F3E8", minHeight: "75vh", display: "grid", placeItems: "center", padding: "48px 20px", color: "#344E41" }}>
      <section style={{ width: "min(100%, 540px)", background: "#fffdf7", padding: "clamp(24px, 5vw, 56px)", border: "1px solid #dcded3" }}>
        <p className="eyebrow">HOUSE OF JANKIBALLABH</p>
        <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(2.1rem, 5vw, 3.4rem)", lineHeight: 1.1, margin: "16px 0 24px" }}>Verify your email.</h1>
        {loaded && !tokenHash && !message && <p>This link is missing a valid email verification token.</p>}
        {loaded && tokenHash && !message && <p>Click the button below to confirm your email address and activate your account.</p>}
        {error && <p role="alert" style={{ color: "#a13423", marginTop: 16 }}>{error}</p>}
        {message && <p role="status" style={{ color: "#286243", marginTop: 16 }}>{message}</p>}
        {tokenHash && !message && <button type="button" className="button button-dark" onClick={confirmEmail} disabled={busy || !supabase} style={{ marginTop: 20 }}>{busy ? "Verifying..." : "Confirm email address"}</button>}
        <p style={{ marginTop: 24 }}><Link href="/account" style={{ textDecoration: "underline" }}>Go to account</Link></p>
      </section>
    </main>
  );
}
