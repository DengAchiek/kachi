import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, ClipboardList, House, ImagePlus, KeyRound, LayoutDashboard, LogOut, Menu, MessageSquareQuote, Package, RefreshCw, Save, ScrollText, Search, Settings, ShieldCheck, Store, Tag, UserRound, UsersRound, Video, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Promotion, StoreSettings, useCatalog } from '../store/catalog';
import type { Category } from '../data/products';
import { fmt } from '../lib/format';

type Analytics = {
  summary: { sessions: number; pageViews: number; addsToBag: number; visitsToday: number; rangeDays?: number };
  sales?: { orders: number; paidOrders: number; revenueByCurrency: { currency: string; total: number }[] };
  daily: { date: string; visits: number }[];
  topPages: { path: string; count: number }[];
  topProducts: { slug: string; count: number }[];
  recent: { kind: string; path?: string; slug?: string; at: number }[];
};
type StoreAccount = { id: string; name: string; email: string; role: 'customer' | StaffRole; createdAt: number };
type StaffRole = 'admin' | 'editor' | 'analyst' | 'fulfillment';
type StoreOrder = { id: string; orderNumber: string; customer: { name: string; email: string }; address?: { line1: string; line2?: string; city: string; region?: string; postalCode: string; country: string }; items: { slug: string; name: string; variant: string; quantity: number; unitPrice: number; lineTotal: number }[]; subtotal: number; discount: number; shipping: number; tax: number; total: number; currency: string; status: string; paymentStatus: string; trackingNumber?: string; createdAt: number };
type AuditEvent = { id: string; at: number; actor: string; action: string; target: string; details: Record<string, unknown> };
type ProductReview = { id: string; productSlug: string; rating: number; comment: string; createdAt: number; verifiedPurchase: boolean; status: 'pending' | 'approved' | 'rejected' };
type Draft = {
  name: string; category: string; sku: string; short: string; description: string; seoTitle: string; seoDescription: string; price: string; compareAt: string;
  inventoryQty: string; variants: string; features: string; image: string; images: string; imageAlt: string; video: string;
  inStock: boolean; featured: boolean; published: boolean;
};

function CategoryOptions({ categories }: { categories: Category[] }) {
  return <>{categories.filter((category) => !category.parentSlug).map((category) => {
    const children = categories.filter((child) => child.parentSlug === category.slug);
    return children.length ? <optgroup key={category.slug} label={category.name}><option value={category.slug}>{category.name} (general)</option>{children.map((child) => <option key={child.slug} value={child.slug}>{child.name}</option>)}</optgroup> : <option key={category.slug} value={category.slug}>{category.name}</option>;
  })}</>;
}
type AdminSection = 'overview' | 'products' | 'orders' | 'customers' | 'reviews' | 'promotions' | 'homepage' | 'settings' | 'accounts' | 'activity';

const sidebarItems = [
  { id: 'overview', label: 'Overview', detail: 'Store performance', group: 'Workspace', icon: LayoutDashboard },
  { id: 'products', label: 'Products', detail: 'Catalog and pricing', group: 'Commerce', icon: Package },
  { id: 'orders', label: 'Orders', detail: 'Payments and delivery', group: 'Commerce', icon: ClipboardList },
  { id: 'customers', label: 'Customers', detail: 'Profiles and orders', group: 'Customers', icon: UserRound },
  { id: 'reviews', label: 'Reviews', detail: 'Customer feedback', group: 'Customers', icon: MessageSquareQuote },
  { id: 'promotions', label: 'Promotions', detail: 'Codes and sales', group: 'Storefront', icon: Tag },
  { id: 'homepage', label: 'Homepage', detail: 'Hero and highlights', group: 'Storefront', icon: House },
  { id: 'settings', label: 'Store settings', detail: 'Shipping, tax, policies', group: 'Storefront', icon: Settings },
  { id: 'accounts', label: 'Accounts & team', detail: 'Roles and access', group: 'Administration', icon: UsersRound },
  { id: 'activity', label: 'Activity log', detail: 'Staff change history', group: 'Administration', icon: ScrollText },
] as const;

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data as T;
}

function Login({ onSuccess }: { onSuccess: (role: StaffRole, email: string) => void }) {
  const initialParams = new URLSearchParams(window.location.search);
  const initialToken = initialParams.get('reset') ?? '';
  const initialInvite = initialParams.get('register') ?? initialParams.get('invite') ?? '';
  const [mode, setMode] = useState<'login' | 'request' | 'requested' | 'reset' | 'complete' | 'invite-entry' | 'invite-checking' | 'invite' | 'invite-invalid'>(initialInvite ? 'invite-checking' : initialToken ? 'reset' : 'login');
  const [resetToken, setResetToken] = useState(initialToken);
  const [adminInviteToken, setAdminInviteToken] = useState(initialInvite);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('');
  const [inviteConfirmation, setInviteConfirmation] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!adminInviteToken) return;
    let active = true;
    setMode('invite-checking');
    void apiJson('/api/auth/admin-invite/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: adminInviteToken }),
    }).then(() => {
      if (active) setMode('invite');
    }).catch((error) => {
      if (!active) return;
      setMessage(error instanceof Error ? error.message : 'This admin invite is invalid or expired.');
      setMode('invite-invalid');
    });
    return () => { active = false; };
  }, [adminInviteToken]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      const result = await apiJson<{ user: { role: StaffRole; email: string } }>('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      onSuccess(result.user.role, result.user.email);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  function continueWithAdminInvite(event: FormEvent) {
    event.preventDefault();
    const value = inviteInput.trim();
    let token = value;
    try {
      token = new URL(value).searchParams.get('register') ?? new URL(value).searchParams.get('invite') ?? value;
    } catch { /* The user may paste the token itself. */ }
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setMessage('Paste a valid temporary admin registration link or token.');
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    url.searchParams.delete('invite');
    url.searchParams.set('register', token);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setMessage('');
    setAdminInviteToken(token);
    setMode('invite-checking');
  }

  async function requestReset(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    setBusy(true);
    try {
      const result = await apiJson<{ message: string }>('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setMessage(result.message);
      setMode('requested');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not request a reset link.');
    } finally {
      setBusy(false);
    }
  }

  async function completeReset(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (newPassword !== confirmation) {
      setMessage('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await apiJson('/api/auth/password-reset/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: newPassword }),
      });
      setResetToken('');
      setNewPassword('');
      setConfirmation('');
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('reset');
      window.history.replaceState(null, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
      setMessage('Your password has been reset. You can sign in now.');
      setMode('complete');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  }

  async function acceptAdminInvite(event: FormEvent) {
    event.preventDefault();
    setMessage('');
    if (invitePassword !== inviteConfirmation) {
      setMessage('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiJson<{ user: { role: StaffRole; email: string } }>('/api/auth/admin-invite/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: adminInviteToken, name: inviteName, email: inviteEmail, password: invitePassword }),
      });
      setAdminInviteToken('');
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('invite');
      cleanUrl.searchParams.delete('register');
      window.history.replaceState(null, '', `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
      onSuccess(result.user.role, result.user.email);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create the admin account.');
    } finally {
      setBusy(false);
    }
  }

  function backToLogin() {
    setMode('login');
    setMessage('');
    setResetToken('');
    setAdminInviteToken('');
    setInviteInput('');
    const url = new URL(window.location.href);
    url.searchParams.delete('reset');
    url.searchParams.delete('invite');
    url.searchParams.delete('register');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }

  const title = mode === 'invite' || mode === 'invite-checking' ? 'Create your admin account' : mode === 'invite-entry' ? 'Admin account registration' : mode === 'invite-invalid' ? 'Registration link unavailable' : mode === 'request' || mode === 'requested' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : mode === 'complete' ? 'Password updated' : 'Store access';
  const subtitle = mode === 'invite' || mode === 'invite-checking'
    ? 'This one-time invitation creates a KACHI store administrator account.'
    : mode === 'invite-entry'
      ? 'Paste the one-time link from your store administrator to create your account.'
    : mode === 'invite-invalid'
      ? 'Ask the store administrator to generate a new temporary registration link.'
      : mode === 'request' || mode === 'requested'
        ? 'Enter the email address linked to your account. We’ll send a reset link if it matches.'
        : mode === 'reset'
          ? 'Choose a new password for your KACHI account.'
          : mode === 'complete'
            ? 'Your account is ready to use again.'
            : 'Sign in to view store activity, manage products, and fulfill orders.';

  return (
    <main className="grid min-h-[78vh] place-items-center bg-[#f6f4ef] px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-[#e9e4d9] bg-white p-7 shadow-[0_24px_65px_-42px_rgba(35,29,18,.35)] sm:p-9">
        <span className="grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#816b3e]"><ShieldCheck size={22} /></span>
        <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">KACHI store tools</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[#211f1a]">{title}</h1>
        <p className="mt-2 text-sm text-[#77736b]">{subtitle}</p>

        {mode === 'login' && <form onSubmit={(event) => void submit(event)}>
          <label className="mt-6 block text-xs font-semibold text-[#49463f]">Admin username or email<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <label className="mt-4 block text-xs font-semibold text-[#49463f]">Password<input autoComplete="current-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
          <button type="button" onClick={() => { setEmail(username.includes('@') ? username : ''); setMessage(''); setMode('request'); }} className="mt-5 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Forgot password?</button>
          <button type="button" onClick={() => { setMessage(''); setMode('invite-entry'); }} className="mt-3 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Create admin account with a temporary link</button>
        </form>}

        {mode === 'invite-entry' && <form onSubmit={(event) => void continueWithAdminInvite(event)}>
          <label className="mt-6 block text-xs font-semibold text-[#49463f]">Temporary registration link<input autoFocus autoComplete="off" required value={inviteInput} onChange={(event) => setInviteInput(event.target.value)} placeholder="Paste registration link or token" className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <p className="mt-2 text-xs leading-relaxed text-[#858075]">Ask a signed-in admin to generate a temporary registration link from the Accounts panel. It is not tied to an email address.</p>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529]">Continue</button>
          <button type="button" onClick={backToLogin} className="mt-5 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Back to sign in</button>
        </form>}

        {mode === 'invite-checking' && <p role="status" className="mt-6 rounded-xl bg-[#f6f3eb] p-4 text-sm text-[#5d5035]">Checking your registration link…</p>}

        {mode === 'invite-invalid' && <div>
          {message && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button type="button" onClick={backToLogin} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529]">Back to sign in</button>
        </div>}

        {mode === 'invite' && <form onSubmit={(event) => void acceptAdminInvite(event)}>
          <label className="mt-6 block text-xs font-semibold text-[#49463f]">Full name<input autoFocus autoComplete="name" required maxLength={80} value={inviteName} onChange={(event) => setInviteName(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <label className="mt-4 block text-xs font-semibold text-[#49463f]">Admin email<input autoComplete="email" type="email" required maxLength={254} value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <label className="mt-4 block text-xs font-semibold text-[#49463f]">Password<input autoComplete="new-password" type="password" required minLength={8} maxLength={128} value={invitePassword} onChange={(event) => setInvitePassword(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /><span className="mt-1 block font-normal text-[#858075]">Use at least 8 characters.</span></label>
          <label className="mt-4 block text-xs font-semibold text-[#49463f]">Confirm password<input autoComplete="new-password" type="password" required minLength={8} maxLength={128} value={inviteConfirmation} onChange={(event) => setInviteConfirmation(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-60">{busy ? 'Creating account…' : 'Create admin account'}</button>
          <button type="button" onClick={backToLogin} className="mt-5 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Cancel</button>
        </form>}

        {mode === 'request' && <form onSubmit={(event) => void requestReset(event)}>
          <label className="mt-6 block text-xs font-semibold text-[#49463f]">Team account email<input autoFocus autoComplete="email" type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <p className="mt-2 text-xs leading-relaxed text-[#858075]">Recovery works for team accounts stored by the app. The bootstrap admin password is changed in your hosting settings.</p>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-60">{busy ? 'Sending…' : 'Send reset link'}</button>
          <button type="button" onClick={backToLogin} className="mt-5 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Back to sign in</button>
        </form>}

        {mode === 'requested' && <div>
          <p role="status" className="mt-6 rounded-xl bg-[#f6f3eb] p-4 text-sm leading-relaxed text-[#5d5035]">{message}</p>
          <button type="button" onClick={backToLogin} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529]">Back to sign in</button>
        </div>}

        {mode === 'reset' && <form onSubmit={(event) => void completeReset(event)}>
          <label className="mt-6 block text-xs font-semibold text-[#49463f]">New password<input autoFocus autoComplete="new-password" type="password" required minLength={8} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
          <label className="mt-4 block text-xs font-semibold text-[#49463f]">Confirm new password<input autoComplete="new-password" type="password" required minLength={8} maxLength={128} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#ded9ce] px-4 text-sm font-normal outline-none focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /><span className="mt-1 block font-normal text-[#858075]">Use at least 8 characters.</span></label>
          {message && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
          <button disabled={busy} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-60">{busy ? 'Updating…' : 'Reset password'}</button>
          <button type="button" onClick={backToLogin} className="mt-5 w-full text-center text-xs font-semibold text-[#6d5933] underline underline-offset-4">Back to sign in</button>
        </form>}

        {mode === 'complete' && <div>
          <p role="status" className="mt-6 rounded-xl bg-[#f6f3eb] p-4 text-sm leading-relaxed text-[#5d5035]">{message}</p>
          <button type="button" onClick={backToLogin} className="mt-6 min-h-12 w-full rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529]">Sign in</button>
        </div>}
      </div>
    </main>
  );
}

export default function Admin() {
  const { products, categories, refresh, settings: liveSettings } = useCatalog();
  const [auth, setAuth] = useState<'checking' | 'signed-out' | 'signed-in'>('checking');
  const [staffRole, setStaffRole] = useState<StaffRole>('admin');
  const [staffEmail, setStaffEmail] = useState('');
  const [paypalConfig, setPaypalConfig] = useState<{ enabled: boolean; mode: string }>({ enabled: false, mode: 'sandbox' });
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsError, setAnalyticsError] = useState('');
  const [slug, setSlug] = useState('');
  const [draft, setDraft] = useState<Draft>({ name: '', category: '', sku: '', short: '', description: '', seoTitle: '', seoDescription: '', price: '', compareAt: '', inventoryQty: '0', variants: '', features: '', image: '', images: '', imageAlt: '', video: '', inStock: true, featured: false, published: true });
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState({ name: '', blurb: '', color: '#cdb892', primary: false, parentSlug: '' });
  const [savingCategory, setSavingCategory] = useState(false);
  const [categoryNotice, setCategoryNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [accounts, setAccounts] = useState<StoreAccount[]>([]);
  const [accountDraft, setAccountDraft] = useState({ name: '', email: '', password: '', role: 'admin' as StaffRole | 'customer' });
  const [accountNotice, setAccountNotice] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [passwordResetAccount, setPasswordResetAccount] = useState<StoreAccount | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [passwordResetNotice, setPasswordResetNotice] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);
  const [adminInviteUrl, setAdminInviteUrl] = useState('');
  const [adminInviteExpiresAt, setAdminInviteExpiresAt] = useState(0);
  const [adminInviteNotice, setAdminInviteNotice] = useState('');
  const [creatingAdminInvite, setCreatingAdminInvite] = useState(false);
  const [copyingAdminInvite, setCopyingAdminInvite] = useState(false);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(liveSettings);
  const [settingsNotice, setSettingsNotice] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [zoneDraft, setZoneDraft] = useState({ name: '', countries: '', rate: '' });
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [promotionDraft, setPromotionDraft] = useState({ code: '', kind: 'percent' as 'percent' | 'fixed', value: '', minSubtotal: '0', startsAt: '', endsAt: '', active: true, description: '' });
  const [promotionNotice, setPromotionNotice] = useState('');
  const [savingPromotion, setSavingPromotion] = useState(false);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewNotice, setReviewNotice] = useState('');
  const [reviewBusy, setReviewBusy] = useState('');
  const [orderNotice, setOrderNotice] = useState('');
  const [refundingOrder, setRefundingOrder] = useState('');
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [exporting, setExporting] = useState(false);
  const selected = products.find((product) => product.slug === slug) ?? products[0];
  const filtered = useMemo(() => products.filter((product) => (product.name + ' ' + product.sku).toLowerCase().includes(search.toLowerCase())), [products, search]);
  const customerAccounts = useMemo(() => accounts.filter((account) => account.role === 'customer'), [accounts]);
  const filteredCustomers = useMemo(() => customerAccounts.filter((account) => `${account.name} ${account.email}`.toLowerCase().includes(customerSearch.trim().toLowerCase())), [customerAccounts, customerSearch]);
  const customerOrdersByEmail = useMemo(() => {
    const byEmail = new Map<string, StoreOrder[]>();
    for (const order of orders) {
      const key = order.customer.email.toLowerCase();
      byEmail.set(key, [...(byEmail.get(key) ?? []), order]);
    }
    return byEmail;
  }, [orders]);
  const repeatCustomerCount = customerAccounts.filter((account) => (customerOrdersByEmail.get(account.email.toLowerCase()) ?? []).filter((order) => order.paymentStatus === 'paid').length > 1).length;
  const customersJoinedRecently = customerAccounts.filter((account) => account.createdAt >= Date.now() - 30 * 24 * 60 * 60 * 1000).length;

  const hasResetLink = new URLSearchParams(window.location.search).has('reset');
  const initialAuthParams = new URLSearchParams(window.location.search);
  const hasAdminInvite = initialAuthParams.has('register') || initialAuthParams.has('invite');
  useEffect(() => {
    void apiJson<{ authenticated: boolean; user?: { role: StaffRole; email: string } }>('/api/admin/session')
      .then((session) => {
        if (session.user?.role) {
          setStaffRole(session.user.role);
          setStaffEmail(session.user.email);
          setActiveSection(session.user.role === 'fulfillment' ? 'orders' : session.user.role === 'editor' ? 'products' : 'overview');
        }
        setAuth(!hasResetLink && !hasAdminInvite && session.authenticated ? 'signed-in' : 'signed-out');
      })
      .catch(() => setAuth('signed-out'));
    void apiJson<{ enabled: boolean; mode: string }>('/api/checkout/config')
      .then((config) => setPaypalConfig(config))
      .catch(() => setPaypalConfig({ enabled: false, mode: 'sandbox' }));
  }, [hasResetLink, hasAdminInvite]);

  useEffect(() => { setSettingsDraft(liveSettings); }, [liveSettings]);

  useEffect(() => {
    if (!selected) return;
    setSlug((current) => current || selected.slug);
    if (creatingProduct) return;
    setDraft({ name: selected.name, category: selected.category, sku: selected.sku, short: selected.short, description: selected.description, seoTitle: selected.seoTitle, seoDescription: selected.seoDescription, price: String(selected.price), compareAt: selected.compareAt === undefined ? '' : String(selected.compareAt), inventoryQty: String(selected.inventoryQty ?? (selected.inStock ? 20 : 0)), variants: selected.variants.join(', '), features: selected.features.join('\n'), image: selected.image ?? '', images: (selected.images ?? []).join('\n'), imageAlt: selected.imageAlt, video: selected.video ?? '', inStock: selected.inStock, featured: selected.featured, published: selected.published });
  }, [creatingProduct, selected?.slug, selected?.name, selected?.category, selected?.sku, selected?.short, selected?.description, selected?.seoTitle, selected?.seoDescription, selected?.price, selected?.compareAt, selected?.inventoryQty, selected?.variants, selected?.features, selected?.image, selected?.images?.join('|'), selected?.imageAlt, selected?.video, selected?.inStock, selected?.featured, selected?.published]);

  async function loadAnalytics() {
    setAnalyticsError('');
    try { setAnalytics(await apiJson<Analytics>('/api/admin/analytics?days=' + analyticsDays)); }
    catch (error) { setAnalyticsError(error instanceof Error ? error.message : 'Could not load analytics.'); }
  }

  async function loadAccounts() {
    try {
      const result = await apiJson<{ accounts: StoreAccount[] }>('/api/admin/accounts');
      setAccounts(result.accounts);
    } catch (error) {
      setAccountNotice(error instanceof Error ? error.message : 'Could not load accounts.');
    }
  }

  async function loadSettings() {
    try { setSettingsDraft(await apiJson<StoreSettings>('/api/admin/settings')); }
    catch (error) { setSettingsNotice(error instanceof Error ? error.message : 'Could not load store settings.'); }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    setSavingSettings(true);
    setSettingsNotice('');
    try {
      const saved = await apiJson<StoreSettings>('/api/admin/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settingsDraft) });
      setSettingsDraft(saved);
      await refresh();
      setSettingsNotice('Store settings saved and published.');
    } catch (error) { setSettingsNotice(error instanceof Error ? error.message : 'Could not save settings.'); }
    finally { setSavingSettings(false); }
  }

  async function uploadSettingMedia(kind: 'image' | 'video', file?: File) {
    if (!file) return;
    setSettingsNotice('Uploading homepage media…');
    try {
      const result = await apiJson<{ url: string }>('/api/admin/upload?kind=' + kind, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, [kind === 'image' ? 'heroImage' : 'heroVideo']: result.url } }));
      setSettingsNotice('Media uploaded. Save homepage settings to publish it.');
    } catch (error) { setSettingsNotice(error instanceof Error ? error.message : 'Upload failed.'); }
  }

  function addShippingZone() {
    const countries = zoneDraft.countries.split(',').map((country) => country.trim().toUpperCase()).filter(Boolean);
    if (!zoneDraft.name.trim() || !countries.length || !zoneDraft.rate) {
      setSettingsNotice('Enter a zone name, country codes, and rate first.');
      return;
    }
    setSettingsDraft((current) => ({ ...current, shipping: { ...current.shipping, zones: [...current.shipping.zones, { name: zoneDraft.name.trim(), countries, rate: Number(zoneDraft.rate) }] } }));
    setZoneDraft({ name: '', countries: '', rate: '' });
    setSettingsNotice('Shipping zone added. Save settings to publish it.');
  }

  async function loadPromotions() {
    try { const result = await apiJson<{ promotions: Promotion[] }>('/api/admin/promotions'); setPromotions(result.promotions); }
    catch (error) { setPromotionNotice(error instanceof Error ? error.message : 'Could not load promotions.'); }
  }

  async function savePromotions(next: Promotion[]) {
    setSavingPromotion(true);
    setPromotionNotice('');
    try {
      const result = await apiJson<{ promotions: Promotion[] }>('/api/admin/promotions', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ promotions: next }) });
      setPromotions(result.promotions);
      setPromotionNotice('Promotions saved.');
    } catch (error) { setPromotionNotice(error instanceof Error ? error.message : 'Could not save promotions.'); }
    finally { setSavingPromotion(false); }
  }

  async function createPromotion(event: FormEvent) {
    event.preventDefault();
    const promotion: Promotion = {
      id: crypto.randomUUID(), code: promotionDraft.code.toUpperCase().trim(), kind: promotionDraft.kind, value: Number(promotionDraft.value), minSubtotal: Number(promotionDraft.minSubtotal),
      startsAt: promotionDraft.startsAt ? new Date(promotionDraft.startsAt).toISOString() : '', endsAt: promotionDraft.endsAt ? new Date(promotionDraft.endsAt).toISOString() : '', active: promotionDraft.active, description: promotionDraft.description, uses: 0,
    };
    await savePromotions([...promotions, promotion]);
    setPromotionDraft({ code: '', kind: 'percent', value: '', minSubtotal: '0', startsAt: '', endsAt: '', active: true, description: '' });
  }

  async function loadOrders() {
    try { const result = await apiJson<{ orders: StoreOrder[] }>('/api/admin/orders'); setOrders(result.orders); }
    catch (error) { setOrderNotice(error instanceof Error ? error.message : 'Could not load orders.'); }
  }

  async function loadReviews() {
    try { const result = await apiJson<{ reviews: ProductReview[] }>('/api/admin/reviews'); setReviews(result.reviews); setReviewNotice(''); }
    catch (error) { setReviewNotice(error instanceof Error ? error.message : 'Could not load reviews.'); }
  }

  async function moderateReview(review: ProductReview, status: ProductReview['status']) {
    setReviewBusy(review.id);
    setReviewNotice('');
    try {
      await apiJson(`/api/admin/reviews/${review.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      await loadReviews();
      setReviewNotice(`Review ${status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'returned to pending'}.`);
    } catch (error) { setReviewNotice(error instanceof Error ? error.message : 'Could not update review.'); }
    finally { setReviewBusy(''); }
  }

  async function deleteReview(review: ProductReview) {
    if (!window.confirm('Permanently remove this customer review?')) return;
    setReviewBusy(review.id);
    setReviewNotice('');
    try {
      await apiJson(`/api/admin/reviews/${review.id}`, { method: 'DELETE' });
      await loadReviews();
      setReviewNotice('Review removed.');
    } catch (error) { setReviewNotice(error instanceof Error ? error.message : 'Could not remove review.'); }
    finally { setReviewBusy(''); }
  }

  async function updateOrder(id: string, update: Record<string, string>) {
    setOrderNotice('');
    try {
      await apiJson('/api/admin/orders/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(update) });
      await loadOrders();
      setOrderNotice('Order updated.');
    } catch (error) { setOrderNotice(error instanceof Error ? error.message : 'Could not update order.'); }
  }

  async function refundOrder(order: StoreOrder) {
    if (!window.confirm(`Issue a full PayPal refund of ${fmt(order.total, order.currency)} for ${order.orderNumber}?`)) return;
    setRefundingOrder(order.id);
    setOrderNotice('');
    try {
      const result = await apiJson<{ refundStatus: string }>(`/api/admin/orders/${order.id}/refund`, { method: 'POST' });
      await loadOrders();
      setOrderNotice(result.refundStatus === 'COMPLETED' ? 'PayPal confirmed the refund.' : 'PayPal accepted the refund and is still processing it.');
    } catch (error) { setOrderNotice(error instanceof Error ? error.message : 'Could not issue the PayPal refund.'); }
    finally { setRefundingOrder(''); }
  }

  async function loadAudit() {
    try { const result = await apiJson<{ events: AuditEvent[] }>('/api/admin/audit'); setAuditEvents(result.events); }
    catch { setAuditEvents([]); }
  }

  async function exportAnalytics() {
    setExporting(true);
    try {
      const response = await fetch('/api/admin/analytics.csv?days=' + analyticsDays, { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not export analytics.');
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = `kachi-activity-${analyticsDays}-days.csv`;
      anchor.click();
      URL.revokeObjectURL(href);
    } catch (error) { setAnalyticsError(error instanceof Error ? error.message : 'Could not export analytics.'); }
    finally { setExporting(false); }
  }

  useEffect(() => {
    if (auth !== 'signed-in') return;
    if (staffRole === 'admin' || staffRole === 'analyst') { void loadAnalytics(); void loadAudit(); }
    if (staffRole === 'admin') void loadAccounts();
    if (staffRole === 'admin' || staffRole === 'fulfillment') void loadOrders();
    if (staffRole === 'admin' || staffRole === 'editor') void loadReviews();
    void loadSettings();
    void loadPromotions();
  }, [auth, staffRole, analyticsDays]);

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    setCreatingAccount(true);
    setAccountNotice('');
    try {
      await apiJson('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(accountDraft),
      });
      setAccountDraft({ name: '', email: '', password: '', role: 'admin' });
      setAccountNotice('Account created. Share the sign-in details securely.');
      await loadAccounts();
    } catch (error) {
      setAccountNotice(error instanceof Error ? error.message : 'Could not create the account.');
    } finally {
      setCreatingAccount(false);
    }
  }

  async function generateAdminInvite() {
    setCreatingAdminInvite(true);
    setAdminInviteUrl('');
    setAdminInviteNotice('');
    try {
      const invite = await apiJson<{ url: string; expiresAt: number }>('/api/admin/accounts/invite', { method: 'POST' });
      setAdminInviteUrl(invite.url);
      setAdminInviteExpiresAt(invite.expiresAt);
      setAdminInviteNotice('Registration link created. Anyone with this link can create one admin account before it expires.');
    } catch (error) {
      setAdminInviteNotice(error instanceof Error ? error.message : 'Could not create a registration link.');
    } finally {
      setCreatingAdminInvite(false);
    }
  }

  async function copyAdminInvite() {
    if (!adminInviteUrl) return;
    setCopyingAdminInvite(true);
    try {
      await navigator.clipboard.writeText(adminInviteUrl);
      setAdminInviteNotice('Registration link copied. Share it only with the intended admin.');
    } catch {
      setAdminInviteNotice('Copy is unavailable here. Select the link and copy it manually.');
    } finally {
      setCopyingAdminInvite(false);
    }
  }

  async function updateAccountRole(account: StoreAccount, role: StoreAccount['role']) {
    setAccountNotice('');
    try {
      await apiJson(`/api/admin/accounts/${account.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
      await loadAccounts();
      setAccountNotice(`${account.email} role updated. Their active sessions have been signed out.`);
    } catch (error) { setAccountNotice(error instanceof Error ? error.message : 'Could not update this account.'); }
  }

  async function resetAccountPassword(event: FormEvent) {
    event.preventDefault();
    if (!passwordResetAccount) return;
    if (resetPassword.length < 8 || resetPassword.length > 128) {
      setPasswordResetNotice('Use a password between 8 and 128 characters.');
      return;
    }
    if (resetPassword !== confirmResetPassword) {
      setPasswordResetNotice('The passwords do not match.');
      return;
    }
    setResettingPassword(true);
    setPasswordResetNotice('');
    try {
      const result = await apiJson<{ signedOut: boolean }>(`/api/admin/accounts/${passwordResetAccount.id}/password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: resetPassword }),
      });
      const email = passwordResetAccount.email;
      setPasswordResetAccount(null);
      setResetPassword('');
      setConfirmResetPassword('');
      if (result.signedOut) {
        setAuth('signed-out');
      } else {
        await loadAccounts();
        setAccountNotice(`Password reset for ${email}. Their active sessions have been signed out.`);
      }
    } catch (error) {
      setPasswordResetNotice(error instanceof Error ? error.message : 'Could not reset this password.');
    } finally {
      setResettingPassword(false);
    }
  }

  function closePasswordReset() {
    if (resettingPassword) return;
    setPasswordResetAccount(null);
    setResetPassword('');
    setConfirmResetPassword('');
    setPasswordResetNotice('');
  }

  async function removeAccount(account: StoreAccount) {
    if (!window.confirm(`Remove the account for ${account.email}? Active sessions will be signed out.`)) return;
    setAccountNotice('');
    try {
      await apiJson(`/api/admin/accounts/${account.id}`, { method: 'DELETE' });
      await loadAccounts();
      setAccountNotice(`${account.email} was removed.`);
    } catch (error) { setAccountNotice(error instanceof Error ? error.message : 'Could not remove this account.'); }
  }

  async function logout() {
    await apiJson('/api/admin/logout', { method: 'POST' }).catch(() => undefined);
    setAuth('signed-out');
  }

  async function upload(kind: 'image' | 'video', file?: File) {
    if (!file) return;
    setNotice('');
    setUploading(kind);
    try {
      const result = await apiJson<{ url: string }>('/api/admin/upload?kind=' + kind, {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      setDraft((current) => ({ ...current, [kind]: result.url }));
      setNotice((kind === 'image' ? 'Image' : 'Video') + ' uploaded. Save the product to publish it.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setUploading('');
    }
  }

  async function uploadGallery(files: FileList | null) {
    if (!files?.length) return;
    const selectedFiles = Array.from(files).slice(0, Math.max(0, 8 - draft.images.split('\n').filter(Boolean).length));
    if (!selectedFiles.length) { setNotice('A product gallery can contain up to 8 additional images.'); return; }
    setNotice('');
    setUploading('gallery');
    try {
      for (const file of selectedFiles) {
        const result = await apiJson<{ url: string }>('/api/admin/upload?kind=image', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        setDraft((current) => ({ ...current, images: [...current.images.split('\n').filter(Boolean), result.url].join('\n') }));
      }
      setNotice('Gallery images uploaded. Save the product to publish them.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Gallery upload failed.'); }
    finally { setUploading(''); }
  }

  function startCreatingProduct() {
    setCreatingProduct(true);
    setNotice('');
    setDraft({ name: '', category: categories[0]?.slug ?? '', sku: '', short: '', description: '', seoTitle: '', seoDescription: '', price: '', compareAt: '', inventoryQty: '0', variants: 'Default', features: '', image: '', images: '', imageAlt: '', video: '', inStock: false, featured: false, published: true });
  }

  async function createCategory(event: FormEvent) {
    event.preventDefault();
    setSavingCategory(true);
    setCategoryNotice('');
    try {
      await apiJson('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(categoryDraft),
      });
      await refresh();
      setCategoryDraft({ name: '', blurb: '', color: '#cdb892', primary: false, parentSlug: '' });
      setCategoryNotice('Category created and added to the storefront.');
      setShowCategoryForm(false);
    } catch (error) {
      setCategoryNotice(error instanceof Error ? error.message : 'Could not create the category.');
    } finally {
      setSavingCategory(false);
    }
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!creatingProduct && !selected) return;
    setSaving(true);
    setNotice('');
    try {
      const payload = {
        name: draft.name, category: draft.category, sku: draft.sku, short: draft.short, description: draft.description, seoTitle: draft.seoTitle, seoDescription: draft.seoDescription,
        price: Number(draft.price), compareAt: draft.compareAt ? Number(draft.compareAt) : null, inventoryQty: Number(draft.inventoryQty),
        images: draft.images.split('\n').map((value) => value.trim()).filter(Boolean),
        variants: draft.variants.split(',').map((value) => value.trim()).filter(Boolean), features: draft.features.split('\n').map((value) => value.trim()).filter(Boolean),
        inStock: draft.inStock, featured: draft.featured, published: draft.published, image: draft.image || null, imageAlt: draft.imageAlt, video: draft.video || null,
      };
      if (creatingProduct) {
        const result = await apiJson<{ product: { slug: string } }>('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        await refresh();
        setSlug(result.product.slug);
        setCreatingProduct(false);
        setNotice('Product created and saved to the storefront.');
      } else {
        await apiJson('/api/admin/products/' + selected!.slug, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        await refresh();
        setNotice('Product changes saved and published.');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  }

  if (auth === 'checking') return <main className="grid min-h-[60vh] place-items-center text-sm text-[#77736b]">Loading admin…</main>;
  if (auth === 'signed-out') return <Login onSuccess={(role, email) => { setStaffRole(role); setStaffEmail(email); setActiveSection(role === 'fulfillment' ? 'orders' : role === 'editor' ? 'products' : 'overview'); setAuth('signed-in'); }} />;

  const maxVisits = Math.max(1, ...(analytics?.daily.map((day) => day.visits) ?? [0]));
  const currentSection = sidebarItems.find((item) => item.id === activeSection) ?? sidebarItems[0];
  const permittedSections: Record<StaffRole, AdminSection[]> = {
    admin: ['overview', 'products', 'orders', 'customers', 'reviews', 'promotions', 'homepage', 'settings', 'accounts', 'activity'],
    editor: ['products', 'reviews', 'promotions', 'homepage', 'settings'],
    analyst: ['overview', 'activity'],
    fulfillment: ['orders'],
  };
  const visibleSidebarItems = sidebarItems.filter((item) => permittedSections[staffRole].includes(item.id));
  function navigateSection(section: AdminSection) {
    setActiveSection(section);
    setMobileSidebarOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#f5f4f0] md:flex">
      <aside className={`admin-sidebar fixed inset-y-0 left-0 z-40 flex w-80 max-w-[88vw] flex-col overflow-y-auto overscroll-contain border-r border-white/[0.08] px-4 py-5 text-white shadow-2xl transition-transform duration-200 md:sticky md:top-0 md:h-screen md:w-[288px] md:max-w-none md:translate-x-0 md:shadow-none ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex min-h-[68px] shrink-0 items-center justify-between border-b border-white/[0.08] px-2 pb-4">
          <div><img src="/kachi-logo-navbar.png" alt="KACHI" className="h-11 w-32 object-contain object-left" /><p className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#c8ae73]">Commerce workspace</p></div>
          <button aria-label="Close admin navigation" onClick={() => setMobileSidebarOpen(false)} className="grid size-9 place-items-center rounded-xl text-white/65 transition hover:bg-white/10 hover:text-white md:hidden"><X size={18} /></button>
        </div>
        <div className="mx-1 mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-3.5">
          <div className="flex items-center justify-between"><span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/45">Store status</span><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2 py-1 text-[9px] font-semibold text-emerald-300"><span className="size-1.5 rounded-full bg-emerald-400" />Online</span></div>
          <div className="mt-3 flex items-end justify-between gap-2"><div><p className="text-[10px] text-white/45">Registered customers</p><p className="mt-0.5 font-heading text-2xl font-semibold tracking-tight text-white">{customerAccounts.length.toLocaleString()}</p></div><span className="grid size-9 place-items-center rounded-xl bg-[#c8ae73]/10 text-[#e2c987]"><UsersRound size={17} /></span></div>
        </div>
        <nav aria-label="Admin sections" className="mt-4 flex-none space-y-1">
          {visibleSidebarItems.map((item, index) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            const groupStart = index === 0 || visibleSidebarItems[index - 1].group !== item.group;
            return <div key={item.id}>
              {groupStart && <p className={`${index === 0 ? 'mt-1' : 'mt-5'} mb-1.5 px-3 text-[9px] font-semibold uppercase tracking-[0.17em] text-white/35`}>{item.group}</p>}
              <button onClick={() => navigateSection(item.id)} aria-current={active ? 'page' : undefined} className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c8ae73] ${active ? 'bg-gradient-to-r from-[#c8ae73]/15 to-white/[0.045] text-[#ead399] ring-1 ring-inset ring-[#c8ae73]/20 shadow-[0_8px_24px_-18px_rgba(214,183,121,.55)]' : 'text-white/60 hover:bg-white/[0.055] hover:text-white'}`}>
                {active && <span className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-[#d7bc79]" />}
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg transition ${active ? 'bg-[#c8ae73]/15 text-[#e3c987]' : 'bg-white/[0.045] text-white/50 group-hover:bg-white/[0.08] group-hover:text-white/90'}`}><Icon size={17} strokeWidth={1.8} /></span>
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{item.label}</span><span className={`mt-0.5 block text-[10px] ${active ? 'text-white/55' : 'text-white/35'}`}>{item.detail}</span></span>
                {item.id === 'customers' && <span className={`min-w-7 rounded-full px-2 py-1 text-center text-[10px] font-semibold tabular-nums ${active ? 'bg-[#d7bc79]/15 text-[#ead399]' : 'bg-white/[0.07] text-white/65'}`}>{customerAccounts.length > 999 ? '999+' : customerAccounts.length}</span>}
              </button>
            </div>;
          })}
        </nav>
        <div className="mt-auto space-y-1 border-t border-white/[0.08] pt-4">
          <Link to="/" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium text-white/60 transition hover:bg-white/[0.055] hover:text-white"><Store size={16} />View storefront<ArrowUpRight size={14} className="ml-auto" /></Link>
          <button onClick={() => void logout()} className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-xs font-medium text-white/60 transition hover:bg-white/[0.055] hover:text-white"><LogOut size={16} />Sign out</button>
          <div className="mt-3 flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.035] p-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c8ae73]/15 text-[10px] font-bold text-[#e3c987]">{staffEmail.slice(0, 2).toUpperCase() || 'KA'}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-white/90">{staffEmail || 'KACHI Admin'}</span><span className="mt-0.5 block text-[10px] capitalize text-white/40">{staffRole === 'analyst' ? 'Analytics access' : staffRole === 'fulfillment' ? 'Order fulfillment' : staffRole === 'editor' ? 'Catalog editor' : 'Administrator'}</span></span><span className="size-2 shrink-0 rounded-full bg-emerald-400" /></div>
        </div>
      </aside>
      {mobileSidebarOpen && <button aria-label="Close admin navigation" onClick={() => setMobileSidebarOpen(false)} className="fixed inset-0 z-30 bg-black/45 md:hidden" />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 border-b border-[#e9e6df] bg-white/90 backdrop-blur-xl">
          <div className="flex min-h-[72px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button aria-label="Open admin navigation" aria-expanded={mobileSidebarOpen} onClick={() => setMobileSidebarOpen(true)} className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#e9e4d9] text-[#4c493f] hover:bg-[#f8f6f1] md:hidden"><Menu size={19} /></button>
              <div className="min-w-0"><p className="truncate text-[9px] font-semibold uppercase tracking-[0.17em] text-[#a18b5d]">KACHI / STORE WORKSPACE</p><h1 className="truncate font-heading text-lg font-semibold text-[#211f1a] sm:text-xl">{currentSection.label}</h1></div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-4"><span className={`hidden items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-semibold sm:inline-flex ${paypalConfig.enabled ? 'border-emerald-100 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}><span className={`size-1.5 rounded-full ${paypalConfig.enabled ? 'bg-emerald-500' : 'bg-amber-500'}`} />{paypalConfig.enabled ? `PayPal ${paypalConfig.mode}` : 'Checkout setup needed'}</span><span className="grid size-9 place-items-center rounded-full bg-[#eee8db] text-[10px] font-bold text-[#705d35]">KA</span></div>
          </div>
        </header>
      <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 sm:py-9 lg:px-9">
        <section id="overview" aria-labelledby="traffic-heading" hidden={activeSection !== 'overview'}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Traffic overview</p><h2 id="traffic-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Store activity</h2></div><div className="flex items-center gap-2"><label className="sr-only" htmlFor="analytics-range">Analytics period</label><select id="analytics-range" value={analyticsDays} onChange={(event) => setAnalyticsDays(Number(event.target.value))} className="min-h-10 rounded-full border border-[#ddd7ca] bg-white px-3 text-xs font-semibold text-[#504b40]"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select><button onClick={() => void exportAnalytics()} disabled={exporting} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ddd7ca] bg-white px-4 text-xs font-semibold text-[#504b40] hover:bg-[#faf8f3] disabled:opacity-50">{exporting ? 'Exporting…' : 'Export CSV'}</button><button onClick={() => void loadAnalytics()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white hover:bg-[#3a3529]"><RefreshCw size={14} />Refresh</button></div></div>
          {analyticsError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{analyticsError}</p>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[[`Sessions · ${analyticsDays} days`, analytics?.summary.sessions ?? 0], [`Page views · ${analyticsDays} days`, analytics?.summary.pageViews ?? 0], [`Added to bag · ${analyticsDays} days`, analytics?.summary.addsToBag ?? 0], ['Visits today', analytics?.summary.visitsToday ?? 0], [`Orders · ${analyticsDays} days`, analytics?.sales?.orders ?? 0], [`Paid sales · ${analyticsDays} days`, analytics?.sales?.revenueByCurrency.map((entry) => fmt(entry.total, entry.currency)).join(' / ') || fmt(0, settingsDraft.currency)]].map(([label, value]) => <div key={label} className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><p className="text-xs font-medium text-[#77736b]">{label}</p><p className="mt-2 font-heading text-3xl font-semibold text-[#211f1a]">{value}</p></div>)}
          </div>
          <p className="mt-2 text-[10px] text-[#858075]">Paid sales include PayPal confirmed payments only and are grouped by currency.</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="flex items-center gap-2 text-sm font-semibold text-[#343129]"><BarChart3 size={16} className="text-[#9c8658]" />Daily page views · {Math.min(analyticsDays, 30)} days</h3><div className="mt-5 flex h-32 items-end gap-1.5 sm:gap-2">{(analytics?.daily ?? []).map((day) => <div key={day.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={day.date + ': ' + day.visits + ' visits'}><span className="text-[9px] text-[#888274]">{day.visits || ''}</span><div className="w-full rounded-t-md bg-[#cfb77f]" style={{ height: Math.max(3, (day.visits / maxVisits) * 88) + '%' }} /><span className="text-[8px] text-[#999387]">{day.date.slice(5)}</span></div>)}</div></section>
            <section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Most viewed pages · {analyticsDays} days</h3><ol className="mt-3 divide-y divide-[#f0ede7]">{(analytics?.topPages ?? []).slice(0, 6).map((page) => <li key={page.path} className="flex justify-between gap-3 py-2 text-xs"><span className="truncate text-[#615d54]">{page.path}</span><span className="font-semibold text-[#28261f]">{page.count}</span></li>)}</ol>{!analytics?.topPages.length && <p className="mt-3 text-xs text-[#888274]">Page views will appear here as people browse.</p>}</section>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Product interest · {analyticsDays} days</h3><p className="mt-1 text-[10px] text-[#858075]">Product views plus add-to-bag actions</p><ol className="mt-2 divide-y divide-[#f0ede7]">{(analytics?.topProducts ?? []).slice(0, 6).map((item) => <li key={item.slug} className="flex justify-between gap-3 py-2 text-xs"><span className="truncate text-[#615d54]">{products.find((product) => product.slug === item.slug)?.name ?? item.slug}</span><span className="font-semibold text-[#28261f]">{item.count}</span></li>)}</ol>{!analytics?.topProducts.length && <p className="mt-3 text-xs text-[#888274]">Product views and add-to-bag activity will appear here.</p>}</section>
            <section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Recent activity</h3><ol className="mt-3 divide-y divide-[#f0ede7]">{(analytics?.recent ?? []).slice(0, 7).map((row, index) => <li key={String(row.at) + '-' + index} className="flex items-center justify-between gap-3 py-2 text-xs"><span className="truncate text-[#615d54]">{row.kind === 'visit' ? 'Viewed ' + row.path : 'Added ' + (products.find((product) => product.slug === row.slug)?.name ?? row.slug) + ' to bag'}</span><time className="shrink-0 text-[#969084]">{new Date(row.at).toLocaleString()}</time></li>)}</ol>{!analytics?.recent.length && <p className="mt-3 text-xs text-[#888274]">New sessions will appear here.</p>}</section>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-[#858075]">Analytics use a temporary browser-session ID. The dashboard stores page paths and product activity, not names, email addresses, IP addresses, or referrers.</p>
        </section>

        <section id="products" aria-labelledby="products-heading" hidden={activeSection !== 'products'}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Catalog editor</p><h2 id="products-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Products, prices &amp; media</h2><p className="mt-2 max-w-2xl text-sm text-[#77736b]">Create categories and products here, then manage pricing, inventory, images and visibility.</p></div><div className="flex flex-wrap items-center gap-2"><span className="mr-1 text-xs text-[#858075]">{products.length} products · {categories.length} categories</span><button type="button" onClick={() => { setCategoryNotice(''); setShowCategoryForm(true); }} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ded9ce] bg-white px-4 text-xs font-semibold text-[#514d44] transition hover:bg-[#faf8f3]"><Tag size={14} />New category</button><button type="button" onClick={() => creatingProduct ? setCreatingProduct(false) : startCreatingProduct()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white transition hover:bg-[#3a3529]"><Package size={14} />{creatingProduct ? 'Cancel product' : 'Create product'}</button></div></div>
          <details className="mb-5 rounded-2xl border border-[#e9e4d9] bg-white p-4 sm:p-5">
            <summary className="cursor-pointer text-sm font-semibold text-[#343129]">Browse category structure <span className="ml-2 text-xs font-normal text-[#858075]">{categories.length} categories</span></summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{categories.filter((category) => !category.parentSlug).map((parent) => <div key={parent.slug} className="rounded-xl border border-[#eeeae2] bg-[#faf9f6] p-3"><a href={`/collections/${parent.slug}`} className="text-sm font-semibold text-[#514735] underline decoration-[#cdbb91] underline-offset-4">{parent.name}</a><div className="mt-2 flex flex-wrap gap-1.5">{categories.filter((child) => child.parentSlug === parent.slug).map((child) => <a key={child.slug} href={`/collections/${child.slug}`} className="rounded-full border border-[#e3dccd] bg-white px-2.5 py-1 text-xs text-[#615747] hover:border-[#b9a46e]">{child.name}</a>)}</div></div>)}</div>
          </details>
          <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="hidden overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white lg:block"><label className="block border-b border-[#eeeae2] p-3"><span className="sr-only">Search products</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a product" className="min-h-10 w-full rounded-lg bg-[#f6f4ef] px-3 text-sm outline-none focus:ring-2 focus:ring-[#d6b779]/30" /></label><div className="max-h-[660px] overflow-y-auto p-2">{filtered.map((product) => <button key={product.slug} onClick={() => { setCreatingProduct(false); setSlug(product.slug); }} className={'mb-1 w-full rounded-xl px-3 py-3 text-left transition ' + (!creatingProduct && product.slug === selected?.slug ? 'bg-[#f2ede1] text-[#28251d]' : 'text-[#615d54] hover:bg-[#faf8f3]')}><span className="block text-xs font-semibold">{product.name}</span><span className="mt-1 block text-[10px] text-[#8a857a]">{categories.find((category) => category.slug === product.category)?.name}</span></button>)}</div></aside>
            <div className="min-w-0">
              {!creatingProduct && <label className="mb-3 block lg:hidden"><span className="mb-1 block text-xs font-semibold text-[#49463f]">Select product</span><select value={selected?.slug ?? ''} onChange={(event) => { setCreatingProduct(false); setSlug(event.target.value); }} className="min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm">{products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}</select></label>}
              {(selected || creatingProduct) && <form onSubmit={saveProduct} className="rounded-2xl border border-[#e9e4d9] bg-white p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eeeae2] pb-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9c8658]">{creatingProduct ? 'New catalog item' : `${categories.find((category) => category.slug === selected?.category)?.name ?? ''} · ${selected?.sku ?? ''}`}</p><h3 className="mt-1 font-heading text-xl font-semibold text-[#25231e]">{creatingProduct ? 'Create a product' : selected?.name}</h3></div><span className="rounded-full bg-[#f2ede1] px-3 py-1.5 text-[10px] font-semibold text-[#746342]">{creatingProduct ? 'New product' : selected?.published ? 'Published' : 'Draft'}</span></div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <label className="text-xs font-semibold text-[#49463f]">Product name<input required maxLength={120} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
                  <label className="text-xs font-semibold text-[#49463f]">SKU<input required maxLength={80} value={draft.sku} onChange={(event) => setDraft((current) => ({ ...current, sku: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
                  <label className="text-xs font-semibold text-[#49463f]">Category<select required value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm font-normal outline-none focus:border-[#a48a55]"><CategoryOptions categories={categories} /></select></label>
                </div>
                  <label className="mt-4 block text-xs font-semibold text-[#49463f]">Short description<input required maxLength={400} value={draft.short} onChange={(event) => setDraft((current) => ({ ...current, short: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
                <label className="mt-4 block text-xs font-semibold text-[#49463f]">Product description<textarea rows={3} maxLength={8000} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} className="mt-2 w-full rounded-xl border border-[#ded9ce] px-3 py-3 text-sm font-normal leading-relaxed outline-none focus:border-[#a48a55]" /></label>
                <details className="mt-4 rounded-xl border border-[#eeeae2] bg-[#faf9f6] px-4 py-3"><summary className="cursor-pointer text-xs font-semibold text-[#49463f]">Search result details</summary><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-[#49463f]">SEO title<input maxLength={160} value={draft.seoTitle} onChange={(event) => setDraft((current) => ({ ...current, seoTitle: event.target.value }))} className="mt-2 min-h-10 w-full rounded-lg border border-[#ded9ce] bg-white px-3 text-xs font-normal" /></label><label className="text-xs font-semibold text-[#49463f]">SEO description<textarea rows={2} maxLength={320} value={draft.seoDescription} onChange={(event) => setDraft((current) => ({ ...current, seoDescription: event.target.value }))} className="mt-2 w-full rounded-lg border border-[#ded9ce] bg-white px-3 py-2 text-xs font-normal" /></label></div></details>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-[#49463f]">Price<input required type="number" min="0" max="1000000" step="0.01" value={draft.price} onChange={(event) => setDraft((current) => ({ ...current, price: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-base font-semibold outline-none focus:border-[#a48a55]" /></label>
                  <label className="text-xs font-semibold text-[#49463f]">Compare-at price<input type="number" min="0" max="1000000" step="0.01" value={draft.compareAt} onChange={(event) => setDraft((current) => ({ ...current, compareAt: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
                  <label className="text-xs font-semibold text-[#49463f]">Inventory quantity<input required type="number" min="0" max="1000000" step="1" value={draft.inventoryQty} onChange={(event) => setDraft((current) => ({ ...current, inventoryQty: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
                </div>
                <div className="mt-4 flex flex-wrap gap-3">{([['inStock', 'Available to buy'], ['featured', 'Feature on home'], ['published', 'Visible in store']] as const).map(([field, label]) => <label key={field} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#e9e4d9] bg-[#faf9f6] px-3 text-xs font-medium text-[#514d44]"><input type="checkbox" checked={draft[field]} onChange={(event) => setDraft((current) => ({ ...current, [field]: event.target.checked }))} className="accent-[#8b713d]" />{label}</label>)}</div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-[#49463f]">Variants <span className="font-normal text-[#858075]">(separate with commas)</span><input value={draft.variants} onChange={(event) => setDraft((current) => ({ ...current, variants: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label><label className="text-xs font-semibold text-[#49463f]">Features <span className="font-normal text-[#858075]">(one per line)</span><textarea rows={2} value={draft.features} onChange={(event) => setDraft((current) => ({ ...current, features: event.target.value }))} className="mt-2 w-full rounded-xl border border-[#ded9ce] px-3 py-2 text-sm font-normal outline-none focus:border-[#a48a55]" /></label></div>
                <div className="mt-6 grid gap-5 xl:grid-cols-2">
                  <div className="rounded-2xl border border-[#eeeae2] bg-[#faf9f6] p-4"><h4 className="flex items-center gap-2 text-sm font-semibold text-[#343129]"><ImagePlus size={16} className="text-[#9c8658]" />Product image</h4>{draft.image && <img src={draft.image} alt={draft.imageAlt || draft.name || 'New product'} className="mt-3 aspect-[4/3] w-full rounded-xl bg-white object-contain" />}<label className="mt-3 block text-xs font-medium text-[#615d54]">Upload JPG, PNG or WebP<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; void upload('image', file); }} className="mt-2 block w-full text-xs file:mr-3 file:min-h-10 file:rounded-full file:border-0 file:bg-[#e9e2d2] file:px-4 file:text-xs file:font-semibold file:text-[#4e4739] hover:file:bg-[#dfd2b5]" /></label>{uploading === 'image' && <p className="mt-2 text-xs text-[#8a7447]">Uploading image…</p>}<div className="mt-4 border-t border-[#e9e4d9] pt-3"><label className="block text-xs font-semibold text-[#49463f]">Additional gallery images<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => { const files = event.currentTarget.files; event.currentTarget.value = ''; void uploadGallery(files); }} className="mt-2 block w-full text-xs" /></label><p className="mt-1 text-[10px] text-[#858075]">Up to 8 additional images. The first image is the cover.</p>{uploading === 'gallery' && <p className="mt-2 text-xs text-[#8a7447]">Uploading gallery…</p>}{draft.images && <div className="mt-3 grid grid-cols-4 gap-2">{draft.images.split('\n').filter(Boolean).map((image, index) => <div key={image} className="relative overflow-hidden rounded-lg border border-[#e9e4d9]"><img src={image} alt={`Gallery image ${index + 1}`} className="aspect-square w-full object-cover" /><button type="button" aria-label={`Remove gallery image ${index + 1}`} onClick={() => setDraft((current) => ({ ...current, images: current.images.split('\n').filter((entry) => entry && entry !== image).join('\n') }))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white text-sm font-bold text-red-700 shadow">×</button></div>)}</div>}</div>{draft.image && <button type="button" onClick={() => setDraft((current) => ({ ...current, image: '' }))} className="mt-3 text-xs font-semibold text-red-700 underline underline-offset-4">Remove image</button>}<label className="mt-4 block text-xs font-medium text-[#615d54]">Image description<input value={draft.imageAlt} onChange={(event) => setDraft((current) => ({ ...current, imageAlt: event.target.value }))} maxLength={240} className="mt-2 min-h-10 w-full rounded-lg border border-[#ded9ce] bg-white px-3 text-sm outline-none focus:border-[#a48a55]" /></label></div>
                  <div className="rounded-2xl border border-[#eeeae2] bg-[#faf9f6] p-4"><h4 className="flex items-center gap-2 text-sm font-semibold text-[#343129]"><Video size={16} className="text-[#9c8658]" />Product video</h4>{draft.video && <video src={draft.video} controls preload="metadata" className="mt-3 aspect-video w-full rounded-xl bg-black" />}<label className="mt-3 block text-xs font-medium text-[#615d54]">Upload MP4 or WebM · up to 50 MB<input type="file" accept="video/mp4,video/webm" onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; void upload('video', file); }} className="mt-2 block w-full text-xs file:mr-3 file:min-h-10 file:rounded-full file:border-0 file:bg-[#e9e2d2] file:px-4 file:text-xs file:font-semibold file:text-[#4e4739] hover:file:bg-[#dfd2b5]" /></label>{uploading === 'video' && <p className="mt-2 text-xs text-[#8a7447]">Uploading video…</p>}{draft.video && <button type="button" onClick={() => setDraft((current) => ({ ...current, video: '' }))} className="mt-3 text-xs font-semibold text-red-700 underline underline-offset-4">Remove video</button>}<p className="mt-4 text-xs leading-relaxed text-[#858075]">Videos appear on the product detail page after you save.</p></div>
                </div>
                {notice && <p role="status" className="mt-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{notice}</p>}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] text-[#858075]">All changes are stored on this server.</p><button disabled={saving || Boolean(uploading)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-50"><Save size={15} />{saving ? (creatingProduct ? 'Creating…' : 'Saving…') : creatingProduct ? 'Create product' : 'Save product'}</button></div>
              </form>}
            </div>
          </div>
          {categoryNotice && !showCategoryForm && <p role="status" className="mt-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{categoryNotice}</p>}
        </section>

        {showCategoryForm && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingCategory) setShowCategoryForm(false); }}>
          <form role="dialog" aria-modal="true" aria-labelledby="create-category-heading" onSubmit={(event) => void createCategory(event)} className="w-full max-w-lg rounded-2xl border border-[#e9e4d9] bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><span className="grid size-10 place-items-center rounded-xl bg-[#f2ede1] text-[#816b3e]"><Tag size={18} /></span><h3 id="create-category-heading" className="mt-4 font-heading text-xl font-semibold text-[#25231e]">Create a category</h3><p className="mt-1 text-sm text-[#77736b]">A new collection will appear in the shop navigation and category filters.</p></div><button type="button" aria-label="Close category form" onClick={() => setShowCategoryForm(false)} className="grid size-9 place-items-center rounded-full text-[#77736b] hover:bg-[#f5f3ef]"><X size={17} /></button></div>
            <label className="mt-5 block text-xs font-semibold text-[#49463f]">Category name<input required maxLength={80} autoFocus value={categoryDraft.name} onChange={(event) => setCategoryDraft((current) => ({ ...current, name: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
            <label className="mt-3 block text-xs font-semibold text-[#49463f]">Parent category<select value={categoryDraft.parentSlug} onChange={(event) => setCategoryDraft((current) => ({ ...current, parentSlug: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm font-normal outline-none focus:border-[#a48a55]"><option value="">Main category</option>{categories.filter((category) => !category.parentSlug).map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
            <label className="mt-3 block text-xs font-semibold text-[#49463f]">Short description<textarea rows={2} maxLength={240} value={categoryDraft.blurb} onChange={(event) => setCategoryDraft((current) => ({ ...current, blurb: event.target.value }))} className="mt-2 w-full rounded-xl border border-[#ded9ce] px-3 py-2 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
            <div className="mt-3 flex items-center gap-3"><label className="text-xs font-semibold text-[#49463f]">Category color<input aria-label="Category color" type="color" value={categoryDraft.color} onChange={(event) => setCategoryDraft((current) => ({ ...current, color: event.target.value }))} className="mt-2 block h-10 w-16 cursor-pointer rounded-lg border border-[#ded9ce] bg-white p-1" /></label><label className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full border border-[#e9e4d9] bg-[#faf9f6] px-3 text-xs font-medium text-[#514d44]"><input type="checkbox" checked={categoryDraft.primary} onChange={(event) => setCategoryDraft((current) => ({ ...current, primary: event.target.checked }))} className="accent-[#8b713d]" />Highlight on homepage</label></div>
            {categoryNotice && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{categoryNotice}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={savingCategory} onClick={() => setShowCategoryForm(false)} className="min-h-10 rounded-full border border-[#ded9ce] px-4 text-xs font-semibold text-[#514d44] disabled:opacity-50">Cancel</button><button type="submit" disabled={savingCategory} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white disabled:opacity-50"><Tag size={14} />{savingCategory ? 'Creating…' : 'Create category'}</button></div>
          </form>
        </div>}

        <section id="orders" aria-labelledby="orders-heading" hidden={activeSection !== 'orders'}>
          <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Sales and fulfillment</p><h2 id="orders-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Orders</h2><p className="mt-2 text-sm text-[#77736b]">Review PayPal payment state, move orders through fulfillment, and add tracking.</p></div>
          {orderNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{orderNotice}</p>}
          {orders.length ? (
            <div className="overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white">
              <div className="flex items-center justify-between border-b border-[#eeeae2] px-5 py-4"><div><h3 className="text-sm font-semibold text-[#343129]">All orders</h3><p className="mt-1 text-xs text-[#858075]">{orders.length} total</p></div><button onClick={() => void loadOrders()} className="text-xs font-semibold text-[#6d5933] underline underline-offset-4">Refresh</button></div>
              <div className="divide-y divide-[#f0ede7]">
                {orders.map((order) => (
                  <article key={order.id} className="grid gap-5 p-5 xl:grid-cols-[1fr_1fr_.8fr_1fr]">
                    <div><p className="text-xs font-bold text-[#302d26]">{order.orderNumber || order.id.slice(0, 8).toUpperCase()}</p><p className="mt-1 text-xs text-[#77736b]">{new Date(order.createdAt).toLocaleString()}</p><p className="mt-3 text-sm font-semibold text-[#343129]">{order.customer.name}</p><p className="text-xs text-[#858075]">{order.customer.email}</p>{order.address && <p className="mt-3 text-xs leading-relaxed text-[#77736b]">{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city}{order.address.region ? `, ${order.address.region}` : ''} {order.address.postalCode}<br />{order.address.country}</p>}</div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-[#858075]">Items</p><ul className="mt-2 space-y-2 text-xs text-[#514d44]">{order.items.map((item, index) => <li key={index}>{item.quantity} × {item.name}<span className="block text-[10px] text-[#969084]">{item.variant} · {fmt(item.lineTotal, order.currency)}</span></li>)}</ul></div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-[#858075]">Order total</p><p className="mt-2 text-base font-bold text-[#28261f]">{fmt(order.total, order.currency)}</p><dl className="mt-2 space-y-1 text-[10px] text-[#77736b]"><div className="flex justify-between gap-2"><dt>Subtotal</dt><dd>{fmt(order.subtotal, order.currency)}</dd></div><div className="flex justify-between gap-2"><dt>Discount</dt><dd>−{fmt(order.discount, order.currency)}</dd></div><div className="flex justify-between gap-2"><dt>Shipping · tax</dt><dd>{fmt(order.shipping, order.currency)} · {fmt(order.tax, order.currency)}</dd></div></dl><span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${order.paymentStatus === 'paid' ? 'bg-emerald-50 text-emerald-800' : order.paymentStatus === 'refunded' ? 'bg-slate-100 text-slate-700' : 'bg-amber-50 text-amber-800'}`}>{order.paymentStatus.replace(/_/g, ' ')}</span></div>
                    <div className="space-y-3">{order.paymentStatus === 'refunded' ? <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold capitalize text-slate-700">Refunded</p> : order.paymentStatus === 'refund_pending' ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Refund processing</p> : <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#858075]">Fulfillment status<select value={order.status} onChange={(event) => void updateOrder(order.id, { status: event.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-[#ded9ce] bg-white px-2 text-xs font-medium capitalize text-[#343129]">{(order.paymentStatus === 'paid' ? ['processing', 'packed', 'shipped', 'delivered'] : ['pending_payment', 'cancelled']).map((status) => <option key={status} value={status}>{status.replace(/_/g, ' ')}</option>)}</select></label>}{order.paymentStatus === 'paid' && <label className="block text-[10px] font-semibold uppercase tracking-wide text-[#858075]">Tracking number<input defaultValue={order.trackingNumber ?? ''} onBlur={(event) => { if (event.currentTarget.value !== (order.trackingNumber ?? '')) void updateOrder(order.id, { trackingNumber: event.currentTarget.value }); }} placeholder="Add tracking" className="mt-1 min-h-10 w-full rounded-lg border border-[#ded9ce] px-2 text-xs font-normal normal-case outline-none focus:border-[#a48a55]" /></label>}{staffRole === 'admin' && order.paymentStatus === 'paid' && <button type="button" disabled={refundingOrder === order.id} onClick={() => void refundOrder(order)} className="min-h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-800 disabled:opacity-50">{refundingOrder === order.id ? 'Contacting PayPal…' : 'Issue full PayPal refund'}</button>}</div>
                  </article>
                ))}
              </div>
            </div>
          ) : <div className="rounded-2xl border border-dashed border-[#d9d3c6] bg-white px-6 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#806b40]"><ClipboardList size={21} /></span><h3 className="mt-4 font-heading text-lg font-semibold text-[#343129]">No orders yet</h3><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#77736b]">Orders show here after a customer completes PayPal checkout. Add PayPal server credentials in `.env` and configure shipping rates to start accepting orders.</p></div>}
        </section>

        <section id="customers" aria-labelledby="customers-heading" hidden={activeSection !== 'customers'}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Customer relationship management</p><h2 id="customers-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Customers</h2><p className="mt-2 text-sm text-[#77736b]">Track registered customers, repeat purchases, and recent order activity.</p></div>
            <button type="button" onClick={() => { void loadAccounts(); void loadOrders(); }} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ddd7ca] bg-white px-4 text-xs font-semibold text-[#504b40] transition hover:bg-[#faf8f3]"><RefreshCw size={14} />Refresh</button>
          </div>
          {accountNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{accountNotice}</p>}
          {orderNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{orderNotice}</p>}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Registered customers', customerAccounts.length],
              ['Repeat customers', repeatCustomerCount],
              ['Joined in 30 days', customersJoinedRecently],
              ['Customer orders', orders.filter((order) => customerAccounts.some((account) => account.email.toLowerCase() === order.customer.email.toLowerCase())).length],
            ].map(([label, value]) => <div key={label} className="rounded-2xl border border-[#e9e4d9] bg-white p-4 sm:p-5"><p className="text-xs font-medium text-[#77736b]">{label}</p><p className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[#211f1a]">{value}</p></div>)}
          </div>
          <section className="mt-5 overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeae2] px-4 py-4 sm:px-5">
              <div><h3 className="text-sm font-semibold text-[#343129]">Customer directory</h3><p className="mt-1 text-xs text-[#858075]">{filteredCustomers.length} of {customerAccounts.length} customers</p></div>
              <label className="relative block w-full sm:max-w-xs"><span className="sr-only">Search customers</span><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#999386]" /><input type="search" value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} placeholder="Search name or email" className="min-h-10 w-full rounded-full border border-[#e3ded3] bg-[#fbfaf7] pl-9 pr-4 text-xs outline-none transition placeholder:text-[#aaa498] focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/15" /></label>
            </div>
            {filteredCustomers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[740px] text-left"><thead className="bg-[#fbfaf7] text-[9px] font-semibold uppercase tracking-[0.12em] text-[#898478]"><tr><th className="px-5 py-3">Customer</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Paid spend</th><th className="px-4 py-3">Last order</th><th className="px-5 py-3"><span className="sr-only">Account controls</span></th></tr></thead><tbody className="divide-y divide-[#f0ede7]">{filteredCustomers.map((customer) => {
              const customerOrders = customerOrdersByEmail.get(customer.email.toLowerCase()) ?? [];
              const paidByCurrency = new Map<string, number>();
              for (const order of customerOrders) if (order.paymentStatus === 'paid') paidByCurrency.set(order.currency, (paidByCurrency.get(order.currency) ?? 0) + order.total);
              const paidSpend = Array.from(paidByCurrency, ([currency, total]) => fmt(total, currency)).join(' / ') || '—';
              const lastOrder = customerOrders.reduce<StoreOrder | null>((latest, order) => !latest || order.createdAt > latest.createdAt ? order : latest, null);
              return <tr key={customer.id} className="transition hover:bg-[#fcfbf8]"><td className="px-5 py-4"><p className="max-w-[240px] truncate text-xs font-semibold text-[#343129]">{customer.name}</p><p className="mt-1 max-w-[240px] truncate text-[10px] text-[#858075]">{customer.email}</p></td><td className="px-4 py-4 text-xs text-[#615d54]">{new Date(customer.createdAt).toLocaleDateString()}</td><td className="px-4 py-4"><span className="rounded-full bg-[#f5f2ea] px-2.5 py-1 text-[10px] font-semibold tabular-nums text-[#685834]">{customerOrders.length}</span></td><td className="px-4 py-4 text-xs font-semibold tabular-nums text-[#343129]">{paidSpend}</td><td className="px-4 py-4 text-xs text-[#615d54]">{lastOrder ? new Date(lastOrder.createdAt).toLocaleDateString() : 'No orders yet'}</td><td className="px-5 py-4 text-right"><button type="button" onClick={() => navigateSection('accounts')} className="whitespace-nowrap text-[10px] font-semibold text-[#6d5933] underline underline-offset-4">Account controls</button></td></tr>;
            })}</tbody></table></div> : <div className="px-5 py-12 text-center"><span className="mx-auto grid size-11 place-items-center rounded-xl bg-[#f4f0e6] text-[#826e41]"><UserRound size={19} /></span><h3 className="mt-3 text-sm font-semibold text-[#343129]">{customerAccounts.length ? 'No matching customers' : 'No registered customers yet'}</h3><p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#858075]">{customerAccounts.length ? 'Try another name or email search.' : 'Customer profiles will appear here when shoppers register for an account.'}</p></div>}
          </section>
        </section>

        <section id="reviews" aria-labelledby="reviews-heading" hidden={activeSection !== 'reviews'}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Customer feedback</p><h2 id="reviews-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Product reviews</h2><p className="mt-2 text-sm text-[#77736b]">Only reviews from confirmed customers reach the storefront after approval.</p></div><button onClick={() => void loadReviews()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ddd7ca] bg-white px-4 text-xs font-semibold text-[#504b40]"><RefreshCw size={14} />Refresh</button></div>
          {reviewNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{reviewNotice}</p>}
          <div className="mb-4 grid gap-3 sm:grid-cols-3">{(['pending', 'approved', 'rejected'] as const).map((status) => <div key={status} className="rounded-2xl border border-[#e9e4d9] bg-white p-4"><p className="text-xs capitalize text-[#77736b]">{status} reviews</p><p className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">{reviews.filter((review) => review.status === status).length}</p></div>)}</div>
          {reviews.length ? <div className="space-y-3">{reviews.map((review) => <article key={review.id} className="rounded-2xl border border-[#e9e4d9] bg-white p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-[#343129]">{products.find((product) => product.slug === review.productSlug)?.name ?? review.productSlug}</p><p className="mt-1 flex items-center gap-2 text-[10px] text-[#858075]"><span className="tracking-wider text-[#9c7c36]">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span><span>{new Date(review.createdAt).toLocaleDateString()}</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">Verified purchase</span></p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${review.status === 'approved' ? 'bg-emerald-50 text-emerald-800' : review.status === 'rejected' ? 'bg-slate-100 text-slate-700' : 'bg-amber-50 text-amber-900'}`}>{review.status}</span></div><p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#514d44]">{review.comment}</p><div className="mt-4 flex flex-wrap gap-2">{review.status !== 'approved' && <button type="button" disabled={reviewBusy === review.id} onClick={() => void moderateReview(review, 'approved')} className="min-h-9 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white disabled:opacity-50">Approve</button>}{review.status !== 'rejected' && <button type="button" disabled={reviewBusy === review.id} onClick={() => void moderateReview(review, 'rejected')} className="min-h-9 rounded-full border border-[#ddd7ca] px-4 text-xs font-semibold text-[#514d44] disabled:opacity-50">Reject</button>}{review.status !== 'pending' && <button type="button" disabled={reviewBusy === review.id} onClick={() => void moderateReview(review, 'pending')} className="min-h-9 rounded-full border border-[#ddd7ca] px-4 text-xs font-semibold text-[#514d44] disabled:opacity-50">Return to pending</button>}<button type="button" disabled={reviewBusy === review.id} onClick={() => void deleteReview(review)} className="min-h-9 rounded-full border border-red-200 px-4 text-xs font-semibold text-red-800 disabled:opacity-50">Remove</button></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-[#d9d3c6] bg-white px-6 py-14 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#806b40]"><MessageSquareQuote size={21} /></span><h3 className="mt-4 font-heading text-lg font-semibold text-[#343129]">No reviews to moderate</h3><p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#77736b]">Verified customer reviews will appear here after purchase.</p></div>}
        </section>

        <section id="promotions" aria-labelledby="promotions-heading" hidden={activeSection !== 'promotions'}>
          <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Merchandising</p><h2 id="promotions-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Promotions and discount codes</h2><p className="mt-2 text-sm text-[#77736b]">Create a percentage or fixed discount, set a minimum spend, and schedule the offer.</p></div>
          {promotionNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{promotionNotice}</p>}
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(280px,.8fr)_minmax(0,1.2fr)]">
            <form onSubmit={createPromotion} className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Create discount</h3><label className="mt-4 block text-xs font-semibold text-[#49463f]">Code<input required minLength={3} maxLength={24} value={promotionDraft.code} onChange={(event) => setPromotionDraft((current) => ({ ...current, code: event.target.value.toUpperCase() }))} placeholder="WELCOME10" className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm uppercase outline-none focus:border-[#a48a55]" /></label><label className="mt-3 block text-xs font-semibold text-[#49463f]">Description<input maxLength={240} value={promotionDraft.description} onChange={(event) => setPromotionDraft((current) => ({ ...current, description: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label><div className="mt-3 grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-[#49463f]">Discount<select value={promotionDraft.kind} onChange={(event) => setPromotionDraft((current) => ({ ...current, kind: event.target.value as 'percent' | 'fixed' }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm"><option value="percent">Percent</option><option value="fixed">Fixed amount</option></select></label><label className="text-xs font-semibold text-[#49463f]">Value<input required type="number" min="0.01" max={promotionDraft.kind === 'percent' ? 100 : 1000000} step="0.01" value={promotionDraft.value} onChange={(event) => setPromotionDraft((current) => ({ ...current, value: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm" /></label></div><label className="mt-3 block text-xs font-semibold text-[#49463f]">Minimum spend ({settingsDraft.currency})<input type="number" min="0" step="0.01" value={promotionDraft.minSubtotal} onChange={(event) => setPromotionDraft((current) => ({ ...current, minSubtotal: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm" /></label><div className="mt-3 grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-[#49463f]">Starts<input type="datetime-local" value={promotionDraft.startsAt} onChange={(event) => setPromotionDraft((current) => ({ ...current, startsAt: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-2 text-xs" /></label><label className="text-xs font-semibold text-[#49463f]">Ends<input type="datetime-local" value={promotionDraft.endsAt} onChange={(event) => setPromotionDraft((current) => ({ ...current, endsAt: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-2 text-xs" /></label></div><label className="mt-3 flex items-center gap-2 text-xs font-medium text-[#514d44]"><input type="checkbox" checked={promotionDraft.active} onChange={(event) => setPromotionDraft((current) => ({ ...current, active: event.target.checked }))} className="accent-[#8b713d]" />Publish this promotion</label><button disabled={savingPromotion} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} />Create code</button></form>
            <div className="overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white"><div className="flex items-center justify-between border-b border-[#eeeae2] px-5 py-4"><div><h3 className="text-sm font-semibold text-[#343129]">Discount codes</h3><p className="mt-1 text-xs text-[#858075]">{promotions.length} total</p></div><button onClick={() => void loadPromotions()} className="text-xs font-semibold text-[#6d5933] underline underline-offset-4">Refresh</button></div>{promotions.length ? <ul className="divide-y divide-[#f0ede7]">{promotions.map((promotion) => <li key={promotion.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-mono text-sm font-bold tracking-wider text-[#343129]">{promotion.code}</p><p className="mt-1 text-xs text-[#77736b]">{promotion.kind === 'percent' ? `${promotion.value}% off` : `${fmt(promotion.value, settingsDraft.currency)} off`} · {promotion.description || 'No description'}</p><p className="mt-1 text-[10px] text-[#969084]">{promotion.startsAt ? new Date(promotion.startsAt).toLocaleString() : 'Starts now'}{promotion.endsAt ? ` – ${new Date(promotion.endsAt).toLocaleString()}` : ' · No end date'} · {promotion.uses} uses</p></div><div className="flex items-center gap-3"><label className="flex items-center gap-2 text-xs text-[#615d54]"><input type="checkbox" checked={promotion.active} onChange={(event) => void savePromotions(promotions.map((item) => item.id === promotion.id ? { ...item, active: event.target.checked } : item))} className="accent-[#8b713d]" />Active</label><button type="button" onClick={() => void savePromotions(promotions.filter((item) => item.id !== promotion.id))} className="text-xs font-semibold text-red-700 underline underline-offset-4">Delete</button></div></li>)}</ul> : <p className="px-5 py-10 text-sm text-[#858075]">No discount codes yet.</p>}</div>
          </div>
        </section>

        <section id="homepage" aria-labelledby="homepage-heading" hidden={activeSection !== 'homepage'}>
          <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Storefront content</p><h2 id="homepage-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Homepage editor</h2><p className="mt-2 text-sm text-[#77736b]">Update the hero, calls to action, and highlighted shopping categories.</p></div>
          <form onSubmit={saveSettings} className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,.8fr)]">
            <div className="rounded-2xl border border-[#e9e4d9] bg-white p-5 sm:p-6"><div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-[#49463f]">Hero headline<input maxLength={120} value={settingsDraft.homepage.heroTitle} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, heroTitle: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label><label className="text-xs font-semibold text-[#49463f]">Hero subtitle<input maxLength={400} value={settingsDraft.homepage.heroSubtitle} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, heroSubtitle: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label></div><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-[#49463f]">Primary button text<input maxLength={120} value={settingsDraft.homepage.primaryLabel} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, primaryLabel: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label><label className="text-xs font-semibold text-[#49463f]">Primary button link<input value={settingsDraft.homepage.primaryUrl} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, primaryUrl: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label><label className="text-xs font-semibold text-[#49463f]">Secondary button text<input maxLength={120} value={settingsDraft.homepage.secondaryLabel} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, secondaryLabel: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label><label className="text-xs font-semibold text-[#49463f]">Secondary button link<input value={settingsDraft.homepage.secondaryUrl} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, secondaryUrl: event.target.value } }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label></div><div className="mt-5 border-t border-[#eeeae2] pt-4"><h3 className="text-xs font-semibold text-[#49463f]">Featured categories</h3><div className="mt-3 flex flex-wrap gap-2">{categories.map((category) => <label key={category.slug} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#e9e4d9] bg-[#faf9f6] px-3 text-xs text-[#514d44]"><input type="checkbox" checked={settingsDraft.homepage.featuredCategories.includes(category.slug)} onChange={(event) => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, featuredCategories: event.target.checked ? [...current.homepage.featuredCategories, category.slug] : current.homepage.featuredCategories.filter((slug) => slug !== category.slug) } }))} className="accent-[#8b713d]" />{category.name}</label>)}</div></div></div>
            <div className="space-y-4"><div className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Hero media</h3>{settingsDraft.homepage.heroVideo ? <video src={settingsDraft.homepage.heroVideo} controls className="mt-3 aspect-video w-full rounded-xl bg-black" /> : settingsDraft.homepage.heroImage ? <img src={settingsDraft.homepage.heroImage} alt="Homepage hero preview" className="mt-3 aspect-video w-full rounded-xl bg-[#f5f4f0] object-cover" /> : <div className="mt-3 grid aspect-video place-items-center rounded-xl bg-[#f5f4f0] text-xs text-[#858075]">Using the current storefront hero artwork</div>}<div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium text-[#615d54]">Upload hero image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; void uploadSettingMedia('image', file); }} className="mt-2 block w-full text-xs" /></label><label className="text-xs font-medium text-[#615d54]">Upload hero video<input type="file" accept="video/mp4,video/webm" onChange={(event) => { const file = event.target.files?.[0]; event.currentTarget.value = ''; void uploadSettingMedia('video', file); }} className="mt-2 block w-full text-xs" /></label></div><div className="mt-3 flex gap-4">{settingsDraft.homepage.heroImage && <button type="button" onClick={() => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, heroImage: null } }))} className="text-xs font-semibold text-red-700 underline underline-offset-4">Remove image</button>}{settingsDraft.homepage.heroVideo && <button type="button" onClick={() => setSettingsDraft((current) => ({ ...current, homepage: { ...current.homepage, heroVideo: null } }))} className="text-xs font-semibold text-red-700 underline underline-offset-4">Remove video</button>}</div></div><div className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><p className="text-xs leading-relaxed text-[#77736b]">Changes appear on the storefront after you save. The hero uses the uploaded video when present; otherwise it uses the uploaded image or the current artwork.</p>{settingsNotice && <p role="status" className="mt-3 rounded-xl bg-[#f6f3eb] p-3 text-xs text-[#5d5035]">{settingsNotice}</p>}<button disabled={savingSettings} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} />{savingSettings ? 'Saving…' : 'Save homepage'}</button></div></div>
          </form>
        </section>

        <section id="settings" aria-labelledby="settings-heading" hidden={activeSection !== 'settings'}>
          <div className="mb-6"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Store configuration</p><h2 id="settings-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Store settings</h2><p className="mt-2 text-sm text-[#77736b]">Configure currency, shipping, tax, support information, and policies.</p></div>
          <form onSubmit={saveSettings} className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-2"><section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Store details</h3><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-[#49463f]">Currency<select value={settingsDraft.currency} onChange={(event) => setSettingsDraft((current) => ({ ...current, currency: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm"><option>USD</option><option>GBP</option><option>EUR</option><option>CAD</option><option>AUD</option></select></label><label className="text-xs font-semibold text-[#49463f]">Support email<input type="email" value={settingsDraft.contactEmail} onChange={(event) => setSettingsDraft((current) => ({ ...current, contactEmail: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label></div><label className="mt-3 block text-xs font-semibold text-[#49463f]">Announcement bar text<input maxLength={300} value={settingsDraft.announcement} onChange={(event) => setSettingsDraft((current) => ({ ...current, announcement: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label><label className="mt-3 block text-xs font-semibold text-[#49463f]">Returns policy<textarea rows={3} maxLength={5000} value={settingsDraft.returnsPolicy} onChange={(event) => setSettingsDraft((current) => ({ ...current, returnsPolicy: event.target.value }))} className="mt-2 w-full rounded-xl border border-[#ded9ce] px-3 py-2 text-sm font-normal leading-relaxed" /></label></section>
              <section className="min-w-0 rounded-2xl border border-[#e9e4d9] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#343129]">Tax and shipping</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="min-w-0 text-xs font-semibold text-[#49463f]">Tax rate (%)<input type="number" min="0" max="30" step="0.01" value={settingsDraft.taxRatePercent} onChange={(event) => setSettingsDraft((current) => ({ ...current, taxRatePercent: Number(event.target.value) }))} className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-[#ded9ce] px-3 text-sm" /></label>
                  <label className="min-w-0 text-xs font-semibold text-[#49463f]">Flat shipping ({settingsDraft.currency})<input type="number" min="0" step="0.01" value={settingsDraft.shipping.flatRate} onChange={(event) => setSettingsDraft((current) => ({ ...current, shipping: { ...current.shipping, flatRate: Number(event.target.value) } }))} className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-[#ded9ce] px-3 text-sm" /></label>
                  <label className="min-w-0 text-xs font-semibold text-[#49463f]">Free shipping from<input type="number" min="0" step="0.01" value={settingsDraft.shipping.freeShippingMinimum} onChange={(event) => setSettingsDraft((current) => ({ ...current, shipping: { ...current.shipping, freeShippingMinimum: Number(event.target.value) } }))} className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-[#ded9ce] px-3 text-sm" /></label>
                </div>
                <label className="mt-4 flex items-start gap-2 rounded-xl bg-[#f7f5f0] p-3 text-xs font-medium leading-relaxed text-[#514d44]"><input type="checkbox" checked={settingsDraft.shipping.configured} onChange={(event) => setSettingsDraft((current) => ({ ...current, shipping: { ...current.shipping, configured: event.target.checked } }))} className="mt-0.5 accent-[#8b713d]" /><span>Shipping rates are ready for checkout. Enable this after entering a flat rate or adding destination zones. A zero flat rate means free shipping.</span></label>

                <div className="mt-5 overflow-hidden rounded-2xl border border-[#e9e4d9] bg-[#fbfaf7]">
                  <div className="flex items-start justify-between gap-3 border-b border-[#eeeae2] px-4 py-4 sm:px-5">
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-[#343129]">Destination shipping zones</h4>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#858075]">Use two-letter country codes, separated by commas (for example, US, CA, GB).</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#76633d] ring-1 ring-inset ring-[#e8e0d0]">{settingsDraft.shipping.zones.length} {settingsDraft.shipping.zones.length === 1 ? 'zone' : 'zones'}</span>
                  </div>

                  {settingsDraft.shipping.zones.length ? (
                    <div className="flex flex-wrap gap-2 p-4 sm:px-5">
                      {settingsDraft.shipping.zones.map((zone, index) => (
                        <div key={zone.name + index} className="flex min-w-0 max-w-full items-center gap-3 rounded-xl border border-[#e9e4d9] bg-white px-3 py-2.5 shadow-sm shadow-[#30250c]/[0.03]">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#343129]">{zone.name}</p>
                            <p className="mt-0.5 break-words text-[10px] leading-relaxed text-[#77736b]">{zone.countries.join(', ')} <span className="px-1 text-[#c3bbac]">·</span> {fmt(zone.rate, settingsDraft.currency)}</p>
                          </div>
                          <button type="button" aria-label={`Remove ${zone.name} shipping zone`} title="Remove zone" onClick={() => setSettingsDraft((current) => ({ ...current, shipping: { ...current.shipping, zones: current.shipping.zones.filter((_, zoneIndex) => zoneIndex !== index) } }))} className="grid size-7 shrink-0 place-items-center rounded-full text-[#898478] transition hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a48a55]"><X size={14} /></button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="px-4 py-4 text-xs text-[#858075] sm:px-5">No destination zones yet. Add one below to set a rate by country.</p>
                  )}

                  <div className="border-t border-[#eeeae2] bg-white/70 p-4 sm:px-5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#76633d]">Add a destination zone</p>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(90px,.65fr)_auto]">
                      <label className="min-w-0 text-[10px] font-medium text-[#77736b]">Zone name<input required aria-label="Zone name" placeholder="e.g. North America" value={zoneDraft.name} onChange={(event) => setZoneDraft((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 min-h-10 w-full min-w-0 rounded-xl border border-[#ded9ce] bg-white px-3 text-xs text-[#343129] outline-none transition placeholder:text-[#aaa498] focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/20" /></label>
                      <label className="min-w-0 text-[10px] font-medium text-[#77736b]">Countries<input required aria-label="Country codes" placeholder="US, CA, GB" value={zoneDraft.countries} onChange={(event) => setZoneDraft((current) => ({ ...current, countries: event.target.value }))} className="mt-1.5 min-h-10 w-full min-w-0 rounded-xl border border-[#ded9ce] bg-white px-3 text-xs text-[#343129] outline-none transition placeholder:text-[#aaa498] focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/20" /></label>
                      <label className="min-w-0 text-[10px] font-medium text-[#77736b]">Rate ({settingsDraft.currency})<input required aria-label="Zone shipping rate" type="number" min="0" step="0.01" placeholder="0.00" value={zoneDraft.rate} onChange={(event) => setZoneDraft((current) => ({ ...current, rate: event.target.value }))} className="mt-1.5 min-h-10 w-full min-w-0 rounded-xl border border-[#ded9ce] bg-white px-3 text-xs text-[#343129] outline-none transition placeholder:text-[#aaa498] focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/20" /></label>
                      <button type="button" onClick={addShippingZone} className="min-h-10 w-full self-end rounded-xl bg-[#211f1a] px-4 text-xs font-semibold text-white transition hover:bg-[#3a3529] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a48a55] xl:col-span-1 xl:w-auto">Add zone</button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
            <section className="rounded-2xl border border-[#e9e4d9] bg-white p-5"><h3 className="text-sm font-semibold text-[#343129]">Social profiles</h3><div className="mt-4 grid gap-3 md:grid-cols-3">{(['instagram', 'pinterest', 'youtube'] as const).map((network) => <label key={network} className="text-xs font-semibold capitalize text-[#49463f]">{network}<input type="url" value={settingsDraft.socialLinks[network]} onChange={(event) => setSettingsDraft((current) => ({ ...current, socialLinks: { ...current.socialLinks, [network]: event.target.value } }))} placeholder="https://" className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal" /></label>)}</div></section>
            {settingsNotice && <p role="status" className="rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{settingsNotice}</p>}<button disabled={savingSettings} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} />{savingSettings ? 'Saving…' : 'Save store settings'}</button>
          </form>
        </section>

        <section id="accounts" aria-labelledby="accounts-heading" hidden={activeSection !== 'accounts'}>
          <div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Access management</p><h2 id="accounts-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Accounts and team access</h2><p className="mt-2 text-sm text-[#77736b]">Create accounts, reset passwords, adjust team roles, and remove accounts. Password resets and role changes sign the account out of active sessions.</p></div>
          {accountNotice && <p role="status" className="mb-4 rounded-xl bg-[#f6f3eb] p-3 text-sm text-[#5d5035]">{accountNotice}</p>}
          <section className="mb-4 rounded-2xl border border-[#e9e4d9] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-[#343129]">Temporary admin registration link</h3><p className="mt-1 text-xs text-[#858075]">Create a one-time registration link. It expires in 24 hours and is not tied to an email address.</p></div><button type="button" onClick={() => void generateAdminInvite()} disabled={creatingAdminInvite} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white transition hover:bg-[#3a3529] disabled:opacity-50"><KeyRound size={14} />{creatingAdminInvite ? 'Creating link…' : 'Generate registration link'}</button></div>
            {adminInviteNotice && <p role="status" className="mt-3 rounded-xl bg-[#f6f3eb] p-3 text-xs text-[#5d5035]">{adminInviteNotice}</p>}
            {adminInviteUrl && <div className="mt-4"><label htmlFor="admin-invite-link" className="block text-xs font-semibold text-[#49463f]">One-time registration link</label><div className="mt-2 flex flex-col gap-2 sm:flex-row"><input id="admin-invite-link" type="url" readOnly value={adminInviteUrl} onFocus={(event) => event.currentTarget.select()} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#ded9ce] bg-[#fbfaf7] px-3 text-xs text-[#514d44] outline-none focus:border-[#a48a55]" /><button type="button" onClick={() => void copyAdminInvite()} disabled={copyingAdminInvite} className="min-h-11 rounded-xl border border-[#ded9ce] px-4 text-xs font-semibold text-[#514d44] hover:bg-[#f8f6f1] disabled:opacity-50">{copyingAdminInvite ? 'Copying…' : 'Copy link'}</button></div><p className="mt-2 text-[11px] text-[#858075]">Expires {new Date(adminInviteExpiresAt).toLocaleString()}. Anyone with the link can create one admin account.</p></div>}
          </section>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,.8fr)_minmax(0,1.2fr)]">
            <form onSubmit={createAccount} className="rounded-2xl border border-[#e9e4d9] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#343129]">Create an account</h3>
              <label className="mt-4 block text-xs font-semibold text-[#49463f]">Full name<input required maxLength={80} value={accountDraft.name} onChange={(event) => setAccountDraft((current) => ({ ...current, name: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
              <label className="mt-3 block text-xs font-semibold text-[#49463f]">Email<input required type="email" maxLength={254} value={accountDraft.email} onChange={(event) => setAccountDraft((current) => ({ ...current, email: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
              <label className="mt-3 block text-xs font-semibold text-[#49463f]">Temporary password<input required type="password" minLength={8} maxLength={128} value={accountDraft.password} onChange={(event) => setAccountDraft((current) => ({ ...current, password: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /><span className="mt-1 block font-normal text-[#858075]">At least 8 characters. Share it securely.</span></label>
              <label className="mt-3 block text-xs font-semibold text-[#49463f]">Account type<select value={accountDraft.role} onChange={(event) => setAccountDraft((current) => ({ ...current, role: event.target.value as StaffRole | 'customer' }))} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm outline-none focus:border-[#a48a55]"><option value="admin">Full admin</option><option value="editor">Catalog editor</option><option value="analyst">Analytics viewer</option><option value="fulfillment">Order fulfillment</option><option value="customer">Customer</option></select></label>
              <button disabled={creatingAccount} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1d1c18] px-5 text-sm font-semibold text-white hover:bg-[#3a3529] disabled:opacity-50"><Save size={15} />{creatingAccount ? 'Creating…' : 'Create account'}</button>
            </form>
            <section className="overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white">
              <div className="flex items-center justify-between gap-3 border-b border-[#eeeae2] px-5 py-4"><div><h3 className="text-sm font-semibold text-[#343129]">Registered accounts</h3><p className="mt-1 text-xs text-[#858075]">{accounts.length} total</p></div><button type="button" onClick={() => void loadAccounts()} className="text-xs font-semibold text-[#6d5933] underline underline-offset-4">Refresh</button></div>
              {accounts.length ? (
                <ul className="divide-y divide-[#f0ede7]">
                  {accounts.map((account) => {
                    const isCurrentUser = account.email === staffEmail;
                    return <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium text-[#343129]">{account.name}{isCurrentUser && <span className="ml-2 text-[10px] text-[#9c8658]">You</span>}</p><p className="truncate text-xs text-[#858075]">{account.email}</p><time className="mt-1 block text-[10px] text-[#969084]">Joined {new Date(account.createdAt).toLocaleDateString()}</time></div><div className="flex shrink-0 items-center gap-2"><label className="sr-only" htmlFor={`role-${account.id}`}>Role for {account.email}</label><select id={`role-${account.id}`} value={account.role} disabled={isCurrentUser} onChange={(event) => void updateAccountRole(account, event.target.value as StoreAccount['role'])} className="min-h-9 rounded-lg border border-[#ded9ce] bg-white px-2 text-[10px] font-semibold capitalize text-[#514d44] disabled:bg-[#f5f3ef] disabled:opacity-60"><option value="admin">Admin</option><option value="editor">Editor</option><option value="analyst">Analyst</option><option value="fulfillment">Fulfillment</option><option value="customer">Customer</option></select><button type="button" onClick={() => { setPasswordResetAccount(account); setResetPassword(''); setConfirmResetPassword(''); setPasswordResetNotice(''); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#ded9ce] px-2.5 text-[10px] font-semibold text-[#514d44] transition hover:bg-[#f8f6f1]"><KeyRound size={13} />Reset password</button><button type="button" disabled={isCurrentUser} onClick={() => void removeAccount(account)} className="min-h-9 rounded-lg border border-red-200 px-2.5 text-[10px] font-semibold text-red-800 disabled:cursor-not-allowed disabled:opacity-40">Remove</button></div></li>;
                  })}
                </ul>
              ) : <p className="px-5 py-8 text-sm text-[#858075]">No registered accounts yet.</p>}
            </section>
          </div>
          {passwordResetAccount && <div className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) closePasswordReset(); }}>
            <form role="dialog" aria-modal="true" aria-labelledby="reset-password-heading" onSubmit={(event) => void resetAccountPassword(event)} className="w-full max-w-md rounded-2xl border border-[#e9e4d9] bg-white p-5 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-3"><div><span className="grid size-10 place-items-center rounded-xl bg-[#f2ede1] text-[#816b3e]"><KeyRound size={18} /></span><h3 id="reset-password-heading" className="mt-4 font-heading text-xl font-semibold text-[#25231e]">Reset account password</h3><p className="mt-1 break-all text-sm text-[#77736b]">{passwordResetAccount.email}</p></div><button type="button" aria-label="Close password reset" onClick={closePasswordReset} className="grid size-9 place-items-center rounded-full text-[#77736b] hover:bg-[#f5f3ef]"><X size={17} /></button></div>
              <label className="mt-5 block text-xs font-semibold text-[#49463f]">New password<input autoFocus autoComplete="new-password" required type="password" minLength={8} maxLength={128} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /></label>
              <label className="mt-3 block text-xs font-semibold text-[#49463f]">Confirm new password<input autoComplete="new-password" required type="password" minLength={8} maxLength={128} value={confirmResetPassword} onChange={(event) => setConfirmResetPassword(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-[#ded9ce] px-3 text-sm font-normal outline-none focus:border-[#a48a55]" /><span className="mt-1 block font-normal text-[#858075]">Use at least 8 characters. The account will be signed out everywhere.</span></label>
              {passwordResetNotice && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{passwordResetNotice}</p>}
              <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={resettingPassword} onClick={closePasswordReset} className="min-h-10 rounded-full border border-[#ded9ce] px-4 text-xs font-semibold text-[#514d44] disabled:opacity-50">Cancel</button><button type="submit" disabled={resettingPassword} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#1d1c18] px-4 text-xs font-semibold text-white disabled:opacity-50"><KeyRound size={14} />{resettingPassword ? 'Resetting…' : 'Reset password'}</button></div>
            </form>
          </div>}
        </section>
        <section id="activity" aria-labelledby="activity-heading" hidden={activeSection !== 'activity'}>
          <div className="mb-6 flex items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Control and accountability</p><h2 id="activity-heading" className="mt-1 font-heading text-2xl font-semibold text-[#25231e]">Staff activity log</h2><p className="mt-2 text-sm text-[#77736b]">Review who changed store settings, products, promotions, accounts, and orders.</p></div><button onClick={() => void loadAudit()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#ddd7ca] bg-white px-4 text-xs font-semibold text-[#504b40]"><RefreshCw size={14} />Refresh</button></div>
          <div className="overflow-hidden rounded-2xl border border-[#e9e4d9] bg-white">{auditEvents.length ? <ul className="divide-y divide-[#f0ede7]">{auditEvents.map((event) => <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="text-sm font-semibold text-[#343129]">{event.action.replace(/\./g, ' ')}</p><p className="mt-1 text-xs text-[#77736b]">{event.target} · by {event.actor}</p></div><time className="text-xs text-[#858075]">{new Date(event.at).toLocaleString()}</time></li>)}</ul> : <p className="px-5 py-12 text-center text-sm text-[#858075]">No staff changes have been recorded yet.</p>}</div>
        </section>
      </main>
      </div>
    </div>
  );
}
