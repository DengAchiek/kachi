import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type ShopperContextValue = {
  wishlist: string[];
  recent: string[];
  compare: string[];
  isSaved: (slug: string) => boolean;
  isCompared: (slug: string) => boolean;
  toggleSaved: (slug: string) => void;
  toggleCompared: (slug: string) => void;
  recordRecentlyViewed: (slug: string) => void;
};

const ShopperContext = createContext<ShopperContextValue | null>(null);
const WISHLIST_KEY = 'kachi-wishlist';
const RECENT_KEY = 'kachi-recently-viewed';
const COMPARE_KEY = 'kachi-product-compare';

function readSlugs(key: string, limit: number): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value) ? [...new Set(value.filter((slug): slug is string => typeof slug === 'string' && /^[a-z0-9-]{1,100}$/.test(slug)))].slice(0, limit) : [];
  } catch { return []; }
}

export function ShopperProvider({ children }: { children: ReactNode }) {
  const [wishlist, setWishlist] = useState<string[]>(() => readSlugs(WISHLIST_KEY, 200));
  const [recent, setRecent] = useState<string[]>(() => readSlugs(RECENT_KEY, 8));
  const [compare, setCompare] = useState<string[]>(() => readSlugs(COMPARE_KEY, 4));

  useEffect(() => {
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist)); } catch { /* Keep the current session usable when storage is unavailable. */ }
  }, [wishlist]);

  useEffect(() => {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch { /* Keep the current session usable when storage is unavailable. */ }
  }, [recent]);

  useEffect(() => {
    try { localStorage.setItem(COMPARE_KEY, JSON.stringify(compare)); } catch { /* Keep the current session usable when storage is unavailable. */ }
  }, [compare]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === WISHLIST_KEY) setWishlist(readSlugs(WISHLIST_KEY, 200));
      if (event.key === RECENT_KEY) setRecent(readSlugs(RECENT_KEY, 8));
      if (event.key === COMPARE_KEY) setCompare(readSlugs(COMPARE_KEY, 4));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggleSaved = useCallback((slug: string) => {
    setWishlist((current) => current.includes(slug) ? current.filter((entry) => entry !== slug) : [slug, ...current].slice(0, 200));
  }, []);

  const toggleCompared = useCallback((slug: string) => {
    setCompare((current) => current.includes(slug) ? current.filter((entry) => entry !== slug) : current.length < 4 ? [...current, slug] : current);
  }, []);

  const recordRecentlyViewed = useCallback((slug: string) => {
    setRecent((current) => [slug, ...current.filter((entry) => entry !== slug)].slice(0, 8));
  }, []);

  const value = useMemo(() => ({ wishlist, recent, compare, isSaved: (slug: string) => wishlist.includes(slug), isCompared: (slug: string) => compare.includes(slug), toggleSaved, toggleCompared, recordRecentlyViewed }), [wishlist, recent, compare, toggleSaved, toggleCompared, recordRecentlyViewed]);
  return <ShopperContext.Provider value={value}>{children}</ShopperContext.Provider>;
}

export function useShopper() {
  const context = useContext(ShopperContext);
  if (!context) throw new Error('useShopper must be used inside ShopperProvider');
  return context;
}
