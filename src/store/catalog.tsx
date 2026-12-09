import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { categories as seedCategories, products as seedProducts, Category, Product } from '../data/products';

export type StoreSettings = {
  currency: string; announcement: string; contactEmail: string; taxRatePercent: number;
  shipping: { configured: boolean; flatRate: number; freeShippingMinimum: number; zones: { name: string; countries: string[]; rate: number }[] };
  returnsPolicy: string; socialLinks: { instagram: string; pinterest: string; youtube: string };
  homepage: { heroTitle: string; heroSubtitle: string; heroImage?: string | null; heroVideo?: string | null; primaryLabel: string; primaryUrl: string; secondaryLabel: string; secondaryUrl: string; featuredCategories: string[] };
};
export type Promotion = { id: string; code: string; kind: 'percent' | 'fixed'; value: number; minSubtotal: number; startsAt: string; endsAt: string; active: boolean; description: string; uses: number };
type CatalogOverride = Omit<Partial<Product>, 'image' | 'video'> & { image?: string | null; video?: string | null };
type CatalogContextValue = { products: Product[]; categories: Category[]; settings: StoreSettings; promotions: Promotion[]; refresh: () => Promise<void> };
const CatalogContext = createContext<CatalogContextValue | null>(null);

const defaultSettings: StoreSettings = {
  currency: 'USD', announcement: 'Delivery estimates are shown per destination once shipping rates are configured.', contactEmail: 'support@example.com', taxRatePercent: 0,
  shipping: { configured: false, flatRate: 0, freeShippingMinimum: 0, zones: [] }, returnsPolicy: 'Return eligibility follows the store returns policy, to be published before launch.',
  socialLinks: { instagram: '', pinterest: '', youtube: '' },
  homepage: { heroTitle: 'Live Smart. Choose Better.', heroSubtitle: 'Everyday essentials for your home, self-care routine, pets and travels.', heroImage: null, heroVideo: null, primaryLabel: 'Shop all finds', primaryUrl: '/shop', secondaryLabel: 'Browse collections', secondaryUrl: '#collections', featuredCategories: ['beauty-personal-care', 'pet-essentials', 'home-kitchen'] },
};

function applyOverrides(source: Product[], overrides: Record<string, CatalogOverride>): Product[] {
  return source.map((product) => {
    const override = overrides[product.slug];
    if (!override) return product;
    const { image, video, ...fields } = override;
    const verifiedPrice = Number(override.price ?? product.price);
    const inventoryQty = override.inventoryQty ?? product.inventoryQty;
    return {
      ...product,
      ...fields,
      priceVerified: Number.isFinite(verifiedPrice) && verifiedPrice > 0 && (inventoryQty === undefined ? Boolean(product.priceVerified) : Number.isInteger(Number(inventoryQty)) && Number(inventoryQty) >= 0),
      image: image === null ? undefined : (image ?? product.image),
      video: video === null ? undefined : (video ?? product.video),
    };
  });
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState(seedProducts);
  const [categories, setCategories] = useState<Category[]>(seedCategories);
  const [settings, setSettings] = useState(defaultSettings);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const refresh = useCallback(async () => {
    const [catalogResult, contentResult, storefrontResult] = await Promise.allSettled([
      fetch('/api/catalog-overrides', { cache: 'no-store' }),
      fetch('/api/catalog-content', { cache: 'no-store' }),
      fetch('/api/storefront', { cache: 'no-store' }),
    ]);
    let overrides: Record<string, CatalogOverride> = {};
    let customProducts: Product[] = [];
    if (catalogResult.status === 'fulfilled' && catalogResult.value.ok) {
      overrides = await catalogResult.value.json() as Record<string, CatalogOverride>;
    }
    if (contentResult.status === 'fulfilled' && contentResult.value.ok) {
      const content = await contentResult.value.json() as { categories?: Category[]; products?: Product[] };
      const nextCategories = Array.isArray(content.categories) ? content.categories : [];
      customProducts = Array.isArray(content.products) ? content.products : [];
      setCategories([...seedCategories, ...nextCategories.filter((category) => !seedCategories.some((seed) => seed.slug === category.slug))]);
    }
    const baseProducts = [...seedProducts, ...customProducts.filter((product) => !seedProducts.some((seed) => seed.slug === product.slug))];
    setProducts(applyOverrides(baseProducts, overrides));
    if (storefrontResult.status === 'fulfilled' && storefrontResult.value.ok) {
      const data = await storefrontResult.value.json() as { settings?: Partial<StoreSettings>; promotions?: Promotion[] };
      setSettings((current) => ({ ...current, ...data.settings, homepage: { ...current.homepage, ...data.settings?.homepage }, shipping: { ...current.shipping, ...data.settings?.shipping }, socialLinks: { ...current.socialLinks, ...data.settings?.socialLinks } }));
      setPromotions(Array.isArray(data.promotions) ? data.promotions : []);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  const value = useMemo(() => ({ products, categories, settings, promotions, refresh }), [products, categories, settings, promotions, refresh]);
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('useCatalog must be used inside CatalogProvider');
  return context;
}
