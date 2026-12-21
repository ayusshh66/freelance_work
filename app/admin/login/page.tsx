"use client";
import Link from "next/link";
import { useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import { LockKeyhole } from "lucide-react";
import { call, errorText } from "../client";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [captcha, setCaptcha] = useState(""),
    [key, setKey] = useState(0);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  return (
    <main className="studio login">
      <aside>
        <span>HOUSE OF JANKIBALLABH</span>
        <h1>Store studio</h1>
        <p>Inventory · Orders · Editorial</p>
      </aside>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await call("login", { ...Object.fromEntries(new FormData(e.currentTarget)), captcha });
            location.replace("/admin");
          } catch (e) {
            setBusy(false);
            setError(errorText(e));
            setKey((k) => k + 1);
            setCaptcha("");
          }
        }}
      >
        <LockKeyhole />
        <h2>Administrator sign in</h2>
        <label>
          Email
          <input type="email" required autoComplete="username" name="email" />
        </label>
        <label>
          Password
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        <label>
          Authenticator code, if enabled
          <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
        </label>
        {siteKey && (
          <Turnstile
            key={key}
            siteKey={siteKey}
            options={{ size: "flexible" }}
            onSuccess={setCaptcha}
            onExpire={() => setCaptcha("")}
            onError={() => setCaptcha("")}
          />
        )}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy || (!!siteKey && !captcha)}>
          {busy ? "Verifying…" : "Sign in"}
        </button>
        <a href="/auth/reset-password">Reset password</a>
        <Link href="/">Return to store</Link>
      </form>
    </main>
  );
}
