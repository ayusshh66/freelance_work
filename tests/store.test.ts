import "./environment";
import { rpc } from "../lib/server/db";
import type { Board } from "../lib/store";
import headers from "next/headers";
import { identity, login, logout } from "../lib/server/auth";
import { upload, remove } from "../lib/server/media";
import { POST as action } from "../app/api/admin/route";
import { POST as enquiry } from "../app/api/enquiry/route";
import { POST as event } from "../app/api/events/route";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { authorize } from "../lib/server/auth";
import { manage } from "../lib/server/manage";

import { inspect } from "../lib/server/media";
import { siteDefaults, csvCell, type Staff } from "../lib/store";

const sql = (name: string) => readFileSync("supabase/" + name + ".sql", "utf8");
test("Isolated PostgreSQL store", async (t) => {
  const pg = new PGlite();
  const db = pg;
  const actor = (u: Staff) => ({ id: u.id, sid: u.id === owner.id ? sid : u.id });
  const board = (db: PGlite, u: Staff) =>
    rpc<Board>("board", { base: "https://store.example.test/" }, actor(u));
  const published = async () => ({
    ...siteDefaults,
    ...(await rpc<{ site: typeof siteDefaults }>("site")).site,
  });
  const quote = (db: PGlite, input: object) => rpc("checkout", { ...input, preview: true });
  const owner: Staff = { id: crypto.randomUUID(), role: "super", email: "owner@example.test" };
  const manager: Staff = { id: crypto.randomUUID(), role: "manager", email: "staff@example.test" };
  const viewer: Staff = { id: crypto.randomUUID(), role: "viewer", email: "viewer@example.test" };
  const customer = crypto.randomUUID(),
    sid = crypto.randomUUID();
  try {
    await pg.exec(`create role service_role bypassrls;create role anon; create role authenticated;create schema auth;create schema storage;
 create table auth.users(id uuid primary key, email text,email_confirmed_at timestamptz,created_at timestamptz default now());
 create table auth.sessions(id uuid,user_id uuid,not_after timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
 grant usage on schema auth,storage to authenticated,anon;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text,metadata jsonb);
 alter table storage.objects enable row level security;grant insert on storage.objects to authenticated,anon;`);
    for (const name of ["schema", "admin_products", "SEED_ONLY_8_PDF_PRODUCTS"]) await pg.exec(sql(name));
    await pg.exec(
      `insert into auth.users values('${customer}','customer@example.test',now(),now());insert into auth.sessions values('${sid}','${owner.id}',null);`,
    );
    for (const u of [owner, manager, viewer])
      await db.query("insert into auth.users values($1,$2,now(),now())", [u.id, u.email]);
    await db.query("insert into public.admin_users(user_id) values($1),($2)", [owner.id, manager.id]);
    await pg.exec(sql("migrations/001_store").replace("REPLACE_WITH_OWNER_UUID", owner.id));
    assert.equal(
      (await pg.query<{ role: string }>("select role from public.admin_users where user_id=$1", [manager.id]))
        .rows[0].role,
      "manager",
    );
    for (const role of ["anon", "authenticated"])
      await t.test(role + " cannot administer, upload or forge orders", async () => {
        await pg.exec(`set role ${role};set app.uid='${customer}';`);
        assert.equal((await pg.query("select * from products")).rows.length, 8);
        for (const stmt of [
          "select * from jb.audit",
          "select public.jb_board('{}')",
          "delete from products",
          "update products set published=false",
          "insert into storage.objects(bucket_id) values('jb-product-media')",
          "insert into orders default values",
        ])
          await assert.rejects(pg.exec(stmt));
        await pg.exec("reset role");
      });
    await pg.exec("set role service_role");
    const jar = new Map<string, string>();
    t.mock.method(headers, "cookies", async () => ({
      get: (key: string) => ({ value: jar.get(key) }),
      set: (k: string, v: string) => jar.set(k, v),
      delete: (k: string) => jar.delete(k),
    }));
    let failed = true;
    const token =
      "test." +
      Buffer.from(
        JSON.stringify({ session_id: sid, exp: Math.floor(Date.now() / 1000) + 1800, aal: "aal1" }),
      ).toString("base64url") +
      ".test";
    const user = { ...owner, email_confirmed_at: new Date().toISOString(), factors: [] };
    t.mock.method(globalThis, "fetch", async (input: string | Request, options?: RequestInit) => {
      const path = String(input instanceof Request ? input.url : input);
      if (path.includes("/rest/v1/rpc/")) {
        const fn = path.split("/").pop()!;
        assert.match(fn, /^jb_[a-z_]+$/);
        try {
          const args = JSON.parse(String(options?.body));
          const result = await pg.query<{ v: unknown }>("select public." + fn + "($1::jsonb) v", [
            JSON.stringify(args.input),
          ]);
          return Response.json(result.rows[0].v);
        } catch (err) {
          const e = err as { code: string; message: string };
          if (e.code !== "P0001") console.error(fn, e.message);
          return Response.json({ message: e.message, code: e.code }, { status: 400 });
        }
      }
      if (path.includes("/storage/v1/")) return Response.json({ Key: "upload" });
      if (path.includes("/logout")) return Response.json({});
      if (failed) return Response.json({ message: "Invalid credentials" }, { status: 400 });
      if (path.includes("/token"))
        return Response.json({
          access_token: token,
          refresh_token: crypto.randomUUID(),
          expires_in: 1800,
          token_type: "bearer",
          user,
        });
      return Response.json(user);
    });
    const req = (op: string, value: object) =>
      new Request("https://store.example.test/api/admin?op=" + op, {
        method: "POST",
        headers: {
          host: "store.example.test",
          origin: "https://store.example.test",
          "content-type": "application/json",
        },
        body: JSON.stringify(value),
      });
    await t.test("Login, failure, protected operations and logout with simulated Auth service", async () => {
      const input = { email: owner.email, password: crypto.randomUUID(), captcha: "", code: "" };
      assert.equal((await action(req("board", {}))).status, 401);
      await assert.rejects(login(input), /Sign-in unsuccessful/);
      failed = false;
      assert.equal((await action(req("login", input))).status, 200);
      assert.equal((await identity()).id, owner.id);
      assert.equal((await action(req("board", {}))).status, 200);
      await logout(false);
      assert.equal((await action(req("board", {}))).status, 401);
      for (let i = 0; i < 6; i++)
        await assert.rejects(login({ ...input, email: "blocked@example.test", password: "" }));
      failed = true;
      for (let i = 0; i < 4; i++) await assert.rejects(login(input), /Sign-in unsuccessful/);
      await assert.rejects(login(input), /Please wait/);
    });
    await db.query("insert into jb.sessions values($1,$2,now()+interval '5 minutes')", [sid, owner.id]);
    await t.test("Upload via simulated Storage and refuse deleting a referenced image", async () => {
      const uploaded = await upload(actor(owner), readFileSync("public/brand-logo.png"), "Example");
      await manage(actor(owner), owner, "content", {
        body: { ...siteDefaults, hero: uploaded.url },
        publish: false,
      });
      await assert.rejects(remove(actor(owner), uploaded.url), /Used in/);
    });
    await t.test("Public quote and opt-in events", async () => {
      const input = { preview: true, lines: [{ id: "jb-golden-petals", variantId: "pack-4", quantity: 2 }] };
      const quote = await enquiry(req("quote", input));
      assert.equal((await quote.json()).total, 1000);
      assert.equal(
        (await event(req("event", { kind: "view", product: "jb-golden-petals", consent: true }))).status,
        200,
      );
      assert.equal((await board(db, owner)).events[0].hits, 1);
    });
    await t.test("Requires registered active session and enforces roles", async () => {
      await assert.rejects(authorize({ id: customer, sid }));
      await db.query("delete from jb.sessions");
      await assert.rejects(authorize({ id: owner.id, sid }));
      await db.query("insert into jb.sessions values($1,$2,now()+interval '5 minutes')", [sid, owner.id]);
      assert.equal((await authorize({ id: owner.id, sid })).role, "super");
      await assert.rejects(manage(actor(owner), owner, "role", owner));
      for (const u of [viewer, manager]) await manage(actor(owner), owner, "role", u);
      await assert.rejects(manage(actor(manager), manager, "role", owner));
      await assert.rejects(manage(actor(viewer), viewer, "product", {}));
      await assert.rejects(db.query("delete from jb.audit"));
      await pg.exec("reset role");
      for (const u of [manager, viewer]) {
        await db.query("insert into auth.sessions values($1,$1,null)", [u.id]);
        await db.query("insert into jb.sessions values($1,$1,now()+interval '5 minutes')", [u.id]);
      }
      await pg.exec("set role service_role");
      assert.deepEqual((await board(db, viewer)).customers, []);
      await assert.rejects(rpc("threshold", 10, actor(manager)));
    });
    const act = (op: string, x: unknown) => manage(actor(manager), manager, op, x);
    const read = () => board(db, owner);
    const p = {
      ...(await read()).products[0],
      revision: undefined,
      id: "test",
      slug: "test",
      published: false,
      variants: [{ id: "pack", label: "Pair", price: 130, pack: 2 }],
    };
    await t.test("Draft, variant validation, publish, stale edit and price", async () => {
      await act("product", p);
      await assert.rejects(
        act("product", { ...p, id: "bad", variants: [{ id: "v", label: "Test", price: -2 }] }),
      );
      const draft = (await read()).products.find((x) => x.id === p.id)!;
      await act("product", { ...draft, published: true, variants: [{ ...p.variants[0], price: 300 }] });
      await assert.rejects(act("product", draft));
      await pg.exec("reset role;set role anon");
      assert.equal(
        Number(
          (await db.query<{ price: string }>("select price from products where id='test'")).rows[0].price,
        ),
        300,
      );
      await pg.exec("reset role;set role service_role");
    });
    const payload = { lines: [{ id: "test", variantId: "pack", quantity: 2 }], coupon: "SAVE", total: 1 };
    await t.test("Server quote, stock, payment, fulfilment and cancellation", async () => {
      await act("stock", {
        product: p.id,
        variant: "pack",
        previous: null,
        stock: 3,
        reason: "Opening balance",
        threshold: 1,
      });
      await act("promo", {
        code: "SAVE",
        minimum: 500,
        amount: 10,
        kind: "percent",
        product: p.id,
        starts: null,
        ends: null,
        active: true,
        cap: 1,
      });
      await assert.rejects(quote(db, { lines: [...payload.lines, ...payload.lines] }));
      const q = await rpc<{ total: number }>("checkout", {
        ...payload,
        customerId: customer,
        expected: 540,
        defaultNumber: "910000000000",
      });
      assert.equal(q.total, 540);
      const before = await read();
      assert.equal(before.inventory[0].stock, 3);
      const o = { ...before.orders[0], status: "confirmed", paid: 250 };
      await act("order", o);
      await assert.rejects(act("order", o));
      assert.equal((await read()).inventory[0].stock, 1);
      await act("order", { ...(await read()).orders[0], status: "packed", paid: 540 });
      await act("order", { ...(await read()).orders[0], status: "cancelled", refunded: 540 });
      assert.equal((await read()).inventory[0].stock, 3);
      await assert.rejects(quote(db, payload));
      await act("manual", { ...payload, coupon: "", phone: "910000000000", customer: "Test" });
      for (const status of ["confirmed", "packed", "shipped", "completed"])
        await act("order", { ...(await read()).orders.find((o) => o.customer === "Test"), status });
      await act("bulk", { mode: "archive", ids: ["test"] });
      await assert.rejects(quote(db, { ...payload, coupon: "" }));
      await assert.rejects(manage(actor(owner), owner, "bulk", { mode: "delete", ids: ["test"] }));
    });
    await t.test("Versioned content, protected settings, collections and audit", async () => {
      const body = { ...siteDefaults, headline: "Test", whatsapp: "919999999999" };
      await act("content", { body, publish: false });
      assert.notEqual((await published()).headline, "Test");
      await act("content", { body, publish: true });
      assert.equal((await published()).headline, "Test");
      assert.equal((await published()).whatsapp, "");
      await assert.rejects(
        act("content", { body: { ...body, destination: "javascript:alert(1)" }, publish: true }),
      );
      await act("collection", {
        id: crypto.randomUUID(),
        name: "Example",
        members: [p.id],
        hidden: false,
        position: 1,
        image: "",
        description: "",
        featured: true,
      });
      assert.equal((await read()).collections.length, 1);
      assert((await read()).audit.some((a) => a.action === "deduct"));
      assert((await read()).audit.some((a) => a.action === "publish"));
    });
  } finally {
    await pg.close();
  }
});
test("Upload magic bytes and CSV escaping", async () => {
  assert.equal((await inspect(readFileSync("public/brand-logo.png"))).mime, "image/png");
  await assert.rejects(inspect(Buffer.from("<script>alert(1)</script>")));
  assert(csvCell(" =2+4").startsWith("\"'"));
});

test("Origin checks accept local development and production and reject foreign sites", async () => {
  const { body } = await import("../lib/server/http");
  const post = (origin: string, host: string) =>
    body(
      new Request("https://" + host + "/api/admin", {
        method: "POST",
        headers: { origin, host, "content-type": "application/json" },
        body: "{}",
      }),
    );
  for (const origin of [
    "http://localhost:3000",
    "http://127.0.0.1:3001",
    "https://houseofjankiballabh.com",
    "https://www.houseofjankiballabh.com",
  ]) {
    assert.deepEqual(await post(origin, new URL(origin).host), {});
  }
  await assert.rejects(post("https://foreign.example", "houseofjankiballabh.com"), /Origin rejected/);
  await assert.rejects(post("null", "localhost:3000"), /Origin rejected/);
});
