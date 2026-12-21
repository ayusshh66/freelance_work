"use client";
import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LogOut, Package, UserRound, Mail, MapPin, Phone } from "lucide-react";
import { useAuth } from "@/components/Providers";
import { Turnstile } from "@marsidev/react-turnstile";
import { supabase } from "@/lib/supabase";
import { Damask, Flourish } from "@/components/atelier/Ornaments";
import { formatPrice } from "@/lib/catalog";

type Profile = { full_name: string; phone: string; address: string };
type Order = { id: string; reference: string; items: { id: string; name: string; price: number; quantity: number }[]; total: number; status: string; created_at: string };
export default function AccountPage() {
  const { user, checking } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [tab, setTab] = useState<"orders" | "profile">("orders");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<Profile>({ full_name: "", phone: "", address: "" });
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [busy, setBusy] = useState(false);
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Clear the previous user's orders immediately when the session ends.
    if (!user || !supabase) { setOrders([]); return; }
    let alive = true;
    const db = supabase;
    setProfile({ full_name: user.user_metadata?.full_name || "", phone: "", address: "" });
    setLoadingOrders(true);
    (async () => {
      const [profileResult, orderResult] = await Promise.all([
        db.from("profiles").select("full_name,phone,address").eq("id", user.id).maybeSingle(),
        db.from("orders").select("id,reference,items,total,status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      ]);
      if (!alive) return;
      if (profileResult.data) setProfile({ full_name: profileResult.data.full_name || "", phone: profileResult.data.phone || "", address: profileResult.data.address || "" });
      if (orderResult.data) setOrders(orderResult.data as Order[]);
      setLoadingOrders(false);
      if (orderResult.error || profileResult.error) setError("Could not load some account data. Make sure you ran supabase/schema.sql.");
    })();
    return () => { alive = false; };
  }, [user]);

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;
    if (turnstileSiteKey && !captchaToken) { setError("Please complete the security check."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/auth/confirm`, captchaToken: captchaToken || undefined } });
        if (error) throw error;
        setMessage(data.session ? "Account created and signed in." : "Account request received. Please check your email for a verification link. The link may take a few minutes to arrive.");
        setMode("signin"); setPassword("");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: captchaToken || undefined } });
        if (error) throw error;
        setMessage("Welcome back!");
      }
    } catch (err) { setError(err instanceof Error && /failed to fetch|fetch failed|networkerror/i.test(err.message)
      ? "Could not reach Supabase Auth. In Chrome DevTools → Network, inspect the failed auth/v1/token request. Verify your Supabase URL and publishable key, and check Supabase Auth logs."
      : err instanceof Error ? err.message : "Something went wrong."); }
    finally { setBusy(false); setCaptchaToken(""); setCaptchaKey((v) => v + 1); }
  }
  async function resendConfirmation() {
    if (!supabase || !email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    if (turnstileSiteKey && !captchaToken) { setError("Please complete the security check before requesting another email."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/confirm`, captchaToken: captchaToken || undefined },
      });
      if (resendError) throw resendError;
      setMessage("Verification email requested. Please check your inbox and spam folder.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request verification email.");
    } finally {
      setBusy(false); setCaptchaToken(""); setCaptchaKey((v) => v + 1);
    }
  }
  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!supabase || !user) return;
    setBusy(true); setError(""); setMessage("");
    const { error } = await supabase.from("profiles").upsert({ id: user.id, full_name: profile.full_name.trim(), phone: profile.phone.trim(), address: profile.address.trim(), updated_at: new Date().toISOString() }, { onConflict: "id" });
    setBusy(false);
    if (error) setError(error.message); else setMessage("Your profile has been saved.");
  }
  async function signOut() { if (supabase) { await supabase.auth.signOut(); setMessage(""); setError(""); } }

  if (!supabase) return <div className="account-page"><div className="page-banner short-banner"><Damask/><h1>Your <em>account.</em></h1></div><div className="empty-state"><h2>Connect Supabase to enable accounts.</h2><p>Follow README.md: create a Supabase project, paste the public project URL and publishable/anon key into .env.local, then run the SQL setup.</p><Link href="/shop" className="button button-dark">Shop without signing in <ArrowRight size={17}/></Link></div></div>;
  if (checking) return <div className="page-loading">Checking your account...</div>;
  if (!user) return <div className="auth-page"><div className="auth-intro"><Damask/><Flourish/><p className="eyebrow">HOUSE OF JANKIBALLABH</p><h1>Welcome<br/><em>to the glow.</em></h1><p>Save your details, see your order requests and make every visit a little more personal.</p></div><div className="auth-card"><div className="auth-tabs"><button onClick={() => { setMode("signin"); setError(""); }} className={mode === "signin" ? "active" : ""}>Sign in</button><button onClick={() => { setMode("signup"); setError(""); }} className={mode === "signup" ? "active" : ""}>Create account</button></div><h2>{mode === "signin" ? "Good to see you again." : "Join the JB family."}</h2><form onSubmit={handleAuth} className="form-stack">{mode === "signup" && <label>Full name<input value={name} required onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name"/></label>}<label>Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"/></label><label>Password<input required minLength={mode === "signup" ? 10 : 1} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "signup" ? "At least 10 characters" : "Your password"} autoComplete={mode === "signin" ? "current-password" : "new-password"}/></label>{turnstileSiteKey && <Turnstile options={{size:"flexible"}} key={captchaKey} siteKey={turnstileSiteKey} onSuccess={setCaptchaToken} onExpire={() => setCaptchaToken("")} onError={() => setCaptchaToken("")} />}<button className="button button-dark" disabled={busy || Boolean(turnstileSiteKey && !captchaToken)} type="submit">{busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"} <ArrowRight size={17}/></button></form>{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}<button type="button" className="jb-auth-resend" onClick={resendConfirmation} disabled={busy}>Didn’t receive a verification email? Resend</button><p style={{ marginTop: 14 }}><Link href="/auth/reset-password" style={{ textDecoration: "underline" }}>Forgot your password?</Link></p><p className="auth-footnote">For account security, email verification is required. Please check your inbox and spam folder.</p></div></div>;

  return <div className="account-page"><section className="page-banner short-banner"><Damask/><p className="eyebrow muted">A LITTLE SPACE FOR YOU</p><h1>Hello, <em>{profile.full_name?.split(" ")[0] || user.email?.split("@")[0]}.</em></h1><p>Manage your information and order requests.</p></section><div className="account-layout"><aside className="account-sidebar"><button className={tab === "orders" ? "selected" : ""} onClick={() => { setTab("orders"); setError(""); setMessage(""); }}><Package size={18}/> Orders</button><button className={tab === "profile" ? "selected" : ""} onClick={() => { setTab("profile"); setError(""); setMessage(""); }}><UserRound size={18}/> Profile</button><button onClick={signOut}><LogOut size={18}/> Sign out</button></aside><div className="account-content">{tab === "orders" ? <><div className="account-heading"><p className="eyebrow muted">YOUR HISTORY</p><h2>Order requests</h2></div>{loadingOrders ? <p>Loading requests...</p> : orders.length ? <div className="order-list">{orders.map((order) => <div className="order-card" key={order.id}><div className="order-card-head"><strong>{order.reference}</strong><span className="order-status">{order.status.replaceAll("_", " ")}</span></div><p className="eyebrow muted">{new Date(order.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>{order.items.map((item, index) => <p className="order-line" key={`${item.id}-${index}`}><span>{item.name} × {item.quantity}</span><span>{formatPrice(item.price * item.quantity)}</span></p>)}<div className="order-total"><strong>Total before shipping</strong><strong>{formatPrice(order.total)}</strong></div></div>)}</div> : <div className="order-empty"><Package size={35} strokeWidth={1.3}/><h3>No order requests yet.</h3><p>Once you send a WhatsApp order enquiry while signed in, a pending request will appear here.</p><Link href="/shop" className="button button-dark">Discover candles <ArrowRight size={17}/></Link></div>}<p className="account-note">WhatsApp enquiries are not confirmed purchases. The seller confirms product availability, payment and order status manually.</p></> : <><div className="account-heading"><p className="eyebrow muted">YOUR DETAILS</p><h2>Profile information</h2></div><form className="form-stack profile-form" onSubmit={saveProfile}><label><UserRound size={16}/> Full name<input required value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} placeholder="Full name"/></label><label><Mail size={16}/> Email address<input disabled value={user.email || ""} aria-label="Email address"/><small>Your verified login email is managed by Supabase Auth.</small></label><label><Phone size={16}/> Phone number<input type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+91..." autoComplete="tel"/></label><label><MapPin size={16}/> Delivery address<textarea rows={4} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} placeholder="House, street, city, state, pincode" autoComplete="street-address"/></label><button type="submit" disabled={busy} className="button button-dark">{busy ? "Saving..." : "Save profile"} <ArrowRight size={17}/></button></form></>}{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}</div></div></div>;
}
