"use client";
import Link from "next/link";
import { Plus, ArrowRight } from "lucide-react";
import { formatPrice, getVariant, type Product } from "@/lib/catalog";
import { availability } from "@/lib/discovery";
import { useCart } from "./Providers";
import { useBag } from "./Bag";
import { ArchPhoto, Rosette } from "./atelier/Ornaments";
import { useProductReveal } from "./atelier/useAtelierMotion";

export function ProductGrid({ products }: { products: Product[] }) {
  const ref = useProductReveal(products.map((p) => p.id).join("|"));
  return (
    <div ref={ref} className="mat-products">
      {products.map((p) => (
        <ProductCard product={p} key={p.id} />
      ))}
    </div>
  );
}
export function ProductCard({ product: p }: { product: Product }) {
  const { add } = useCart();
  const openBag = useBag();
  const href = "/shop/" + p.slug;
  const multiple = p.variants.length > 1;
  const sold = p.availability === "sold_out";
  const pack = getVariant(p);
  return (
    <article className="mat-product">
      <div className="mat-product-arch">
        <Link href={href} aria-label={"View " + p.name}>
          <ArchPhoto src={p.image} alt={p.specs?.["Cover alt"] || p.name} />
        </Link>
        {sold ? (
          <span className="mat-badge">Sold out</span>
        ) : multiple ? (
          <Link className="mat-quick" aria-label={"Choose a pack for " + p.name} href={href}>
            <span className="mat-quick-long">Choose pack</span>
            <span className="mat-quick-short">Packs</span>
            <ArrowRight size={15} />
          </Link>
        ) : (
          <button
            className="mat-quick"
            disabled={!pack}
            aria-label={"Add " + p.name + " to bag"}
            onClick={() => {
              add(p.id, 1, pack.id);
              openBag();
            }}
          >
            <Plus size={15} />
            <span className="mat-quick-long">Add to bag</span>
            <span className="mat-quick-short">Add</span>
          </button>
        )}
      </div>
      <Rosette size={16} className="mat-product-rosette" />
      <h3>
        <Link href={href}>{p.name}</Link>
      </h3>
      {(p.specs?.["Short description"] || p.notes) && (
        <p className="mat-product-note">{p.specs?.["Short description"] || p.notes}</p>
      )}
      <p className="mat-product-price">
        {multiple ? "From " : ""}
        {formatPrice(p.price)}
      </p>
      <p className="jb-pack">
        {multiple ? p.variants.length + " options" : pack?.label}
        <span>{availability[p.availability]}</span>
      </p>
    </article>
  );
}
