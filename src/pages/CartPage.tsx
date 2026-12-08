import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { ProductImage } from '../components/ProductCard';
import { useCart } from '../store/cart';
import { useCatalog } from '../store/catalog';
import { fmt } from '../lib/format';
export default function CartPage() {
  const { lines, subtotal, setQty, remove } = useCart();
  const { products, settings } = useCatalog();
  const pricingReady = lines.every((line) => products.find((product) => product.slug === line.slug)?.priceVerified === true);
  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <Seo title="Your bag | KACHI" description="Review the items in your bag." />
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Your KACHI edit</p>
      <h1 className="font-heading text-3xl font-semibold tracking-tight text-[#211f1a] sm:text-4xl">Your bag <span className="ml-2 align-middle text-base font-normal text-[#8a857a]">({lines.reduce((sum, line) => sum + line.qty, 0)})</span></h1>
      {!lines.length ? <div className="mt-8 rounded-3xl border border-[#ece8df] bg-[#f7f5f0] px-6 py-14 text-center"><p className="font-heading text-xl font-semibold text-[#28261f]">Your bag is waiting for a good find.</p><p className="mt-2 text-sm text-[#77736b]">Browse the collection and add something useful to your day.</p><Link to="/shop" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[#1d1c18] px-6 text-sm font-semibold text-white transition hover:bg-[#3a3529]">Browse the shop</Link></div> : (<>
        <ul className="mt-7 divide-y divide-[#ebe7de] overflow-hidden rounded-3xl border border-[#ece8df] bg-white px-4 sm:px-6">{lines.map((l) => { const p = products.find((product) => product.slug === l.slug); if (!p) return null; return (
          <li key={l.slug + l.variant} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4"><Link to={`/product/${p.slug}`} aria-label={`View ${p.name}`} className="w-20 shrink-0 overflow-hidden rounded-xl border border-[#ece8df]"><ProductImage p={p} className="aspect-square w-full" /></Link><div className="min-w-0"><Link to={`/product/${p.slug}`} className="font-semibold leading-snug text-[#28261f] hover:underline">{p.name}</Link><p className="mt-1 text-xs text-[#77736b]">{l.variant}</p><p className="mt-2 text-sm font-semibold text-[#49453a]">{p.priceVerified ? fmt(p.price, settings.currency) : 'Price pending'}</p></div></div>
            <div className="flex items-center justify-between gap-3 pl-24 sm:justify-end sm:pl-0"><label className="flex items-center gap-2 text-xs text-[#77736b]"><span>Qty</span><input type="number" min={1} max={20} value={l.qty} onChange={(e) => setQty(l.slug, l.variant, Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="h-10 w-16 rounded-lg border border-[#ded9ce] px-2 text-center text-sm text-[#27251f] outline-none focus:border-[#a48a55]" /></label>
              <span className="min-w-20 text-right text-sm font-bold text-[#28261f]">{p.priceVerified ? fmt(p.price * l.qty, settings.currency) : '—'}</span><button type="button" onClick={() => remove(l.slug, l.variant)} className="min-h-10 rounded-lg px-2 text-xs font-medium text-[#77736b] underline underline-offset-4 hover:text-red-700">Remove</button></div></li>); })}</ul>
        <div className="mt-5 rounded-3xl border border-[#ece8df] bg-[#f7f5f0] p-5 sm:p-7">
          <p className="flex justify-between text-base font-semibold text-[#28261f]"><span>Subtotal</span><span>{pricingReady ? fmt(subtotal, settings.currency) : 'Waiting for confirmed prices'}</span></p>
          <p className="mt-2 text-xs leading-relaxed text-[#77736b]">Shipping, tax, and available discount codes are calculated from your delivery address at checkout.</p>
          {!pricingReady && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">Some items still need confirmed prices and stock. Remove them from your bag or check back later.</p>}
          <Link aria-disabled={!pricingReady} to={pricingReady ? "/checkout" : "/cart"} className={`mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-full px-6 text-sm font-semibold transition ${pricingReady ? "bg-[#1d1c18] text-white hover:bg-[#3a3529]" : "cursor-not-allowed bg-[#d5d1c7] text-[#77736b]"}`}>{pricingReady ? "Continue to checkout" : "Prices being confirmed"}</Link>
          <div className="mt-4 text-center"><Link to="/shop" className="text-xs font-semibold text-[#5d5035] underline decoration-[#cdbb91] underline-offset-4 hover:text-black">Continue shopping</Link></div>
        </div></>)}
    </div>
  );
}
