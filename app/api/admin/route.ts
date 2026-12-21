import { authorize, identity, login, logout, security } from "@/lib/server/auth";
import { allow, rpc } from "@/lib/server/db";
import { manage } from "@/lib/server/manage";
import { upload, remove, base } from "@/lib/server/media";
import { body, failure, json } from "@/lib/server/http";

export async function POST(req: Request) {
  const op = new URL(req.url).searchParams.get("op") || "";
  try {
    if (op === "login") {
      await login(await body(req));
      return json(null);
    }
    if (op === "logout" || op === "revoke") {
      await body(req);
      await logout(op === "revoke");
      return json(null);
    }
    const user = await identity();
    const data = await body(req, op === "upload");
    const me = await authorize(user);
    try {
      if (op === "board") return json(await rpc("board", { base }, user));
      if (["enroll", "verify", "password"].includes(op)) {
        const result = await security(user, op, data);
        await rpc("security", { op }, user);
        return json(result);
      }
      allow(me);
      if (op === "upload")
        return json(await upload(user, data, decodeURIComponent(req.headers.get("x-name") || "Upload")));
      if (op === "deleteMedia") {
        allow(me, true);
        await remove(user, data);
        return json(null);
      }
      return json(await manage(user, me, op, data));
    } catch (e) {
      await rpc("failure", { op: /^[a-zA-Z]{1,16}$/.test(op) ? op : "request" }, user).catch(() => {});
      throw e;
    }
  } catch (e) {
    return failure(e);
  }
}
