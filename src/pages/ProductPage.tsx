import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Star } from 'lucide-react';
import { FormEvent } from 'react';
import Seo from '../components/Seo';
import ProductCard, { ProductImage } from '../components/ProductCard';
import { useCatalog } from '../store/catalog';
import { useCart } from '../store/cart';
import { useShopper } from '../store/shopper';
import { fmt, SITE_URL } from '../lib/format';
import NotFound from './NotFound';
export default function ProductPage() {
  const { slug } = useParams();
  const { products, categories, settings } = useCatalog();
  const p = products.find((product) => product.slug === slug && product.published);
  const { add } = useCart();
  const { recordRecentlyViewed } = useShopper();
  const [variant, setVariant] = useState(''), [qty, setQty] = useState(1), [added, setAdded] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [reviews, setReviews] = useState<{ id: string; rating: number; comment: string; createdAt: number; verifiedPurchase: boolean }[]>([]);
  const [reviewSummary, setReviewSummary] = useState<{ count: number; average: number | null }>({ count: 0, average: null });
  const [customerSignedIn, setCustomerSignedIn] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  useEffect(() => { if (p) recordRecentlyViewed(p.slug); }, [p?.slug, recordRecentlyViewed]);
  useEffect(() => { setImageIndex(0); }, [p?.slug]);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.allSettled([
      fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' }).then((response) => response.ok ? response.json() : null),
      fetch('/api/auth/session', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null),
    ]).then(([reviewResult, sessionResult]) => {
      if (!active) return;
      if (reviewResult.status === 'fulfilled' && reviewResult.value) {
        setReviews(reviewResult.value.reviews ?? []);
        setReviewSummary(reviewResult.value.summary ?? { count: 0, average: null });
      }
      if (sessionResult.status === 'fulfilled') setCustomerSignedIn(sessionResult.value?.authenticated && sessionResult.value?.user?.role === 'customer');
    });
    return () => { active = false; };
  }, [slug]);
  if (!p) return <NotFound />;
  const purchasable = p.priceVerified === true && p.published && p.inStock && (p.inventoryQty === undefined || p.inventoryQty > 0);
  const v = variant || p.variants[0], cat = categories.find((category) => category.slug === p.category);
  const parentCategory = categories.find((category) => category.slug === cat?.parentSlug);
  const gallery = [...new Set([p.image, ...(p.images ?? [])].filter((image): image is string => Boolean(image)))];
  const displayProduct = gallery[imageIndex] ? { ...p, image: gallery[imageIndex] } : p;
  const changeQty = (delta: number) => setQty((current) => Math.max(1, Math.min(20, current + delta)));
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.short, sku: p.sku, ...(reviewSummary.count && reviewSummary.average ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: reviewSummary.average, reviewCount: reviewSummary.count } } : {}), ...(p.priceVerified ? { offers: { '@type': 'Offer', url: `${SITE_URL}/product/${p.slug}`, price: p.price.toFixed(2), priceCurrency: settings.currency, availability: purchasable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } } : {}) };
  const related = products.filter((r) => r.category === p.category && r.slug !== p.slug).slice(0, 3);
  async function submitReview(event: FormEvent) {
    event.preventDefault();
    setReviewBusy(true);
    setReviewMessage('');
    try {
      const response = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productSlug: slug ?? '', rating: reviewRating, comment: reviewComment }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not submit your review.');
      setReviewComment('');
      setReviewMessage('Thanks. Your review is saved and will appear after admin approval.');
    } catch (error) { setReviewMessage(error instanceof Error ? error.message : 'Could not submit your review.'); }
    finally { setReviewBusy(false); }
  }
  return (
    <div className="wrap max-w-6xl py-8 sm:py-12">
      <Seo title={p.seoTitle} description={p.seoDescription} jsonLd={ld} />
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#77736b] sm:mb-8 sm:text-sm"><Link to="/shop" className="inline-flex items-center gap-1.5 transition hover:text-black"><ArrowLeft size={14} />Shop</Link>{parentCategory && <><span aria-hidden="true">/</span><Link to={`/collections/${parentCategory.slug}`} className="transition hover:text-black">{parentCategory.name}</Link></>}{cat && <><span aria-hidden="true">/</span><Link to={`/collections/${cat.slug}`} className="transition hover:text-black">{cat.name}</Link></>}</nav>
      <div className="grid items-start gap-7 md:grid-cols-[1.08fr_.92fr] md:gap-10 lg:gap-14">
        <div className="rounded-[1.75rem] border border-[#ece8df] bg-[#f5f2ec] p-3 shadow-[0_16px_48px_-42px_rgba(25,22,15,0.35)] sm:rounded-[2rem] sm:p-5">
          <ProductImage p={displayProduct} loading="eager" className="aspect-square w-full rounded-[1.25rem] sm:rounded-[1.5rem]" />
          {gallery.length > 1 && <div className="mt-3 grid grid-cols-5 gap-2">{gallery.map((image, index) => <button key={image} type="button" aria-label={`View product image ${index + 1}`} aria-pressed={imageIndex === index} onClick={() => setImageIndex(index)} className={`overflow-hidden rounded-xl border-2 bg-white transition ${imageIndex === index ? 'border-[#a48a55]' : 'border-transparent hover:border-[#d9d1bf]'}`}><img src={image} alt={`${p.imageAlt} ${index + 1}`} loading="lazy" decoding="async" className="aspect-square w-full object-cover" /></button>)}</div>}
          {p.video && <video src={p.video} controls preload="metadata" aria-label={p.name + ' product video'} className="mt-4 aspect-video w-full rounded-2xl bg-black" />}
          <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-4 text-[10px] font-medium uppercase tracking-[0.13em] text-[#817966] sm:px-3 sm:text-[11px]"><span>{cat?.name}</span><span>KACHI / {p.sku}</span></div>
        </div>
        <div className="md:sticky md:top-24">
          <span className="inline-flex rounded-full bg-[#f2ede1] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#746342]">{cat?.name}</span>
          <h1 className="mt-4 font-heading text-3xl font-semibold leading-tight tracking-[-0.04em] text-[#1e1c18] sm:text-4xl">{p.name}</h1>
          <a href="#customer-reviews" className="mt-2 inline-flex items-center gap-2 text-xs text-[#6e695e] hover:text-[#5d5035]">{reviewSummary.count ? <><span className="inline-flex items-center gap-1 text-[#9c7c36]"><Star size={14} fill="currentColor" />{reviewSummary.average}</span><span>({reviewSummary.count} verified {reviewSummary.count === 1 ? 'review' : 'reviews'})</span></> : <span>No customer reviews yet</span>}</a>
          <p className="mt-3 text-sm leading-relaxed text-[#6f6b62]">{p.short}</p>
          <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-[#ebe7de] pb-5">
            <p className="font-heading text-3xl font-semibold tracking-tight text-[#201e19]">{p.priceVerified ? fmt(p.price, settings.currency) : 'Price coming soon'}</p>
            {p.priceVerified && p.compareAt && p.compareAt > p.price && <span className="rounded-full bg-[#f5ece0] px-2.5 py-1 text-[10px] font-semibold text-[#80522f]">Save {fmt(p.compareAt - p.price, settings.currency)}</span>}
            <span className="text-xs text-[#969084]">SKU {p.sku}</span>
          </div>
          {p.variants.length > 1 && <label className="mt-5 block text-xs font-semibold text-[#49463f]">Choose an option<select value={v} onChange={(e) => setVariant(e.target.value)} className="mt-2 block min-h-12 w-full rounded-xl border border-[#ded9ce] bg-white px-4 text-sm font-normal text-[#27251f] focus:border-[#a48a55] focus:outline-none focus:ring-2 focus:ring-[#d6b779]/30">{p.variants.map((x) => <option key={x}>{x}</option>)}</select></label>}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <div><span className="mb-2 block text-xs font-semibold text-[#49463f]">Quantity</span><div className="flex h-12 items-center rounded-xl border border-[#ded9ce] bg-white">
              <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => changeQty(-1)} className="grid size-11 place-items-center rounded-l-xl text-[#4d493f] transition hover:bg-[#f5f2ec] disabled:cursor-not-allowed disabled:opacity-40"><Minus size={15} /></button>
              <input aria-label="Quantity" type="number" min={1} max={20} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="h-full w-10 border-0 bg-transparent p-0 text-center text-sm font-semibold text-[#24221d] outline-none focus:ring-0" />
              <button type="button" aria-label="Increase quantity" disabled={qty >= 20} onClick={() => changeQty(1)} className="grid size-11 place-items-center rounded-r-xl text-[#4d493f] transition hover:bg-[#f5f2ec] disabled:cursor-not-allowed disabled:opacity-40"><Plus size={15} /></button>
            </div></div>
            <p className="mt-5 text-xs text-[#716d63]">{!p.priceVerified ? 'Availability and price are being confirmed' : purchasable ? p.inventoryQty !== undefined && p.inventoryQty <= 5 ? `Only ${p.inventoryQty} available` : 'Available to add to your bag' : 'Currently unavailable'}</p>
          </div>
          <button disabled={!purchasable} onClick={() => { add(p.slug, v, qty); setAdded(true); setTimeout(() => setAdded(false), 1800); }} className="mt-5 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-[#1d1c18] px-6 text-sm font-semibold text-white shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-[#3a3529] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a45f] disabled:cursor-not-allowed disabled:opacity-50">{purchasable ? (added ? 'Added to bag' : `Add to bag · ${fmt(p.price * qty, settings.currency)}`) : p.priceVerified ? 'Currently unavailable' : 'Available soon'}</button>
          <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-xs font-medium text-[#6d633f]">{added ? `${qty} ${qty === 1 ? 'item' : 'items'} added to your bag.` : ''}</p>
          {!p.priceVerified && <p className="mt-1 text-center text-[10px] leading-relaxed text-[#898478]">This item will be available after its price and stock are confirmed.</p>}
          <div className="mt-7 border-t border-[#ebe7de] pt-2">
            <h2 className="mb-3 font-heading text-lg font-semibold text-[#26241f]">About this find</h2>
            <p className="text-sm leading-6 text-[#656158]">{p.description}</p>
            <ul className="mt-4 grid gap-2 text-sm text-[#4f4c44]">{p.features.map((f) => <li key={f} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#bb9c5b]" />{f}</li>)}</ul>
            <dl className="mt-5 grid grid-cols-2 gap-2">{p.specs.map((s) => <div key={s.label} className="rounded-xl bg-[#f6f4ef] p-3"><dt className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#888274]">{s.label}</dt><dd className="mt-1 text-xs font-medium text-[#454239]">{s.value}</dd></div>)}</dl>
          </div>
          <details className="mt-6 border-t border-[#ebe7de] py-3"><summary className="cursor-pointer list-none font-semibold text-sm text-[#39372f] marker:hidden">Shipping and delivery <span className="float-right text-[#90876f]">+</span></summary><p className="mt-2 text-sm leading-6 text-[#6c685f]">{p.shipping}</p></details>
          <details className="border-t border-[#ebe7de] py-3"><summary className="cursor-pointer list-none font-semibold text-sm text-[#39372f] marker:hidden">Returns <span className="float-right text-[#90876f]">+</span></summary><p className="mt-2 text-sm leading-6 text-[#6c685f]">{p.returns}</p></details>
          <details className="border-y border-[#ebe7de] py-3"><summary className="cursor-pointer list-none font-semibold text-sm text-[#39372f] marker:hidden">Have a question? <span className="float-right text-[#90876f]">+</span></summary><p className="mt-2 text-sm leading-6 text-[#6c685f]">Not sure this fits your needs? Email support before ordering and we will check the supplier details for you.</p></details>
        </div>
      </div>
      <section id="customer-reviews" className="mt-14 border-t border-[#ebe7de] pt-10 sm:mt-16 sm:pt-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Verified customers</p><h2 className="font-heading text-2xl font-semibold text-[#25231e]">Customer reviews</h2></div>{reviewSummary.count > 0 && <p className="flex items-center gap-2 text-sm font-semibold text-[#4b463c]"><Star size={16} fill="currentColor" className="text-[#9c7c36]" />{reviewSummary.average} <span className="text-xs font-normal text-[#858075]">from {reviewSummary.count} reviews</span></p>}</div>
        <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
          <div className="rounded-2xl border border-[#e9e4d9] bg-[#f8f6f1] p-5">
            <h3 className="text-sm font-semibold text-[#343129]">Write a review</h3>
            {!customerSignedIn ? <p className="mt-2 text-xs leading-relaxed text-[#77736b]">Reviews are open to customers with a confirmed purchase. <Link to={`/account?next=${encodeURIComponent(`/product/${p.slug}#customer-reviews`)}`} className="font-semibold text-[#5d5035] underline underline-offset-4">Sign in</Link> to continue.</p> : <form onSubmit={submitReview} className="mt-3"><label className="block text-xs font-medium text-[#514d44]">Your rating<select value={reviewRating} onChange={(event) => setReviewRating(Number(event.target.value))} className="mt-1.5 min-h-10 w-full rounded-lg border border-[#ded9ce] bg-white px-3 text-sm">{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} out of 5 stars</option>)}</select></label><label className="mt-3 block text-xs font-medium text-[#514d44]">Your review<textarea required minLength={4} maxLength={1000} rows={4} value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} placeholder="What did you think?" className="mt-1.5 w-full rounded-lg border border-[#ded9ce] bg-white px-3 py-2 text-sm outline-none focus:border-[#a48a55]" /></label>{reviewMessage && <p role="status" className="mt-3 rounded-lg bg-white p-3 text-xs leading-relaxed text-[#625d52]">{reviewMessage}</p>}<button disabled={reviewBusy} className="mt-3 min-h-10 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white disabled:opacity-50">{reviewBusy ? 'Submitting…' : 'Submit review'}</button></form>}
          </div>
          <div className="divide-y divide-[#eeeae2] rounded-2xl border border-[#e9e4d9] bg-white px-5">
            {reviews.length ? reviews.map((review) => (
              <article key={review.id} className="py-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={14} className={star <= review.rating ? 'fill-[#b99a56] text-[#b99a56]' : 'text-[#d5d0c4]'} />)}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-semibold text-emerald-800">Verified purchase</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#514d44]">{review.comment}</p>
                <time className="mt-2 block text-[10px] text-[#969084]">{new Date(review.createdAt).toLocaleDateString()}</time>
              </article>
            )) : <p className="py-8 text-sm text-[#858075]">No approved reviews yet. Be the first verified buyer to share feedback.</p>}
          </div>
        </div>
      </section>
      {related.length > 0 && <section className="mt-16 border-t border-[#ebe7de] pt-12 sm:mt-20"><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Keep exploring</p><h2 className="mb-6 font-heading text-2xl font-semibold tracking-tight text-[#25231e]">More from {cat?.name}</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{related.map((r) => <ProductCard key={r.slug} p={r} />)}</div></section>}
    </div>
  );
}
