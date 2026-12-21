/* eslint-disable @next/next/no-img-element -- Admin previews show original uploads. */
import { useState } from "react";
import { formatPrice, type Product, type ProductVariant } from "@/lib/catalog";
import { availability } from "@/lib/discovery";
import { specFields } from "@/lib/store";
import { useBoard } from "./client";
import { Field, Tick, Table, Upload, Pick, move, num, Csv } from "./Controls";
import { ProductGallery } from "@/components/ProductGallery";
function blank(): Product {
  return {
    id: crypto.randomUUID(),
    name: "",
    slug: "",
    availability: "enquire",
    category: "Scented",
    position: 0,
    price: 0,
    variants: [{ id: crypto.randomUUID(), label: "", price: 0 }],
    description: "",
    notes: "",
    shade: "#f7f3e8",
    featured: false,
    published: false,
    image: "",
    images: [],
    video: null,
    specs: {},
  };
}
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function Products() {
  const { data, run } = useBoard();
  const [q, query] = useState(""),
    [cat, category] = useState("All categories"),
    [status, filter] = useState("All states"),
    [av, setAv] = useState("All stock"),
    [order, sort] = useState("Priority"),
    [selected, select] = useState<string[]>([]),
    [edit, open] = useState<Product>(),
    [grid, toggle] = useState(false);
  const state = (p: Product) => (p.archived ? "Archived" : p.published ? "Published" : "Draft");
  const items = data.products
    .filter(
      (p) =>
        [p.name, p.slug, p.specs?.SKU].join(" ").toLowerCase().includes(q.toLowerCase()) &&
        (cat === "All categories" || cat === p.category) &&
        (av === "All stock" || p.availability === av) &&
        (status === "All states" || status === state(p)),
    )
    .sort((a, b) =>
      order === "Name"
        ? a.name.localeCompare(b.name)
        : order === "Price"
          ? a.price - b.price
          : a.position - b.position,
    );
  if (edit) return <Editor initial={edit} close={() => open(undefined)} />;
  const actions = (p: Product) => (
    <div className="tools">
      <button onClick={() => open(p)}>Edit</button>
      <button
        onClick={() =>
          open({
            ...p,
            id: crypto.randomUUID(),
            revision: undefined,
            name: p.name + " copy",
            slug: p.slug + "-copy",
            featured: false,
            archived: false,
            published: false,
          })
        }
      >
        Duplicate
      </button>
    </div>
  );
  const mark = (p: Product) => (
    <Tick
      label={p.name}
      value={selected.includes(p.id)}
      set={(b) => select(b ? [...selected, p.id] : selected.filter((k) => k !== p.id))}
    />
  );
  return (
    <>
      <div className="tools">
        <Field label="Search" value={q} set={query} />
        <Field
          label="Category"
          options={["All categories", ...new Set(data.products.map((p) => p.category))]}
          value={cat}
          set={category}
        />
        <Field
          label="Publication"
          value={status}
          options={["All states", "Published", "Draft", "Archived"]}
          set={filter}
        />
        <Field
          label="Availability"
          value={av}
          options={["All stock", ...Object.keys(availability)]}
          set={setAv}
        />
        <Field label="Sort" value={order} options={["Priority", "Name", "Price"]} set={sort} />
        <button className="primary" onClick={() => open(blank())}>
          + New product
        </button>
      </div>
      <div className="tools">
        <button onClick={() => toggle(!grid)}>{grid ? "Table" : "Grid"}</button>
        <Csv name="products" items={items} />
        <button onClick={() => select(selected.length ? [] : items.map((p) => p.id))}>
          {selected.length ? "Clear " + selected.length : "Select filtered"}
        </button>
        {!!selected.length &&
          ["publish", "unpublish", "archive", ...(data.me.role === "super" ? ["delete"] : [])].map((mode) => (
            <button
              key={mode}
              onClick={async () => {
                if (
                  await run(
                    "bulk",
                    { ids: selected, mode },
                    mode +
                      " " +
                      selected.length +
                      " products? " +
                      (mode === "delete" ? "This permanently deletes archived products." : ""),
                  )
                )
                  select([]);
              }}
            >
              {mode}
            </button>
          ))}
      </div>
      {grid ? (
        <div className="tiles">
          {items.map((p) => (
            <section key={p.id}>
              {p.image && <img src={p.image} alt="" />}
              {mark(p)}
              <p>
                {state(p)} · {formatPrice(p.price)}
              </p>
              {actions(p)}
            </section>
          ))}
        </div>
      ) : (
        <Table
          heads={["Product", "Category", "From", "Publication", "Availability", "Actions"]}
          rows={items.map((p) => [
            mark(p),
            p.category,
            formatPrice(p.price),
            <b key={p.id}>{state(p)}</b>,
            availability[p.availability],
            actions(p),
          ])}
        />
      )}
    </>
  );
}
function Editor({ initial, close }: { initial: Product; close: () => void }) {
  const { data, run } = useBoard();
  const [p, set] = useState(initial),
    [preview, show] = useState(false);
  const update = (patch: Partial<Product>) => set((old) => ({ ...old, ...patch }));
  function change(i: number, patch: Partial<ProductVariant>) {
    update({ variants: p.variants.map((v, j) => (i === j ? { ...v, ...patch } : v)) });
  }
  const spec = (k: string, label = k) => (
    <Field
      key={k}
      label={label}
      value={p.specs?.[k] || ""}
      set={(s) => update({ specs: { ...p.specs, [k]: s } })}
    />
  );
  const add = (url: string) => {
    if (url) set((old) => ({ ...old, images: [...new Set([...old.images, url])] }));
  };
  return (
    <>
      <div className="tools">
        <button
          onClick={() => {
            if (confirm("Discard unsaved edits?")) close();
          }}
        >
          ← Products
        </button>
        <button onClick={() => show(!preview)}>{preview ? "Edit" : "Preview"}</button>
      </div>
      {preview ? (
        <section className="columns">
          <ProductGallery product={p} />
          <div>
            <h2>{p.name}</h2>
            <p>{p.notes}</p>
            <p>{p.description}</p>
            {p.variants.map((v) => (
              <p key={v.id}>
                {v.label} · {formatPrice(v.price)}
              </p>
            ))}
          </div>
        </section>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                "product",
                p,
                p.published
                  ? "Publish these changes to the storefront?"
                  : initial.published
                    ? "Remove from the storefront?"
                    : undefined,
              )
            )
              close();
          }}
        >
          <section>
            <h2>Product details</h2>
            <div className="fields">
              <Field
                label="Name"
                required
                value={p.name}
                set={(name) =>
                  update({
                    name,
                    slug: p.revision === undefined && p.slug === slug(p.name) ? slug(name) : p.slug,
                  })
                }
              />
              <Field label="URL slug" required value={p.slug} set={(slug) => update({ slug })} />
              <Field
                label="Category · type to create"
                required
                value={p.category}
                set={(category) => update({ category })}
              />
              <Field label="Fragrance" value={p.notes} set={(notes) => update({ notes })} />
              <Field
                label="Description"
                type="area"
                value={p.description}
                set={(description) => update({ description })}
              />
              <Field label="Background" type="color" value={p.shade} set={(shade) => update({ shade })} />
            </div>
            <details>
              <summary>Specifications, SKU and tags</summary>
              <div className="fields">{specFields.map((k) => spec(k))}</div>
            </details>
          </section>
          <section>
            <h2>Pack pricing · INR</h2>
            <p>Stock counts and adjustments are in Inventory. New packs start untracked.</p>
            {p.variants.map((v, i) => (
              <div className="tools inset" key={v.id}>
                <Field required label="Label" value={v.label} set={(label) => change(i, { label })} />
                <Field
                  label="Units"
                  type="number"
                  min={1}
                  value={v.pack ?? ""}
                  set={(s) => change(i, { pack: num(s) ?? undefined })}
                />
                <Field
                  label="Price"
                  type="number"
                  min={0.01}
                  required
                  value={v.price}
                  set={(s) => change(i, { price: +s })}
                />
                <Field
                  label="Original"
                  type="number"
                  value={v.original ?? ""}
                  set={(s) => change(i, { original: num(s) })}
                />
                <Field label="SKU" value={v.sku || ""} set={(sku) => change(i, { sku })} />
                <Tick label="Enabled" value={!v.disabled} set={(b) => change(i, { disabled: !b })} />
                <button
                  type="button"
                  disabled={!i}
                  onClick={() => update({ variants: move(p.variants, i, -1) })}
                >
                  Move up
                </button>
                <button
                  type="button"
                  disabled={p.variants.length === 1}
                  onClick={() => {
                    if (confirm("Remove pack on save?"))
                      update({ variants: p.variants.filter((n) => n !== v) });
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            <button type="button" onClick={() => update({ variants: [...p.variants, ...blank().variants] })}>
              + Add pack
            </button>
          </section>
          <section>
            <h2>Photography & film</h2>
            <div className="fields">
              <div>
                <Pick label="Cover" value={p.image} set={(image) => update({ image })} />
                {p.image && <img className="thumb" src={p.image} alt="Cover" />}
                {spec("Cover alt")}
              </div>
              <div>
                <Pick label="Video" value={p.video || ""} video set={(v) => update({ video: v || null })} />
                {p.video && <video controls src={p.video} />}
              </div>
              <div>
                <label>
                  Gallery
                  <select value="" onChange={(e) => add(e.target.value)}>
                    <option value="">Choose asset</option>
                    {data.media
                      .filter((m) => m.mime.startsWith("image"))
                      .map((m) => (
                        <option value={m.url} key={m.url}>
                          {m.label}
                        </option>
                      ))}
                  </select>
                </label>
                <Upload onFile={add} multiple />
              </div>
            </div>
            {p.images.map((url, i) => (
              <div className="tools" key={url}>
                <img className="thumb" src={url} alt="" />
                {spec("Photo " + i + " alt")}
                <button
                  type="button"
                  disabled={!i}
                  onClick={() =>
                    update({
                      images: move(p.images, i, -1),
                      specs: {
                        ...p.specs,
                        ["Photo " + i + " alt"]: p.specs?.["Photo " + (i - 1) + " alt"] || "",
                        ["Photo " + (i - 1) + " alt"]: p.specs?.["Photo " + i + " alt"] || "",
                      },
                    })
                  }
                >
                  Move up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const specs = { ...p.specs };
                    for (let j = i; j < p.images.length; j++)
                      specs["Photo " + j + " alt"] = specs["Photo " + (j + 1) + " alt"] || "";
                    update({ images: p.images.filter((u) => u !== url), specs });
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
          <section className="tools">
            <Field
              label="Availability"
              options={Object.keys(availability)}
              value={p.availability}
              set={(s) => update({ availability: s as Product["availability"] })}
            />
            <Field label="Priority" type="number" value={p.position} set={(s) => update({ position: +s })} />
            <Tick label="Featured" value={p.featured} set={(featured) => update({ featured })} />
            <Tick label="Published" value={p.published} set={(published) => update({ published })} />
            <button className="primary">{p.published ? "Save and publish" : "Save draft"}</button>
          </section>
        </form>
      )}
    </>
  );
}
export function Inventory() {
  const { data, run } = useBoard();
  const [q, search] = useState("");
  const items = data.products
    .flatMap((p) =>
      p.variants.map((v) => {
        const item = data.inventory.find((i) => i.product === p.id && i.variant === v.id);
        return {
          name: p.name,
          pack: v.label,
          product: p.id,
          variant: v.id,
          stock: item?.stock ?? null,
          threshold: item?.threshold ?? null,
        };
      }),
    )
    .filter((i) => (i.name + i.pack).toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="tools">
        <Field label="Find a candle" value={q} set={search} />
        <Csv name="inventory" items={items} />
      </div>
      <p>Count complete packs. Blank stock means untracked. Default alert at {data.threshold}.</p>
      <Table
        heads={["Product", "Pack", "On hand", "Adjust stock"]}
        rows={items.map((i) => [
          i.name,
          i.pack,
          i.stock ?? "Untracked",
          <form
            key={i.product + i.variant + i.stock + i.threshold}
            className="tools"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await run(
                "stock",
                {
                  ...i,
                  stock: num(String(f.get("stock"))),
                  threshold: num(String(f.get("threshold"))),
                  previous: i.stock,
                  reason: f.get("reason"),
                },
                "Apply this count?",
              );
            }}
          >
            <label>
              New count
              <input name="stock" min="0" type="number" defaultValue={i.stock ?? ""} />
            </label>
            <label>
              Alert at
              <input name="threshold" min="0" type="number" defaultValue={i.threshold ?? ""} />
            </label>
            <label>
              Reason
              <input name="reason" minLength={2} required />
            </label>
            <button>Save</button>
          </form>,
        ])}
      />
      <h2>Stock history</h2>
      <Table
        heads={["Time", "Product", "Movement", "Details"]}
        rows={data.audit
          .filter((a) => a.entity === "inventory")
          .map((a) => [
            new Date(a.created_at).toLocaleString(),
            data.products.find((p) => p.id === a.target)?.name || a.target,
            a.action,
            JSON.stringify(a.changes),
          ])}
      />
    </>
  );
}
