"use client";
/* eslint-disable @next/next/no-img-element -- Admin previews must show original storage uploads directly. */
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ImagePlus, Plus, Save, Trash2, UploadCloud, X } from "lucide-react";
import { useAuth, useProducts } from "@/components/Providers";
import { supabase } from "@/lib/supabase";
import { formatPrice, type Product, type ProductVariant, type Availability } from "@/lib/catalog";

type EditorProduct = Product;
const emptyProduct = (): EditorProduct => ({
  id: `jb-${crypto.randomUUID()}`, slug: "", name: "", category: "Scented",
  price: 0, variants: [{ id: "pack-1", label: "Pack of 1", price: 0 }],
  image: "", images: [], video: null, shade: "#F7F3E8", description: "", notes: "",
  availability: "enquire", featured: false, published: false, position: 100,
});
const slugify = (value: string) => value.toLowerCase().normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "").replace(/&/g, "and")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const mimeAllowed = ["image/png", "image/jpeg", "image/webp", "image/avif", "video/mp4", "video/webm"];
function fileSuffix(file: File) {
  return ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm" } as Record<string, string>)[file.type] || "bin";
}

export default function AdminPage() {
  const { user, checking } = useAuth();
  const { refreshProducts } = useProducts();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [items, setItems] = useState<Product[]>([]);
  const [selected, setSelected] = useState<EditorProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  const loadProducts = useCallback(async () => {
    if (!supabase) return;
    const { data, error: loadError } = await supabase.from("products").select("*")
      .order("position", { ascending: true }).order("created_at", { ascending: true });
    if (loadError) setError(loadError.message);
    else setItems((data ?? []) as Product[]);
  }, []);

  useEffect(() => {
    let active = true;
    if (checking) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset the access view immediately on sign-out.
    if (!user || !supabase) { setAllowed(false); setCheckingAdmin(false); return; }
    setCheckingAdmin(true);
    const db = supabase;
    (async () => {
      const { data, error: roleError } = await db.from("admin_users")
        .select("user_id").eq("user_id", user.id).maybeSingle();
      if (!active) return;
      setAllowed(!!data && !roleError);
      setCheckingAdmin(false);
      if (roleError) setError(roleError.message);
      if (data) await loadProducts();
    })();
    return () => { active = false; };
  }, [user, checking, loadProducts]);

  const update = <K extends keyof EditorProduct>(key: K, value: EditorProduct[K]) =>
    setSelected((old) => old ? { ...old, [key]: value } : old);

  function editVariant(index: number, key: keyof ProductVariant, value: string | number) {
    setSelected((old) => {
      if (!old) return old;
      const variants = old.variants.map((v, i) => i === index ? { ...v, [key]: value } : v);
      return { ...old, variants, price: Math.min(...variants.map((v) => Number(v.price) || 0)) };
    });
  }

  async function uploadFiles(event: ChangeEvent<HTMLInputElement>, kind: "cover" | "gallery" | "video") {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected || !supabase || !allowed || !files.length) return;
    setError(""); setNotice(""); setBusy(true);
    try {
      let next = { ...selected, images: [...selected.images] };
      for (const file of files) {
        if (!mimeAllowed.includes(file.type)) throw new Error(`Unsupported file format: ${file.name}. Use JPG, PNG, WebP, AVIF, MP4 or WebM.`);
        if (kind === "video" && !file.type.startsWith("video/")) throw new Error("Choose an MP4 or WebM video.");
        if (kind !== "video" && !file.type.startsWith("image/")) throw new Error("Choose an image file.");
        if (file.size > 20 * 1024 * 1024) throw new Error(`${file.name} is over 20 MB. Compress it before uploading.`);
        const path = `${selected.id}/${crypto.randomUUID()}.${fileSuffix(file)}`;
        const { error: uploadError } = await supabase.storage.from("jb-product-media")
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("jb-product-media").getPublicUrl(path);
        if (kind === "cover") next = { ...next, image: data.publicUrl };
        if (kind === "gallery") next.images = [...next.images, data.publicUrl];
        if (kind === "video") next = { ...next, video: data.publicUrl };
      }
      setSelected(next);
      setNotice("Uploaded! Click Save product below to store these image/video links in the catalog.");
    } catch (e) { setError(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !supabase || !allowed || busy) return;
    setError(""); setNotice("");
    const name = selected.name.trim();
    const slug = slugify(selected.slug || name);
    if (!name || !slug) { setError("Enter the product name and URL slug."); return; }
    if (!selected.image && selected.published) { setError("Upload a cover image before publishing."); return; }
    if (!selected.variants.length || selected.variants.some((v) => !v.label.trim() || !Number.isFinite(Number(v.price)) || Number(v.price) < 0)) {
      setError("Every pack must have a label and a valid price (₹0 or more)."); return;
    }
    const variants = selected.variants.map((v) => ({ id: v.id, label: v.label.trim(), price: Number(v.price) }));
    const payload = {
      ...selected, name, slug, variants, category: selected.category.trim() || "Other",
      price: Math.min(...variants.map((v) => v.price)), image: selected.image.trim(),
      description: selected.description.trim(), notes: selected.notes.trim(),
      updated_at: new Date().toISOString(),
    };
    setBusy(true);
    try {
      const { error: saveError } = await supabase.from("products").upsert(payload, { onConflict: "id" });
      if (saveError) throw saveError;
      setSelected(payload);
      await loadProducts();
      await refreshProducts();
      setNotice("Product saved. Published products are now visible in the shop.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save product."); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!selected || !supabase || !allowed || busy) return;
    const ok = window.confirm(`Permanently delete “${selected.name}” from the catalog? Previous order history remains unchanged. Consider unpublishing instead.`);
    if (!ok) return;
    setBusy(true); setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("products").delete().eq("id", selected.id);
    if (deleteError) setError(deleteError.message);
    else { setSelected(null); await loadProducts(); await refreshProducts(); setNotice("Product deleted from the catalog."); }
    setBusy(false);
  }

  if (!supabase) return <section className="admin-shell"><h1>Admin panel</h1><p>Configure Supabase in .env.local first.</p></section>;
  if (checking || checkingAdmin) return <section className="admin-shell"><p>Checking administrator access...</p></section>;
  if (!user) return <section className="admin-shell"><h1>Admin access</h1><p>Sign in with the client&apos;s designated admin account first.</p><Link className="button button-dark" href="/account">Sign in</Link></section>;
  if (!allowed) return <section className="admin-shell"><h1>Access restricted</h1><p>This account does not have product-management access. Add the correct account using <code>supabase/GRANT_ADMIN_AFTER_SIGNUP.sql</code> in Supabase SQL Editor.</p><Link href="/shop" className="text-link">Back to shop</Link></section>;
  return <section className="admin-shell">
    <div className="admin-heading"><div><p className="eyebrow muted">HOUSE OF JANKIBALLABH</p><h1>Product studio.</h1><p>Signed in as {user.email}. Changes to published listings appear in the shop.</p></div><Link href="/shop" className="text-link"><ArrowLeft size={16}/> View shop</Link></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <div className="admin-layout">
      <aside className="admin-list-panel"><div className="admin-list-heading"><h2>Listings ({items.length})</h2><button type="button" className="button button-dark" onClick={() => { setSelected(emptyProduct()); setNotice(""); setError(""); }}><Plus size={16}/> Add product</button></div>
        <div className="admin-product-list">{items.map((item) => <button key={item.id} type="button" className={`admin-product-row ${selected?.id === item.id ? "active" : ""}`} onClick={() => { setSelected({ ...item, images: item.images ?? [] }); setNotice(""); setError(""); }}>
          {item.image ? <img src={item.image} alt=""/> : <span className="admin-no-photo">JB</span>}
          <span><strong>{item.name}</strong><small>{item.variants.length} pack option(s) · {formatPrice(item.price)}</small><small>{item.published ? "Published" : "Draft"}</small></span>
        </button>)}</div>
      </aside>
      {!selected ? <div className="admin-empty"><ImagePlus size={36}/><h2>Choose a listing</h2><p>Edit an existing candle or click Add product to create a new one.</p></div> :
        <form className="admin-editor" onSubmit={save}>
          <div className="admin-editor-heading"><h2>{items.some((i) => i.id === selected.id) ? "Edit candle" : "New candle"}</h2><div className="admin-editor-actions"><button disabled={busy} className="button button-dark" type="submit"><Save size={16}/>{busy ? "Saving..." : "Save product"}</button>{items.some((i) => i.id === selected.id) && <button type="button" title="Delete product" className="admin-delete" onClick={remove} disabled={busy}><Trash2 size={18}/></button>}</div></div>
          <div className="admin-form-grid">
            <label className="admin-field">Product name *<input required maxLength={120} value={selected.name} onChange={(e) => {
              const value = e.target.value; const autoSlug = !selected.slug || selected.slug === slugify(selected.name);
              setSelected((s) => s ? { ...s, name: value, slug: autoSlug ? slugify(value) : s.slug } : s);
            }} placeholder="Candle name"/></label>
            <label className="admin-field">URL slug *<input required value={selected.slug} onChange={(e) => update("slug", slugify(e.target.value))} placeholder="candle-name"/></label>
            <label className="admin-field">Category<input value={selected.category} maxLength={80} onChange={(e) => update("category", e.target.value)} placeholder="Scented"/></label>
            <label className="admin-field">Fragrance / type<input value={selected.notes} onChange={(e) => update("notes", e.target.value)} placeholder="Marigold scented urli candle"/></label>
            <label className="admin-field admin-wide">Description<textarea rows={4} value={selected.description} onChange={(e) => update("description", e.target.value)} placeholder="Describe the actual product..."/></label>
          </div>
          <div className="admin-section"><div className="admin-section-heading"><h3>Pack options & prices</h3><button type="button" onClick={() => update("variants", [...selected.variants, { id: `option-${crypto.randomUUID().slice(0, 8)}`, label: "", price: 0 }])}><Plus size={16}/> Add option</button></div><p className="admin-help">Each row is a pack choice on the product page. Prices are in INR.</p>
            {selected.variants.map((variant, i) => <div className="admin-variant" key={variant.id}>
              <label>Pack name<input required value={variant.label} onChange={(e) => editVariant(i, "label", e.target.value)} placeholder="Pack of 2"/></label>
              <label>Price (₹)<input required min="0" step="0.01" type="number" value={variant.price} onChange={(e) => editVariant(i, "price", Number(e.target.value))}/></label>
              <button type="button" disabled={selected.variants.length === 1} aria-label="Remove pack" onClick={() => update("variants", selected.variants.filter((_, index) => index !== i))}><X size={19}/></button>
            </div>)}
          </div>
          <div className="admin-section"><h3>Photos & video</h3><p className="admin-help">Upload the cover first. Supported: JPG, PNG, WebP, AVIF, MP4 and WebM (maximum 20 MB each). Once uploaded, click Save product.</p>
            <div className="admin-media-preview">{selected.image ? <img src={selected.image} alt="Cover preview"/> : <div><ImagePlus size={40}/><span>No cover image yet</span></div>}</div>
            <div className="admin-upload-controls">
              <label className="admin-file"><UploadCloud size={17}/>{busy ? "Uploading..." : "Upload cover"}<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={(e) => void uploadFiles(e, "cover")}/></label>
              <label className="admin-file"><ImagePlus size={17}/> Add gallery photos<input disabled={busy} type="file" multiple accept="image/png,image/jpeg,image/webp,image/avif" onChange={(e) => void uploadFiles(e, "gallery")}/></label>
              <label className="admin-file"><UploadCloud size={17}/> Upload video<input disabled={busy} type="file" accept="video/mp4,video/webm" onChange={(e) => void uploadFiles(e, "video")}/></label>
            </div>
            {selected.images.length > 0 && <div className="admin-gallery-previews">{selected.images.map((url, i) => <div key={`${url}-${i}`}><img src={url} alt={`Gallery ${i + 1}`}/><button type="button" aria-label="Remove image from gallery" onClick={() => update("images", selected.images.filter((_, idx) => idx !== i))}><X size={16}/></button></div>)}</div>}
            {selected.video && <div className="admin-video-row"><a href={selected.video} target="_blank" rel="noopener noreferrer">View uploaded video</a><button type="button" onClick={() => update("video", null)}>Remove video from listing</button></div>}
          </div>
          <div className="admin-section"><h3>Visibility & availability</h3><div className="admin-form-grid">
            <label className="admin-field">Availability<select value={selected.availability} onChange={(e) => update("availability", e.target.value as Availability)}><option value="enquire">Confirm on WhatsApp</option><option value="in_stock">In stock</option><option value="made_to_order">Made to order</option><option value="sold_out">Sold out</option></select></label>
            <label className="admin-field">Display order<input type="number" value={selected.position} onChange={(e) => update("position", Number(e.target.value))}/></label>
          </div>
          <label className="admin-checkbox"><input type="checkbox" checked={selected.featured} onChange={(e) => update("featured", e.target.checked)}/> Featured on homepage</label>
          <label className="admin-checkbox"><input type="checkbox" checked={selected.published} onChange={(e) => update("published", e.target.checked)}/> Publish on website (uncheck to hide from customers)</label></div>
          <div className="admin-editor-actions"><button type="submit" disabled={busy} className="button button-dark"><Save size={17}/>{busy ? "Saving..." : "Save product"}</button></div>
        </form>}
    </div>
  </section>;
}
