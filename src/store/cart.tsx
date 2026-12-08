import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useCatalog } from './catalog';
import { recordAddToBag } from '../lib/analytics';
export type CartLine = { slug: string; variant: string; qty: number };
type Ctx = { lines: CartLine[]; count: number; subtotal: number; add: (slug: string, variant: string, qty?: number) => void; setQty: (slug: string, variant: string, qty: number) => void; remove: (slug: string, variant: string) => void };
const C = createContext<Ctx | null>(null);
const KEY = 'kachi-cart';
export function CartProvider({ children }: { children: ReactNode }) {
  const { products } = useCatalog();
  const [lines, setLines] = useState<CartLine[]>(() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* storage unavailable */ } }, [lines]);
  const value = useMemo<Ctx>(() => ({
    lines,
    count: lines.reduce((s, l) => s + l.qty, 0),
    // Display only. The backend must recompute prices server-side (Phase 2).
    subtotal: lines.reduce((s, l) => s + (products.find((product) => product.slug === l.slug)?.price ?? 0) * l.qty, 0),
    add: (slug, variant, qty = 1) => { recordAddToBag(slug); setLines((ls) => ls.some((l) => l.slug === slug && l.variant === variant) ? ls.map((l) => l.slug === slug && l.variant === variant ? { ...l, qty: l.qty + qty } : l) : [...ls, { slug, variant, qty }]); },
    setQty: (slug, variant, qty) => setLines((ls) => ls.map((l) => l.slug === slug && l.variant === variant ? { ...l, qty } : l).filter((l) => l.qty > 0)),
    remove: (slug, variant) => setLines((ls) => ls.filter((l) => !(l.slug === slug && l.variant === variant))),
  }), [lines, products]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useCart = () => { const c = useContext(C); if (!c) throw new Error('useCart outside CartProvider'); return c; };
