"use client";
import { createContext, useContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { track } from "@/lib/events";
import { supabase } from "@/lib/supabase";
import { availablePack, getVariant, type Product } from "@/lib/catalog";

export type CartLine = { id: string; variantId: string; quantity: number };
type ProductsContextValue = {
  products: Product[];
  loading: boolean;
  error: string;
  refreshProducts: () => Promise<void>;
};
type CartContextValue = {
  lines: CartLine[];
  count: number;
  total: number;
  add: (id: string, amount?: number, variantId?: string) => void;
  setQuantity: (id: string, variantId: string, quantity: number) => void;
  remove: (id: string, variantId: string) => void;
  clear: () => void;
};
type AuthContextValue = { user: User | null; checking: boolean };
const ProductsContext = createContext<ProductsContextValue | undefined>(undefined);
const CartContext = createContext<CartContextValue | undefined>(undefined);
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function Providers({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(!!supabase);

  const refreshProducts = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured.");
      setLoading(false);
      return;
    }
    const { data, error: queryError } = await supabase
      .from("products")
      .select("*")
      .eq("published", true)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    if (queryError) setError(queryError.message);
    else {
      setProducts(
        ((data ?? []) as Product[]).map((p) =>
          p.variants.some(availablePack) ? p : { ...p, availability: "sold_out" },
        ),
      );
      setError("");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void refreshProducts());
  }, [refreshProducts]);
  useEffect(() => {
    const onFocus = () => {
      void refreshProducts();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshProducts]);

  // Wait for the catalog before validating saved cart lines. Never wipe localStorage before catalog loads.
  useEffect(() => {
    if (loading || error || hydrated) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("jb-cart") || "[]");
      if (Array.isArray(saved)) {
        const clean: CartLine[] = [];
        for (const item of saved) {
          if (!item || typeof item.id !== "string" || !Number.isInteger(item.quantity) || item.quantity < 1)
            continue;
          const product = products.find((p) => p.id === item.id);
          if (!product || product.availability === "sold_out" || !product.variants.length) continue;
          const variant = getVariant(
            product,
            typeof item.variantId === "string" ? item.variantId : undefined,
          );
          if (!availablePack(variant) || (item.variantId && item.variantId !== variant.id)) continue;
          const found = clean.find((line) => line.id === item.id && line.variantId === variant.id);
          if (found) found.quantity = Math.min(20, found.quantity + item.quantity);
          else clean.push({ id: item.id, variantId: variant.id, quantity: Math.min(20, item.quantity) });
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore localStorage only after validating against the published catalogue.
        setLines(clean);
      }
    } catch {
      /* Ignore invalid cart contents. */
    }
    setHydrated(true);
  }, [loading, error, hydrated, products]);
  useEffect(() => {
    if (hydrated) localStorage.setItem("jb-cart", JSON.stringify(lines));
  }, [lines, hydrated]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const auth = supabase;
    auth.auth
      .getUser()
      .then(({ data }) => {
        if (active) {
          setUser(data.user);
          setChecking(false);
        }
      })
      .catch(() => {
        if (active) setChecking(false);
      });
    const { data: listener } = auth.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user || null);
      setChecking(false);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const cart = useMemo<CartContextValue>(
    () => ({
      lines,
      count: lines.reduce((n, line) => n + line.quantity, 0),
      total: lines.reduce((sum, line) => {
        const p = products.find((product) => product.id === line.id);
        return (
          sum +
          (p?.variants.some((v) => v.id === line.variantId && availablePack(v))
            ? getVariant(p, line.variantId).price * line.quantity
            : 0)
        );
      }, 0),
      add: (id, amount = 1, variantId) => {
        track("add", id);
        setLines((old) => {
          const product = products.find((p) => p.id === id && p.availability !== "sold_out");
          if (!product || !product.variants.length) return old;
          const selected = getVariant(product, variantId);
          if (!availablePack(selected) || (variantId && variantId !== selected.id)) return old;
          const found = old.find((line) => line.id === id && line.variantId === selected.id);
          if (found)
            return old.map((line) =>
              line === found ? { ...line, quantity: Math.min(20, line.quantity + amount) } : line,
            );
          return [...old, { id, variantId: selected.id, quantity: Math.max(1, Math.min(20, amount)) }];
        });
      },
      setQuantity: (id, variantId, quantity) =>
        setLines((old) =>
          quantity <= 0
            ? old.filter((line) => line.id !== id || line.variantId !== variantId)
            : old.map((line) =>
                line.id === id && line.variantId === variantId
                  ? { ...line, quantity: Math.min(20, quantity) }
                  : line,
              ),
        ),
      remove: (id, variantId) =>
        setLines((old) => old.filter((line) => line.id !== id || line.variantId !== variantId)),
      clear: () => setLines([]),
    }),
    [lines, products],
  );
  return (
    <AuthContext.Provider value={{ user, checking }}>
      <ProductsContext.Provider value={{ products, loading, error, refreshProducts }}>
        <CartContext.Provider value={cart}>{children}</CartContext.Provider>
      </ProductsContext.Provider>
    </AuthContext.Provider>
  );
}
export function useProducts() {
  const context = useContext(ProductsContext);
  if (!context) throw new Error("useProducts must be inside Providers");
  return context;
}
export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be inside Providers");
  return context;
}
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be inside Providers");
  return context;
}
