import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import type { Staff } from "../store";
export class SafeError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export function check(test: unknown, message = "Check the entered values.", status = 400): asserts test {
  if (!test) throw new SafeError(message, status);
}

export function allow(me: Staff, owner = false) {
  check(me.role === "super" || (!owner && me.role === "manager"), "Access denied.", 403);
}

export type Actor = { id: string; sid: string };
export async function rpc<T = unknown>(operation: string, payload: unknown = {}, user?: Actor): Promise<T> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  check(key, "Configure the server Supabase key.", 503);
  const api = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await api.rpc("jb_" + operation, {
    input: { actor: user?.id, sid: user?.sid, payload },
  });
  if (error) {
    if (error.code === "P0001")
      throw new SafeError(error.message, error.message === "Access denied." ? 403 : 400);
    if (error.code === "23505") throw new SafeError("That identifier is already in use.", 409);
    console.error("Store RPC failed", operation, error.code);
    throw new SafeError(
      error.code === "PGRST202" ? "Apply the Store API migration in Supabase." : "Store API request failed.",
      503,
    );
  }
  return data;
}
export async function limit(key: string, max: number) {
  const hash = createHash("sha256").update(key).digest("hex");
  check(await rpc("limit", { hash, max }), "Please wait before trying again.", 429);
}
