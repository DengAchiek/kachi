import { GitCompareArrows, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import CategoryArtwork from './CategoryArtwork';
import { Product } from '../data/products';
import { fmt } from '../lib/format';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';
export function ProductImage({ p, className = '', loading = 'lazy', compact = false }: { p: Product; className?: string; loading?: 'eager' | 'lazy'; compact?: boolean }) {
  const { categories } = useCatalog();
  const category = categories.find((c) => c.slug === p.category);
  const image = p.image ?? p.images?.[0];
  if (image) return <img src={image} alt={p.imageAlt} loading={loading} decoding="async" className={`object-cover ${className}`} />;
  return <div role="img" aria-label={`Illustrated preview for ${p.name}`} className={`relative grid place-items-center overflow-hidden text-ink ${className}`} style={{ background: `radial-gradient(circle at 74% 24%, #ffffff99, transparent 27%), linear-gradient(145deg, ${category?.color ?? '#ddd'}, #f5f2ec)` }}>
    <span className="absolute -right-8 -top-10 size-44 rounded-full border border-white/45" />
    <span className="absolute -right-3 -top-5 size-32 rounded-full border border-white/35" />
    <span className={`relative grid place-items-center border border-white/70 bg-white/55 shadow-[0_16px_40px_-24px_rgba(30,24,15,0.55)] backdrop-blur-sm transition duration-300 group-hover:-translate-y-1 group-hover:rotate-[-4deg] ${compact ? 'size-12 rounded-xl sm:size-16 sm:rounded-2xl' : 'size-24 rounded-[2rem]'}`}>
      <CategoryArtwork category={p.category} size={compact ? 26 : 42} className="text-[#353127]" />
    </span>
    {!compact && <span className="absolute bottom-4 left-4 rounded-full border border-white/60 bg-white/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4b463c]">{category?.name ?? 'KACHI find'}</span>}
  </div>;
}
export default function ProductCard({ p }: { p: Product }) {
  const { settings, categories } = useCatalog();
  const { isSaved, isCompared, toggleSaved, toggleCompared, compare } = useShopper();
  const saved = isSaved(p.slug);
  const compared = isCompared(p.slug);
  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#eae7df] bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-[#d7c8a4] hover:shadow-md motion-reduce:transition-none">
      <div className="relative overflow-hidden">
        <Link to={`/product/${p.slug}`} aria-label={`View ${p.name}`} className="relative block overflow-hidden">
          <ProductImage p={p} compact className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transition-none" />
          {p.priceVerified && (!p.inStock || p.inventoryQty === 0) ? <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-1 text-[9px] font-semibold text-[#48443d]">Sold out</span> : p.featured && <span className="absolute bottom-2 left-2 rounded-full bg-[#171612]/90 px-2 py-1 text-[9px] font-semibold text-[#f4dfae]">KACHI pick</span>}
        </Link>
        <div className="absolute right-2 top-2 flex gap-1">
          <button type="button" aria-label={saved ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`} aria-pressed={saved} onClick={() => toggleSaved(p.slug)} className={`grid size-9 place-items-center rounded-full border shadow-sm transition ${saved ? 'border-[#c9a969] bg-[#fff9e9] text-[#816b3e]' : 'border-white/80 bg-white/90 text-[#5a554b] hover:bg-white hover:text-[#816b3e]'}`}><Heart size={16} fill={saved ? 'currentColor' : 'none'} /></button>
          <button type="button" aria-label={compared ? `Remove ${p.name} from comparison` : `Compare ${p.name}`} aria-pressed={compared} disabled={!compared && compare.length >= 4} onClick={() => toggleCompared(p.slug)} className={`grid size-9 place-items-center rounded-full border shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${compared ? 'border-[#c9a969] bg-[#fff9e9] text-[#816b3e]' : 'border-white/80 bg-white/90 text-[#5a554b] hover:bg-white hover:text-[#816b3e]'}`}><GitCompareArrows size={15} /></button>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <p className="mb-1 truncate text-[9px] font-semibold uppercase tracking-[0.1em] text-[#80765f]">{categories.find((c) => c.slug === p.category)?.name}</p>
        <h3 className="line-clamp-2 text-sm font-bold leading-snug"><Link to={`/product/${p.slug}`} className="transition-colors hover:text-[#866b39]">{p.name}</Link></h3>
        <div className="mt-auto pt-2">
          <p className="text-sm font-bold text-[#211f1a]">{p.priceVerified ? fmt(p.price, settings.currency) : 'Price coming soon'}</p>
          {p.priceVerified && p.compareAt && p.compareAt > p.price && <p className="text-xs text-slate line-through">{fmt(p.compareAt, settings.currency)}</p>}
          {p.priceVerified && p.inventoryQty !== undefined && p.inventoryQty > 0 && p.inventoryQty <= 5 && <p className="mt-1 text-[10px] font-semibold text-amber-800">Only {p.inventoryQty} left</p>}
        </div>
      </div>
    </article>
  );
}
