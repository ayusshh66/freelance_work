import "server-only";
import { cache } from "react";
import { rpc, type Actor } from "./db";
import { siteDefaults, type Site, type Collection } from "../store";
export async function readSite(user?: Actor) {
  const data = await rpc<{ site: Site; collections: Collection[] }>(user ? "preview" : "site", {}, user);
  return { site: { ...siteDefaults, ...data.site }, collections: data.collections, managed: true };
}
export const liveSite = cache(async () => {
  try {
    return await readSite();
  } catch {
    return { site: siteDefaults, collections: [] as Collection[], managed: false };
  }
});
