import { Heart, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import Seo from '../components/Seo';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';

export default function WishlistPage() {
  const { products } = useCatalog();
  const { wishlist, toggleSaved } = useShopper();
  const saved = wishlist.map((slug) => products.find((product) => product.slug === slug && product.published)).filter((product) => product !== undefined);

  return <main className="wrap max-w-6xl py-8 sm:py-12">
    <Seo title="Saved finds | KACHI" description="Your saved KACHI products." />
    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Your KACHI edit</p>
    <div className="mt-2 flex flex-wrap items-end justify-between gap-3"><div><h1 className="font-heading text-3xl font-semibold tracking-tight text-[#211f1a] sm:text-4xl">Saved finds</h1><p className="mt-2 text-sm text-[#77736b]">Keep products you’re considering in one place on this device.</p></div>{saved.length > 0 && <button type="button" onClick={() => saved.forEach((product) => toggleSaved(product.slug))} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ded9ce] bg-white px-4 text-xs font-semibold text-[#625d52] hover:bg-[#faf8f3]"><Trash2 size={14} />Clear saved finds</button>}</div>
    {saved.length ? <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">{saved.map((product) => <ProductCard key={product.slug} p={product} />)}</div> : <section className="mt-8 rounded-3xl border border-dashed border-[#d9d3c6] bg-[#f8f6f1] px-6 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><Heart size={21} /></span><h2 className="mt-4 font-heading text-xl font-semibold text-[#28261f]">Nothing saved yet</h2><p className="mt-2 text-sm text-[#77736b]">Tap the heart on any product to save it for later.</p><Link to="/shop" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white">Explore products</Link></section>}
  </main>;
}
