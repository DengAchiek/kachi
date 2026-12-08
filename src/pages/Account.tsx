import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, LogOut, UserRound } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

type AccountUser = { name: string; email: string; role: string };
type SavedAddress = { line1: string; line2: string; city: string; region: string; postalCode: string; country: string };
type AccountOrder = { id: string; orderNumber: string; total: number; currency: string; status: string; paymentStatus: string; createdAt: number; items: { name: string; quantity: number }[] };
type Mode = 'login' | 'register';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: 'no-store', ...init });
  } catch {
    throw new Error('Could not reach the account service. Restart the app with npm run dev, then try again.');
  }
  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await response.json().catch(() => ({})) : {};
  if (response.status === 404) throw new Error('The account service is unavailable or out of date. Restart with npm run dev or npm run preview, then reload this page.');
  if (!response.ok) {
    if (response.status >= 500 || !contentType.includes('application/json')) {
      throw new Error('The account service is unavailable. Run npm run dev or npm run preview to start it, then try again.');
    }
    throw new Error(data.error || 'The request could not be completed.');
  }
  return data as T;
}

const fieldClass = 'mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] bg-white px-4 text-sm outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25';

export default function Account({ initialMode = 'login' }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [state, setState] = useState<'checking' | 'guest' | 'signed-in'>('checking');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [savedAddress, setSavedAddress] = useState<SavedAddress | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');

  async function loadOrders() {
    try {
      const result = await apiJson<{ orders: AccountOrder[] }>('/api/account/orders');
      setOrders(result.orders);
    } catch { setOrders([]); }
  }

  async function loadProfile() {
    try { const result = await apiJson<{ profile: { address: SavedAddress | null } }>('/api/account/profile'); setSavedAddress(result.profile.address); }
    catch { setSavedAddress(null); }
  }

  async function removeSavedAddress() {
    try {
      await apiJson('/api/account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address: null }) });
      setSavedAddress(null);
      setMessage('Saved delivery address removed.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not remove the saved address.'); }
  }

  useEffect(() => {
    void apiJson<{ authenticated: boolean; user: AccountUser | null }>('/api/auth/session')
      .then((session) => {
        setUser(session.user);
        setState(session.authenticated ? 'signed-in' : 'guest');
        if (session.user?.role === 'customer') { void loadOrders(); void loadProfile(); }
        if (session.authenticated && session.user?.role === 'customer' && nextPath?.startsWith('/') && !nextPath.startsWith('//')) navigate(nextPath);
      })
      .catch((error) => {
        setState('guest');
        setMessage(error instanceof Error ? error.message : 'Account services are not available.');
      });
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (mode === 'register' && password !== confirmation) {
      setMessage('Your passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiJson<{ user: AccountUser }>(mode === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
      });
      setUser(result.user);
      setState('signed-in');
      setPassword('');
      setConfirmation('');
      if (result.user.role === 'customer') {
        void loadOrders(); void loadProfile();
        if (nextPath?.startsWith('/') && !nextPath.startsWith('//')) navigate(nextPath);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create or access your account.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await apiJson('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setUser(null);
    setState('guest');
    setMode('login');
    setMessage('You are signed out.');
  }

  return (
    <main className="min-h-[78vh] bg-[#f6f4ef] px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-md">
        <Link to="/" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold text-[#625d52] transition hover:text-black"><ArrowLeft size={14} />Back to KACHI</Link>
        {state === 'checking' ? <div className="grid min-h-64 place-items-center text-sm text-[#77736b]">Loading account…</div> : state === 'signed-in' && user ? (
          <section className="rounded-3xl border border-[#e9e4d9] bg-white p-7 shadow-[0_24px_65px_-42px_rgba(35,29,18,.35)] sm:p-9">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><BadgeCheck size={22} /></span>
            <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">KACHI account</p>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[#211f1a]">Welcome, {user.name.split(' ')[0]}</h1>
            <p className="mt-2 text-sm text-[#77736b]">Signed in as {user.email}</p>
            {user.role !== 'customer' ? <Link to="/admin" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white hover:bg-[#3a3529]">Open admin dashboard<ArrowRight size={15} /></Link> : <Link to="/shop" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white hover:bg-[#3a3529]">Continue shopping<ArrowRight size={15} /></Link>}
            {user.role === 'customer' && <section className="mt-7 border-t border-[#eeeae2] pt-5 text-left"><div className="flex items-center justify-between"><h2 className="font-heading text-lg font-semibold text-[#28261f]">Delivery address</h2><button type="button" onClick={() => void loadProfile()} className="text-[10px] font-semibold text-[#6d5933] underline underline-offset-4">Refresh</button></div>{savedAddress ? <div className="mt-3 flex items-start justify-between gap-4 rounded-xl bg-[#f7f5f0] p-3 text-xs leading-relaxed text-[#514d44]"><p>{savedAddress.line1}{savedAddress.line2 ? `, ${savedAddress.line2}` : ''}<br />{savedAddress.city}{savedAddress.region ? `, ${savedAddress.region}` : ''} {savedAddress.postalCode}<br />{savedAddress.country}</p><button type="button" onClick={() => void removeSavedAddress()} className="shrink-0 text-[10px] font-semibold text-red-700 underline underline-offset-4">Remove</button></div> : <p className="mt-3 text-xs text-[#858075]">Save an address during checkout for next time.</p>}</section>}
            {user.role === 'customer' && <section className="mt-7 border-t border-[#eeeae2] pt-5 text-left"><div className="flex items-center justify-between"><h2 className="font-heading text-lg font-semibold text-[#28261f]">Your orders</h2><button type="button" onClick={() => void loadOrders()} className="text-[10px] font-semibold text-[#6d5933] underline underline-offset-4">Refresh</button></div>{orders.length ? <ul className="mt-3 divide-y divide-[#f0ede7]">{orders.map((order) => <li key={order.id} className="py-3"><div className="flex items-center justify-between gap-3"><p className="text-xs font-semibold text-[#343129]">{order.orderNumber}</p><span className="rounded-full bg-[#f2ede1] px-2.5 py-1 text-[10px] font-semibold capitalize text-[#6d5933]">{order.paymentStatus.replace(/_/g, ' ')}</span></div><p className="mt-1 text-[10px] text-[#77736b]">{order.items.reduce((sum, item) => sum + item.quantity, 0)} items · {order.status.replace(/_/g, ' ')} · {new Date(order.createdAt).toLocaleDateString()}</p></li>)}</ul> : <p className="mt-3 text-xs leading-relaxed text-[#858075]">Your PayPal orders and payment status will show here.</p>}</section>}
            <button onClick={() => void logout()} className="mt-6 inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-[#6e695e] hover:text-black"><LogOut size={14} />Sign out</button>
          </section>
        ) : (
          <section className="rounded-3xl border border-[#e9e4d9] bg-white p-7 shadow-[0_24px_65px_-42px_rgba(35,29,18,.35)] sm:p-9">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><UserRound size={22} /></span>
            <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">KACHI account</p>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[#211f1a]">{mode === 'register' ? 'Create your account' : 'Sign in'}</h1>
            <p className="mt-2 text-sm text-[#77736b]">{mode === 'register' ? 'Create a customer account to get started.' : 'Sign in to access your KACHI account.'}</p>
            <form onSubmit={submit} className="mt-6">
              {mode === 'register' && <label className="mb-4 block text-xs font-semibold text-[#49463f]">Full name<input autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} /></label>}
              <label className="mb-4 block text-xs font-semibold text-[#49463f]">Email<input autoComplete="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} /></label>
              <label className="mb-4 block text-xs font-semibold text-[#49463f]">Password<input autoComplete={mode === 'register' ? 'new-password' : 'current-password'} type="password" required minLength={mode === 'register' ? 8 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className={fieldClass} />{mode === 'register' && <span className="mt-1 block font-normal text-[#858075]">Use at least 8 characters.</span>}</label>
              {mode === 'register' && <label className="mb-4 block text-xs font-semibold text-[#49463f]">Confirm password<input autoComplete="new-password" type="password" required minLength={8} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={fieldClass} /></label>}
              {message && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
              <button disabled={busy} className="min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-60">{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
            </form>
            <p className="mt-5 text-center text-xs text-[#77736b]">{mode === 'register' ? 'Already registered?' : 'New to KACHI?'}{' '}<button onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setMessage(''); }} className="font-semibold text-[#6d5933] underline underline-offset-4">{mode === 'register' ? 'Sign in' : 'Create an account'}</button></p>
          </section>
        )}
      </div>
    </main>
  );
}
