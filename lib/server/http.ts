import "server-only";
import { SafeError, check } from "./db";
import { ZodError } from "zod";
function trustedOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || req.headers.get("sec-fetch-site") === "cross-site") return false;
  if (!URL.canParse(origin)) return false;
  const u = new URL(origin);
  if (u.host !== req.headers.get("host") || origin !== u.origin) return false;
  return (
    [
      "https://houseofjankiballabh.com",
      "https://www.houseofjankiballabh.com",
      process.env.JB_SITE_URL?.replace(/\/$/, ""),
    ].includes(origin) ||
    (process.env.NODE_ENV !== "production" &&
      u.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(u.hostname))
  );
}
export async function body(req: Request, file = false) {
  check(trustedOrigin(req), "Origin rejected.", 403);
  check(
    req.headers.get("content-type") === (file ? "application/octet-stream" : "application/json"),
    "Unsupported request.",
    415,
  );
  const reader = req.body?.getReader();
  check(reader);
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    check(size <= (file ? 20971520 : 256000), "Request too large.", 413);
    parts.push(chunk.value);
  }
  const bytes = Buffer.concat(parts);
  if (file) return bytes;
  return JSON.parse(bytes.toString());
}
export function json(data: unknown, status = 200) {
  return Response.json(data ?? { ok: true }, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
export function failure(e: unknown) {
  if (e instanceof SafeError) return json({ error: e.message }, e.status);
  if (e instanceof ZodError)
    return json({ error: "Check " + e.issues[0].path.join(" ") + " and try again." }, 400);
  if ((e as { code?: string })?.code === "23505")
    return json({ error: "That name or identifier is already in use." }, 409);
  return json({ error: "Operation unsuccessful. Refresh and check configuration or dependencies." }, 500);
}
