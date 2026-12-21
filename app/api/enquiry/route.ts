import { client } from "@/lib/server/auth";
import { body, json, failure } from "@/lib/server/http";
import { rpc, check, limit } from "@/lib/server/db";
import { basket } from "@/lib/server/orders";
import { z } from "zod";
export async function POST(req: Request) {
  try {
    const input = await body(req);
    const { preview, expected } = z
      .object({ preview: z.boolean(), expected: z.number().optional() })
      .parse(input);
    const bearer = req.headers.get("authorization");
    let id: string | null = null;
    if (bearer) {
      const { data, error } = await client().auth.getUser(bearer.replace(/^Bearer /, ""));
      check(!error && data.user, "Sign in again to save this request.", 401);
      id = data.user.id;
    }
    if (!preview) {
      await limit("enquiries", 300);
      await limit("enquiry:" + (id ?? req.headers.get("x-vercel-forwarded-for") ?? "guests"), id ? 15 : 45);
    }

    const result = await rpc<{ number: string }>("checkout", {
      ...basket.parse(input),
      preview,
      expected,
      customerId: id,
      defaultNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, ""),
    });
    return json(result);
  } catch (e) {
    return failure(e);
  }
}
