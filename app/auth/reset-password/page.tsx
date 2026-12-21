"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Turnstile } from "@marsidev/react-turnstile";

export default function ResetPasswordPage() {
  const [tokenHash, setTokenHash] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [factor,setFactor]=useState('');
  const [code,setCode]=useState('');
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("type") === "recovery") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Capture the one-time token before removing it from the browser URL.
      setTokenHash(params.get("token_hash") || "");
    }
    setLoaded(true);
    window.history.replaceState(null, "", "/auth/reset-password");
  }, []);

  async function sendResetLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (turnstileSiteKey && !captchaToken) { setError("Please complete the security check."); return; }
    setBusy(true); setError(""); setMessage("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/reset-password`,
      captchaToken: captchaToken || undefined,
    });
    setBusy(false); setCaptchaToken(""); setCaptchaKey((v) => v + 1);
    if (resetError) setError('Unable to request a reset right now. Please retry later.');
    else setMessage("If this email has an account, a password reset message will arrive shortly. Check your inbox and spam folder.");
  }

  async function verifyResetLink() {
    if (!supabase || !tokenHash) return;
    setBusy(true); setError("");
    const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
    setBusy(false);
    if (verifyError) setError(verifyError.message + ". Please request a new reset email.");
    else {
 const factors=await supabase.auth.mfa.listFactors()
 if(factors.error){setError('Please retry verification with a new link.');return}
 setFactor(factors.data.totp[0]?.id||'')
 setVerified(true); setTokenHash(""); }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (password.length < 10) { setError("Use at least 10 characters."); return; }
    if (password !== repeatPassword) { setError("The passwords do not match."); return; }
    setBusy(true); setError("");
    if(factor){
      const result=await supabase.auth.mfa.challengeAndVerify({factorId:factor,code})
      if(result.error){setBusy(false);setError("Check your authenticator code.");return}
      setFactor("")
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (!updateError) await supabase.auth.signOut({ scope: "global" });
    setBusy(false);
    if (updateError) setError(updateError.message);
    else { setDone(true); setVerified(false); setMessage("Password updated. Please sign in with your new password."); setPassword(""); setRepeatPassword(""); }
  }

  return (
    <div className="jb-verify">
      <section>
        <p className="eyebrow">HOUSE OF JANKIBALLABH</p>
        <h1>Reset password.</h1>
        {loaded && !!tokenHash && !verified && !done && (
          <><p>Click below to securely verify your password reset link.</p><button type="button" className="button button-dark" disabled={busy || !supabase} onClick={verifyResetLink} style={{ marginTop: 20 }}>{busy ? "Verifying..." : "Continue to reset password"}</button></>
        )}
        {loaded && !tokenHash && !verified && !done && (
          <form onSubmit={sendResetLink} className="form-stack">
            <p>Enter the email address used for your account.</p>
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            {turnstileSiteKey && <Turnstile options={{size:"flexible"}} key={captchaKey} siteKey={turnstileSiteKey} onSuccess={setCaptchaToken} onExpire={() => setCaptchaToken("")} onError={() => setCaptchaToken("")} />}
            <button className="button button-dark" type="submit" disabled={busy || !supabase || Boolean(turnstileSiteKey && !captchaToken)}>{busy ? "Sending..." : "Send reset link"}</button>
          </form>
        )}
        {verified && !done && (
          <form onSubmit={changePassword} className="form-stack">
            {factor&&<label>Authenticator code<input autoComplete='one-time-code' value={code} required onChange={e=>setCode(e.target.value)} inputMode='numeric' maxLength={6}/></label>}
            <label>New password<input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" minLength={10} required value={repeatPassword} onChange={(e) => setRepeatPassword(e.target.value)} /></label>
            <button type="submit" className="button button-dark" disabled={busy}>{busy ? "Updating..." : "Update password"}</button>
          </form>
        )}
        {error && <p role="alert" style={{ color: "#a13423", marginTop: 16 }}>{error}</p>}
        {message && <p role="status" style={{ color: "var(--jb-forest)", marginTop: 16 }}>{message}</p>}
        <p style={{ marginTop: 24 }}><Link href="/account" style={{ textDecoration: "underline" }}>Back to sign in</Link></p>
      </section>
    </div>
  );
}
