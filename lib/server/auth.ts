import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { check, limit, rpc, SafeError, type Actor } from "./db";
import type { Staff } from "../store";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
export const client = (key = anon) =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
const name = "jb_staff";
type Identity = { id: string; sid: string; token: string; expiry: number; totp: boolean };
async function identify(token: string): Promise<Identity> {
  const {
    data: { user },
    error,
  } = await client().auth.getUser(token);
  check(!error && user?.email_confirmed_at, "Please sign in again.", 401);
  const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  const totp = !!user.factors?.some((f) => f.status === "verified");
  check(!totp || claims.aal === "aal2", "Sign in with your authenticator.", 401);
  return { id: user.id, sid: z.uuid().parse(claims.session_id), token, expiry: claims.exp, totp };
}
export async function identity() {
  const token = (await cookies()).get(name)?.value;
  check(token, "Please sign in.", 401);
  return identify(token);
}
export function authorize(user: Actor) {
  return rpc<Staff>("session", {}, user);
}
export async function login(input: unknown) {
  const credentials = z
    .object({
      email: z.email().max(254),
      password: z.string().min(1).max(512),
      captcha: z.string().max(4000),
      code: z.string().max(6),
    })
    .parse(input);
  await limit("login-global", 100);
  await limit("login:" + credentials.email.trim().toLowerCase(), 6);
  check(!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || credentials.captcha, "Complete the security check.", 401);
  try {
    const auth = client().auth;
    const { data, error } = await auth.signInWithPassword({
      email: credentials.email,
      password: credentials.password,
      options: { captchaToken: credentials.captcha || undefined },
    });
    check(!error && data.session);
    const factor = data.user.factors?.find((f) => f.status === "verified" && f.factor_type === "totp");
    let token = data.session.access_token;
    if (factor) {
      const result = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: credentials.code });
      check(result.data?.access_token);
      token = result.data.access_token;
    }
    const user = await identify(token);
    const expires = new Date(Math.min(user.expiry * 1000, Date.now() + 3600000));
    await rpc("login", { expires }, user);
    (await cookies()).set(name, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      expires,
      path: "/",
    });
  } catch (e) {
    if (e instanceof SafeError && e.status === 503) throw e;
    await rpc("failed_login");
    check(false, "Sign-in unsuccessful. Check credentials and verification.", 401);
  }
}
export async function logout(all: boolean) {
  const jar = await cookies();
  const token = jar.get(name)?.value;
  jar.delete(name);
  if (!token) return;
  const user = await identify(token);
  await rpc("logout", { all }, user);
  const res = await fetch(url + "/auth/v1/logout?scope=" + (all ? "global" : "local"), {
    method: "POST",
    headers: { apikey: anon, Authorization: "Bearer " + token },
  });
  check(res.ok, "Admin session ended. Supabase revocation failed.");
}
export async function security(user: Identity, action: string, input: unknown) {
  const request = async (path: string, body: object, method = "POST") => {
    const res = await fetch(url + "/auth/v1/" + path, {
      method,
      headers: { apikey: anon, Authorization: "Bearer " + user.token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    check(res.ok, "Security change unsuccessful. Sign in again and check your details.");
    return res.json();
  };
  if (action === "password") {
    const { password, display } = z
      .object({ password: z.string().max(256), display: z.string().trim().min(1).max(80) })
      .parse(input);
    check(!password || password.length >= 12, "Use at least 12 characters.");
    await request("user", { ...(password ? { password } : {}), data: { full_name: display } }, "PUT");
    return;
  }
  check(!user.totp, "Authenticator already active.");
  if (action === "enroll") {
    const result = await request("factors", { factor_type: "totp", friendly_name: "Store " + Date.now() });
    return { factor: result.id, secret: result.totp.secret };
  }
  const x = z.object({ factor: z.uuid(), code: z.string().regex(/^\d{6}$/) }).parse(input);
  const path = "factors/" + x.factor;
  const challenge = await request(path + "/challenge", {});
  await request(path + "/verify", { challenge_id: challenge.id, code: x.code });
}
