import "server-only";
import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { client, url } from "./auth";
import { rpc, check, type Actor } from "./db";
import type { Asset } from "../store";
const bucket = "jb-product-media";
function storage() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  check(key, "Storage uploads are not configured.");
  return client(key).storage.from(bucket);
}
export const base = url + "/storage/v1/object/public/" + bucket + "/";
export async function inspect(bytes: Uint8Array) {
  check(bytes.length > 0 && bytes.length <= 20 * 1024 * 1024, "Maximum upload size is 20 MB.");
  const type = await fileTypeFromBuffer(bytes);
  check(
    type &&
      ["image/jpeg", "image/png", "image/avif", "image/webp", "video/mp4", "video/webm"].includes(type.mime),
    "Choose JPEG, PNG, AVIF, WebP, MP4 or WebM.",
  );
  return type;
}
export async function upload(user: Actor, bytes: Uint8Array, label: string) {
  const { mime, ext } = await inspect(bytes);
  const path = "library/" + randomUUID() + "." + ext;
  const { error } = await storage().upload(path, bytes, { contentType: mime, upsert: false });
  check(!error, "Upload failed. Check Storage configuration.");

  await rpc("asset", { path, url: base + path, label: label.slice(0, 120), mime }, user);
  return { url: base + path };
}
export async function remove(user: Actor, input: unknown) {
  check(typeof input === "string" && input.startsWith(base));
  const item = await rpc<Asset>("unlink", { url: input }, user);
  check(
    /^[a-zA-Z0-9_-]+\/[a-f0-9-]+\.(jpg|jpeg|png|webp|avif|mp4|webm)$/.test(item.path) &&
      input === base + item.path,
  );
  const { error } = await storage().remove([item.path]);
  if (error) {
    await rpc("asset", item, user);
    check(false, "Storage refused deletion.");
  }
}
