import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { ProductImage } from '../components/ProductCard';
import { fmt } from '../lib/format';
import { useCart } from '../store/cart';
import { useCatalog } from '../store/catalog';

type User = { name: string; email: string; role: string };
type CheckoutAddress = { line1: string; line2: string; city: string; region: string; postalCode: string; country: string };
type Quote = { subtotal: number; discount: number; shipping: number; tax: number; total: number; currency: string; promotionCode: string; items: { slug: string; variant: string; lineTotal: number }[] };

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try { response = await fetch(url, { cache: 'no-store', ...init }); }
  catch { throw new Error('Could not reach checkout. Restart the app and try again.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data as T;
}

const fieldClass = 'mt-1.5 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3.5 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/20';

export default function CheckoutPage() {
  const { lines, subtotal, remove } = useCart();
  const { products, settings } = useCatalog();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [providerEnabled, setProviderEnabled] = useState(false);
  const [providerMode, setProviderMode] = useState('sandbox');
  const [providerError, setProviderError] = useState('');
  const [address, setAddress] = useState<CheckoutAddress>({ line1: '', line2: '', city: '', region: '', postalCode: '', country: 'KE' });
  const [saveAddress, setSaveAddress] = useState(false);
  const [promotionCode, setPromotionCode] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    void Promise.all([
      apiJson<{ authenticated: boolean; user: User | null }>('/api/auth/session'),
      apiJson<{ enabled: boolean; credentialsConfigured: boolean; currencySupported: boolean; currency: string; mode: string }>('/api/checkout/config'),
    ]).then(([session, config]) => {
      setUser(session.authenticated ? session.user : null);
      setProviderEnabled(config.enabled);
      setProviderMode(config.mode);
      if (!config.currencySupported) setProviderError(`This PayPal checkout is configured for USD, EUR, GBP, CAD, or AUD. The store is currently set to ${config.currency}.`);
      else if (!config.credentialsConfigured) setProviderError('PayPal is selected but not connected. The store owner needs to add PayPal API credentials.');
      if (session.authenticated && session.user?.role === 'customer') {
        void apiJson<{ profile: { name: string; address: CheckoutAddress | null } }>('/api/account/profile').then(({ profile }) => {
          if (profile.address) { setAddress(profile.address); setSaveAddress(true); }
        }).catch(() => undefined);
      }
    }).catch((error) => setMessage(error instanceof Error ? error.message : 'Checkout is unavailable.')).finally(() => setCheckingSession(false));
  }, []);

  const cartItems = useMemo(() => lines.map((line) => ({ ...line, product: products.find((product) => product.slug === line.slug) })).filter((line) => line.product), [lines, products]);
  const countries = useMemo(() => [...new Set(['KE', 'US', 'GB', 'CA', 'AU', 'IE', 'DE', 'FR', 'NL', 'ZA', 'UG', 'TZ', 'NG', ...settings.shipping.zones.flatMap((zone) => zone.countries)])].sort(), [settings.shipping.zones]);

  useEffect(() => {
    if (!user || !cartItems.length || !address.country || !address.line1.trim() || !address.city.trim() || !address.postalCode.trim()) {
      setQuote(null);
      setQuoteError('');
      return;
    }
    const timer = window.setTimeout(() => {
      setLoadingQuote(true);
      void apiJson<Quote>('/api/checkout/quote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: cartItems.map(({ slug, variant, qty }) => ({ slug, variant, qty })), address, promotionCode }),
      }).then((nextQuote) => { setQuote(nextQuote); setQuoteError(''); }).catch((error) => {
        setQuote(null);
        setQuoteError(error instanceof Error ? error.message : 'Could not calculate your order total.');
      }).finally(() => setLoadingQuote(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [user, cartItems, address, promotionCode]);

  async function beginPayment(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (!user) { setMessage('Sign in to your customer account to continue.'); return; }
    if (!providerEnabled) { setMessage('PayPal credentials are not connected yet. The store owner needs to configure them before checkout.'); return; }
    if (!quote) { setMessage(quoteError || 'Enter your shipping details so we can confirm the order total.'); return; }
    setSubmitting(true);
    try {
      if (saveAddress) await apiJson('/api/account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address }) });
      const result = await apiJson<{ approvalUrl: string }>('/api/checkout/create-order', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines: cartItems.map(({ slug, variant, qty }) => ({ slug, variant, qty })), address, promotionCode }),
      });
      window.location.assign(result.approvalUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start PayPal checkout.');
      setSubmitting(false);
    }
  }

  if (checkingSession) return <main className="wrap grid min-h-[55vh] place-items-center text-sm text-[#77736b]">Loading secure checkout…</main>;
  if (!cartItems.length) return <main className="wrap max-w-2xl py-16 text-center"><Seo title="Checkout | KACHI" description="Complete your KACHI order." /><p className="font-heading text-2xl font-semibold">Your bag is empty.</p><Link className="mt-5 inline-flex rounded-full bg-[#1d1c18] px-5 py-3 text-sm font-semibold text-white" to="/shop">Browse the shop</Link></main>;

  return (
    <main className="wrap max-w-6xl py-8 sm:py-12">
      <Seo title="Checkout | KACHI" description="Securely check out with PayPal." />
      <Link to="/cart" className="inline-flex items-center gap-2 text-xs font-semibold text-[#625d52] hover:text-black"><ArrowLeft size={14} />Back to your bag</Link>
      <div className="mt-5 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <section className="rounded-3xl border border-[#e9e4d9] bg-white p-5 shadow-[0_24px_65px_-52px_rgba(35,29,18,.35)] sm:p-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Secure checkout</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[#211f1a]">Delivery details</h1>
          {!user ? <div className="mt-5 rounded-2xl border border-[#eadfc7] bg-[#faf7ef] p-4 text-sm text-[#625d52]">Sign in or create a customer account to continue to PayPal.<Link to="/account?next=/checkout" className="ml-1 font-semibold text-[#594a2d] underline underline-offset-4">Sign in</Link></div> : <p className="mt-2 text-sm text-[#77736b]">Order updates will be linked to {user.email}.</p>}
          <form onSubmit={beginPayment} className="mt-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#49463f] sm:col-span-2">Street address<input autoComplete="address-line1" required maxLength={120} value={address.line1} onChange={(event) => setAddress((current) => ({ ...current, line1: event.target.value }))} className={fieldClass} /></label>
              <label className="text-xs font-semibold text-[#49463f] sm:col-span-2">Apartment, suite, etc. <span className="font-normal text-[#858075]">Optional</span><input autoComplete="address-line2" maxLength={120} value={address.line2} onChange={(event) => setAddress((current) => ({ ...current, line2: event.target.value }))} className={fieldClass} /></label>
              <label className="text-xs font-semibold text-[#49463f]">City or town<input autoComplete="address-level2" required maxLength={80} value={address.city} onChange={(event) => setAddress((current) => ({ ...current, city: event.target.value }))} className={fieldClass} /></label>
              <label className="text-xs font-semibold text-[#49463f]">State or region <span className="font-normal text-[#858075]">Optional</span><input autoComplete="address-level1" maxLength={80} value={address.region} onChange={(event) => setAddress((current) => ({ ...current, region: event.target.value }))} className={fieldClass} /></label>
              <label className="text-xs font-semibold text-[#49463f]">Postal code<input autoComplete="postal-code" required maxLength={32} value={address.postalCode} onChange={(event) => setAddress((current) => ({ ...current, postalCode: event.target.value }))} className={fieldClass} /></label>
              <label className="text-xs font-semibold text-[#49463f]">Country<select autoComplete="country" value={address.country} onChange={(event) => setAddress((current) => ({ ...current, country: event.target.value }))} className={fieldClass}>{countries.map((country) => <option key={country} value={country}>{country}</option>)}</select><span className="mt-1 block text-[10px] font-normal text-[#858075]">Choose the country code your shipping zone uses.</span></label>
              <label className="text-xs font-semibold text-[#49463f] sm:col-span-2">Discount code <span className="font-normal text-[#858075]">Optional</span><input autoComplete="off" maxLength={24} value={promotionCode} onChange={(event) => setPromotionCode(event.target.value.toUpperCase())} placeholder="Enter a code" className={fieldClass} /></label>
            </div>
            {user && <label className="mt-4 flex items-start gap-2 rounded-xl bg-[#f7f5f0] p-3 text-xs leading-relaxed text-[#514d44]"><input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="mt-0.5 size-4 accent-[#8b713d]" /><span>Save this delivery address to my account for next time.</span></label>}
            {quoteError && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">{quoteError}</p>}
            {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
            <button type="submit" disabled={!user || submitting || loadingQuote || !quote || !providerEnabled} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:cursor-not-allowed disabled:bg-[#d5d1c7] disabled:text-[#77736b]">
              <LockKeyhole size={15} />{submitting ? 'Opening PayPal…' : providerEnabled ? 'Continue to PayPal' : 'PayPal checkout not connected'}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-[#858075]"><ShieldCheck size={13} />{providerMode === 'sandbox' ? 'PayPal sandbox checkout' : 'Secure PayPal checkout'} · card details stay with PayPal</p>
            {!providerEnabled && <p className="mt-2 text-center text-[10px] leading-relaxed text-[#858075]">{providerError || 'PayPal checkout is not ready yet.'}</p>}
          </form>
        </section>

        <aside className="rounded-3xl border border-[#e9e4d9] bg-[#f8f6f1] p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="font-heading text-xl font-semibold text-[#28261f]">Order summary</h2>
          <ul className="mt-4 divide-y divide-[#e8e3d8]">{cartItems.map(({ slug, variant, qty, product }) => product && <li key={slug + variant} className="flex items-center gap-3 py-3"><div className="w-14 shrink-0 overflow-hidden rounded-xl border border-[#e9e4d9] bg-white"><ProductImage p={product} className="aspect-square w-full" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-[#343129]">{product.name}</p><p className="mt-1 text-[10px] text-[#77736b]">{variant} · Qty {qty}</p></div><span className="text-xs font-semibold text-[#343129]">{quote ? fmt(quote.items.find((item) => item.slug === slug && item.variant === variant)?.lineTotal ?? 0, quote.currency) : '—'}</span></li>)}</ul>
          <div className="space-y-2 border-t border-[#e8e3d8] pt-4 text-xs"><p className="flex justify-between text-[#615d54]"><span>Subtotal</span><span>{quote ? fmt(quote.subtotal, settings.currency) : '—'}</span></p><p className="flex justify-between text-[#615d54]"><span>Discount</span><span>{quote ? `−${fmt(quote.discount, settings.currency)}` : '—'}</span></p><p className="flex justify-between text-[#615d54]"><span>Shipping</span><span>{quote ? quote.shipping ? fmt(quote.shipping, settings.currency) : 'Free' : 'Calculated from address'}</span></p><p className="flex justify-between text-[#615d54]"><span>Tax</span><span>{quote ? fmt(quote.tax, settings.currency) : 'Calculated from address'}</span></p><p className="flex justify-between border-t border-[#e8e3d8] pt-3 text-sm font-bold text-[#28261f]"><span>Total</span><span>{loadingQuote ? 'Updating…' : quote ? fmt(quote.total, quote.currency) : '—'}</span></p></div>
          {quote?.promotionCode && <p className="mt-3 rounded-lg bg-[#eee8d9] px-3 py-2 text-[10px] font-semibold text-[#62532f]">Code {quote.promotionCode} applied</p>}
        </aside>
      </div>
    </main>
  );
}

export function CheckoutReturnPage({ cancelled = false }: { cancelled?: boolean }) {
  const [search] = useSearchParams();
  const { remove } = useCart();
  const [state, setState] = useState<'working' | 'success' | 'error' | 'cancelled'>(cancelled ? 'cancelled' : 'working');
  const [order, setOrder] = useState<{ orderNumber: string; total: number; currency: string } | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const orderId = search.get('orderId');
    const paypalOrderId = search.get('token');
    if (cancelled) {
      if (orderId) void apiJson('/api/checkout/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId }) }).catch(() => undefined);
      setState('cancelled');
      return;
    }
    if (!orderId || !paypalOrderId) { setMessage('PayPal did not return a complete order reference. Check your account before trying again.'); setState('error'); return; }
    void apiJson<{ order: { id: string; orderNumber: string; total: number; currency: string; items: { slug: string; variant: string }[] } }>('/api/checkout/capture', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId, paypalOrderId }),
    }).then(({ order: paidOrder }) => {
      setOrder(paidOrder);
      for (const item of paidOrder.items) remove(item.slug, item.variant);
      setState('success');
    }).catch((error) => { setMessage(error instanceof Error ? error.message : 'We could not confirm this PayPal payment.'); setState('error'); });
  }, [cancelled, search, remove]);

  return <main className="wrap grid min-h-[60vh] max-w-2xl place-items-center py-14"><Seo title={cancelled ? 'Checkout cancelled | KACHI' : 'Order status | KACHI'} description="Review the status of your KACHI order." /><section className="w-full rounded-3xl border border-[#e9e4d9] bg-white p-7 text-center shadow-[0_24px_65px_-52px_rgba(35,29,18,.35)] sm:p-10">{state === 'working' ? <><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><LockKeyhole size={21} /></span><h1 className="mt-5 font-heading text-2xl font-semibold text-[#211f1a]">Confirming your payment</h1><p className="mt-2 text-sm text-[#77736b]">We’re checking the payment directly with PayPal. Keep this page open for a moment.</p></> : state === 'success' ? <><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><ShieldCheck size={22} /></span><p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Payment confirmed</p><h1 className="mt-2 font-heading text-3xl font-semibold text-[#211f1a]">Thank you for your order.</h1><p className="mt-2 text-sm text-[#77736b]">Order {order?.orderNumber} · {order && fmt(order.total, order.currency)}</p><p className="mt-3 text-xs text-[#858075]">Your order and payment are recorded in your account.</p><Link to="/account" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white">View your account</Link></> : state === 'cancelled' ? <><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><ArrowLeft size={20} /></span><h1 className="mt-5 font-heading text-2xl font-semibold text-[#211f1a]">Payment cancelled</h1><p className="mt-2 text-sm text-[#77736b]">No payment was captured. Your bag is still here if you’d like to try again.</p><Link to="/cart" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white">Return to your bag</Link></> : <><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700"><ShieldCheck size={21} /></span><h1 className="mt-5 font-heading text-2xl font-semibold text-[#211f1a]">We couldn’t confirm the payment</h1><p role="alert" className="mt-2 text-sm leading-relaxed text-[#77736b]">{message}</p><p className="mt-2 text-xs text-[#858075]">Check the Orders section in your account before starting another payment.</p><Link to="/account" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-[#d9d1bf] px-5 text-sm font-semibold text-[#5d5035]">Check your account</Link></>}</section></main>;
}
