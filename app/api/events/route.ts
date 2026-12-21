import { z } from "zod";
import { rpc, check, limit } from "@/lib/server/db";
import { id } from "@/lib/server/orders";
import { body, json, failure } from "@/lib/server/http";
export async function POST(request: Request) {
  try {
    const { kind, product } = z
      .object({
        kind: z.enum(["view", "add", "checkout"]),
        product: z.union([id, z.literal("")]),
        consent: z.literal(true),
      })
      .parse(await body(request));
    check((kind === "checkout") === (product === ""));
    await limit("store-events", 5000);
    await rpc("event", { kind, product });
    return json(null);
  } catch (e) {
    return failure(e);
  }
}
