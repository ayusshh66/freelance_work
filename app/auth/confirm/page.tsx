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
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Capture the one-time token before removing it from the browser URL.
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
    <div className="jb-verify">
      <section>
        <p className="eyebrow">HOUSE OF JANKIBALLABH</p>
        <h1>Verify your email.</h1>
        {loaded && !tokenHash && !message && <p>This link is missing a valid email verification token.</p>}
        {loaded && tokenHash && !message && <p>Click the button below to confirm your email address and activate your account.</p>}
        {error && <p role="alert" style={{ color: "#a13423", marginTop: 16 }}>{error}</p>}
        {message && <p role="status" style={{ color: "var(--jb-forest)", marginTop: 16 }}>{message}</p>}
        {tokenHash && !message && <button type="button" className="button button-dark" onClick={confirmEmail} disabled={busy || !supabase} style={{ marginTop: 20 }}>{busy ? "Verifying..." : "Confirm email address"}</button>}
        <p style={{ marginTop: 24 }}><Link href="/account" style={{ textDecoration: "underline" }}>Go to account</Link></p>
      </section>
    </div>
  );
}
