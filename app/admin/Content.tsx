/* eslint-disable @next/next/no-img-element -- Library previews use original media. */
import { useState } from "react";
import { siteDefaults, protectedKeys, type Site, type Collection, type Promo } from "@/lib/store";
import { call, useBoard, date, errorText } from "./client";
import { Field, Tick, Table, Pick, Upload, num } from "./Controls";
export function Collections() {
  const { data, run } = useBoard();
  const [edit, set] = useState<Collection>(),
    [from, category] = useState(data.products[0]?.category || ""),
    [to, change] = useState("");
  const c = edit;
  return (
    <>
      <section>
        <h2>Categories</h2>
        <p>Create a category by entering its name in a product. Renaming applies to all its products.</p>
        <div className="tools">
          <Field
            label="Current"
            options={[...new Set(data.products.map((p) => p.category))]}
            value={from}
            set={category}
          />
          <Field label="New name" value={to} set={change} />
          <button
            onClick={async () => {
              if (await run("category", { from, to }, "Rename across all products?")) {
                category(to);
                change("");
              }
            }}
          >
            Rename
          </button>
        </div>
      </section>
      <button
        className="primary"
        onClick={() =>
          set({
            id: crypto.randomUUID(),
            name: "",
            image: "",
            description: "",
            featured: false,
            hidden: false,
            position: 0,
            members: [],
          })
        }
      >
        + Create collection
      </button>
      {c && (
        <section>
          <div className="fields">
            <Field label="Name" value={c.name} set={(name) => set({ ...c, name })} />
            <Field
              label="Description"
              value={c.description}
              set={(description) => set({ ...c, description })}
            />
            <Pick value={c.image} set={(image) => set({ ...c, image })} label="Image" />
            <Field
              type="number"
              label="Position"
              value={c.position}
              set={(s) => set({ ...c, position: +s })}
            />
            <Tick
              label="Featured on homepage"
              value={c.featured}
              set={(featured) => set({ ...c, featured })}
            />
            <Tick label="Hidden" value={c.hidden} set={(hidden) => set({ ...c, hidden })} />
          </div>
          <h3>Include products</h3>
          <div className="fields">
            {data.products.map((p) => (
              <Tick
                key={p.id}
                label={p.name}
                value={c.members.includes(p.id)}
                set={(b) =>
                  set({ ...c, members: b ? [...c.members, p.id] : c.members.filter((k) => k !== p.id) })
                }
              />
            ))}
          </div>
          <button
            onClick={async () => {
              if (await run("collection", c, "Update the store collection?")) set(undefined);
            }}
          >
            Save collection
          </button>
        </section>
      )}
      <Table
        heads={["Name", "Position", "Products", "Visibility"]}
        rows={data.collections.map((c) => [
          <button key={c.id} onClick={() => set(c)}>
            {c.name}
          </button>,
          c.position,
          c.members.length,
          c.hidden ? "Hidden" : c.featured ? "Featured" : "Shop",
        ])}
      />
    </>
  );
}
const group: Record<string, (keyof Site)[]> = {
  "Announcement & entrance": ["announcements", "entrance"],
  Hero: ["headline", "accent", "description", "hero", "cta", "destination", "secondary", "secondaryLink"],
  Gifting: ["gift", "giftText", "giftImage", "giftCta", "giftLink"],
  Editorial: [
    "editorial",
    "editorialText",
    "editorialCta",
    "editorialLink",
    "evening",
    "eveningText",
    "eveningCta",
    "eveningLink",
  ],
  "Story & footer": ["storyTitle", "story", "footer", "copyright"],
  "Search metadata": ["seoTitle", "seoDescription"],
};
export function Content({ settings = false }: { settings?: boolean }) {
  const { data, run, go } = useBoard();
  const live = data.versions.find((v) => v.published)?.body || siteDefaults;
  const [s, set] = useState<Site>({ ...siteDefaults, ...(settings ? live : data.versions[0]?.body) });
  const groups = settings ? { "Business settings": [...protectedKeys] } : group;
  return (
    <>
      <section>
        <p>
          {settings
            ? "Prices and payments use INR. Enter the WhatsApp number with country code, digits only. Blank uses the deployment default."
            : "One announcement per line. Hero lines allow 18 and 16 characters. Use store paths such as /shop or /#story. Preview opens the most recently saved version."}
        </p>
        {!settings && (
          <div className="tools">
            <button onClick={() => go("Products")}>Featured products</button>
            <button onClick={() => go("Collections")}>Featured collections</button>
            <a href="/admin/preview" target="_blank" rel="noreferrer">
              Preview saved site ↗
            </a>
          </div>
        )}
        {Object.entries(groups).map(([name, keys]) => (
          <details key={name}>
            <summary>{name}</summary>
            <div className="fields">
              {keys.map((k) => {
                const label = k.replace(/[A-Z]/g, (l) => " " + l.toLowerCase());
                const update = (v: string) => set({ ...s, [k]: v });
                return ["logo", "hero", "giftImage"].includes(k) ? (
                  <Pick label={label} key={k} value={s[k]} set={update} />
                ) : (
                  <Field
                    label={label}
                    key={k}
                    value={s[k]}
                    type={
                      [
                        "description",
                        "story",
                        "announcements",
                        "shipping",
                        "policies",
                        "seoDescription",
                      ].includes(k)
                        ? "area"
                        : "text"
                    }
                    options={k === "entrance" ? ["on", "off"] : undefined}
                    set={update}
                  />
                );
              })}
            </div>
          </details>
        ))}
        <div className="tools">
          {!settings && (
            <button onClick={() => run("content", { body: s, publish: false })}>Save draft</button>
          )}
          <button
            className="primary"
            onClick={() =>
              run(
                "content",
                {
                  body: settings
                    ? { ...live, ...Object.fromEntries(protectedKeys.map((k) => [k, s[k]])) }
                    : { ...s, ...Object.fromEntries(protectedKeys.map((k) => [k, live[k]])) },
                  publish: true,
                },
                "Publish changes to the live store?",
              )
            }
          >
            Publish changes
          </button>
        </div>
      </section>
      <h2>Version history</h2>
      <Table
        heads={["Saved", "Version", "Updated by", "Restore"]}
        rows={data.versions.map((v) => [
          new Date(v.created_at).toLocaleString(),
          v.published ? "Published" : "Draft",
          data.staff.find((a) => a.id === v.actor)?.email || v.actor,
          <button
            key={v.id}
            onClick={() => {
              if (confirm("Load this version into the editor? Publish to make it live.")) {
                set({ ...siteDefaults, ...v.body });
                window.scrollTo(0, 0);
              }
            }}
          >
            Load #{v.id}
          </button>,
        ])}
      />
    </>
  );
}
export function Library() {
  const { data, run, notify } = useBoard();
  const [q, search] = useState("");
  return (
    <>
      <div className="tools">
        <Field label="Find media" value={q} set={search} />
        <Upload multiple />
      </div>
      <p>
        Public files only. Up to 20 MB, subject to hosting limits. Saved content versions protect referenced
        assets.
      </p>
      <div className="tiles">
        {data.media
          .filter((m) => (m.label + m.path).toLowerCase().includes(q.toLowerCase()))
          .map((m) => {
            const links = [
              ...data.products
                .filter((p) => [p.image, p.video, ...p.images].includes(m.url))
                .map((p) => p.name),
              ...data.collections.filter((c) => c.image === m.url).map((c) => c.name),
            ];
            if (data.versions.some((v) => Object.values(v.body).includes(m.url))) links.push("Website");
            return (
              <section key={m.url}>
                {m.mime.startsWith("video") ? (
                  <video controls preload="metadata" src={m.url} />
                ) : (
                  <img src={m.url} alt={m.label} />
                )}
                <strong>{m.label}</strong>
                <p>{links.join(", ") || "No recent references"}</p>
                <div className="tools">
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(m.url);
                        notify("Copied URL");
                      } catch {
                        notify(m.url);
                      }
                    }}
                  >
                    Copy URL
                  </button>
                  <button
                    onClick={() => {
                      const label = prompt("Asset name", m.label);
                      if (label) void run("label", { url: m.url, label });
                    }}
                  >
                    Rename
                  </button>
                  {data.me.role === "super" && (
                    <button
                      disabled={!!links.length}
                      onClick={() => run("deleteMedia", m.url, "Permanently remove this file from Storage?")}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </section>
            );
          })}
      </div>
      {!data.media.length && <p className="empty">No uploaded media yet.</p>}
    </>
  );
}
const blank: Promo = {
  code: "",
  kind: "percent",
  amount: 1,
  minimum: 0,
  product: null,
  starts: null,
  ends: null,
  cap: null,
  active: false,
};
export function Promotions() {
  const { data, run } = useBoard();
  const [p, set] = useState(blank);
  return (
    <>
      <section>
        <h2>Coupon details</h2>
        <p>
          Dates use UTC. Usage is counted on confirmation. Existing quotes keep their prices. Changing the
          code creates a new offer.
        </p>
        <div className="fields">
          <Field label="Code" value={p.code} set={(code) => set({ ...p, code })} />
          <Field
            label="Kind"
            value={p.kind}
            options={["percent", "fixed"]}
            set={(s) => set({ ...p, kind: s as Promo["kind"] })}
          />
          <label>
            Product
            <select value={p.product || ""} onChange={(e) => set({ ...p, product: e.target.value || null })}>
              <option value="">Entire order</option>
              {data.products.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          {(["amount", "minimum", "cap"] as const).map((k) => (
            <Field
              key={k}
              type="number"
              label={
                k === "cap"
                  ? "Lifetime usage limit"
                  : k === "minimum"
                    ? "Minimum order ₹"
                    : p.kind === "percent"
                      ? "Discount %"
                      : "Discount ₹"
              }
              value={p[k]}
              set={(s) => set({ ...p, [k]: num(s) })}
            />
          ))}
          {(["starts", "ends"] as const).map((k) => (
            <Field
              key={k}
              label={k}
              type="datetime-local"
              value={p[k]?.slice(0, 16) || ""}
              set={(s) => set({ ...p, [k]: s ? new Date(s + "Z").toISOString() : null })}
            />
          ))}
          <Tick label="Active" value={p.active} set={(active) => set({ ...p, active })} />
        </div>
        <button
          onClick={async () => {
            if (await run("promo", p, "Save this promotion?")) set(blank);
          }}
        >
          Save coupon
        </button>
      </section>
      <Table
        heads={["Code", "Discount", "Status", "Expiry"]}
        rows={data.promos.map((p) => [
          <button key={p.code} onClick={() => set(p)}>
            {p.code}
          </button>,
          p.amount + (p.kind === "percent" ? "%" : " INR"),
          p.active ? "Active" : "Inactive",
          p.ends ? date(p.ends) : "Open",
        ])}
      />
    </>
  );
}
export function Settings() {
  const { data, run, notify } = useBoard();
  const [threshold, set] = useState(data.threshold),
    [factor, enroll] = useState<{ factor: string; secret: string }>();
  return (
    <>
      <section>
        <h2>{data.me.email}</h2>
        <p>{data.me.role} · INR</p>
        <form
          className="tools"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                "password",
                Object.fromEntries(new FormData(e.currentTarget)),
                "Save and end administrator sessions?",
              )
            )
              location.replace("/admin/login");
          }}
        >
          <label>
            Profile name
            <input name="display" required />
          </label>
          <label>
            New password (optional)
            <input minLength={12} type="password" autoComplete="new-password" name="password" />
          </label>
          <button>Update account</button>
        </form>
        <div className="tools">
          <button
            onClick={async () => {
              try {
                enroll(await call("enroll"));
              } catch (e) {
                notify(errorText(e));
              }
            }}
          >
            Set up authenticator
          </button>
          <button
            onClick={async () => {
              if (confirm("Sign out all sessions?")) {
                try {
                  await call("revoke");
                } finally {
                  location.replace("/admin/login");
                }
              }
            }}
          >
            Revoke all sessions
          </button>
        </div>
        {factor && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run("verify", {
                  factor: factor.factor,
                  code: new FormData(e.currentTarget).get("code"),
                })
              )
                location.replace("/admin/login");
            }}
          >
            <p>Enter this private setup key in your authenticator app. Keep it confidential.</p>
            <code>{factor.secret}</code>
            <label>
              Verification code
              <input name="code" required />
            </label>
            <button>Verify and sign out</button>
          </form>
        )}
      </section>
      {data.me.role === "super" && (
        <>
          <section className="tools">
            <Field label="Default low stock alert" type="number" value={threshold} set={(s) => set(+s)} />
            <button onClick={() => run("threshold", threshold)}>Update threshold</button>
          </section>
          <Content settings />
        </>
      )}
    </>
  );
}
