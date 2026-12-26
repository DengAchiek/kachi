import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { GitCompareArrows, Heart, Instagram, Menu, ShoppingBag, UserRound, X, Youtube } from 'lucide-react';
import { useCart } from '../store/cart';
import { recordPageView } from '../lib/analytics';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';
import ProductSearch from './ProductSearch';
const desktopCategoryNames: Record<string, string> = {
  'beauty-personal-care': 'Beauty',
  'pet-essentials': 'Pets',
  'home-kitchen': 'Kitchen',
  'travel-organization': 'Travel',
  'tech-everyday-accessories': 'Tech',
};

function SocialIcon({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  const className = href.trim()
    ? 'grid size-10 place-items-center rounded-full border border-white/15 text-gray-300 transition hover:border-gold/70 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold'
    : 'grid size-10 place-items-center rounded-full border border-white/15 text-gray-300';
  return href.trim()
    ? <a href={href} aria-label={label} title={label} className={className}>{children}</a>
    : <span role="img" aria-label={`${label} profile URL not set`} title={`Add a ${label} URL in Store settings`} className={className}>{children}</span>;
}

export default function Layout() {
  const { count } = useCart();
  const { categories, settings } = useCatalog();
  const { compare } = useShopper();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = (active: boolean) => `rounded-full px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.11em] transition-colors xl:px-3 ${active ? 'text-gold' : 'text-white/75 hover:bg-white/10 hover:text-white'}`;
  const mobileNav = (active: boolean) => `rounded-xl px-4 py-3 text-sm font-medium transition-colors ${active ? 'bg-white/10 text-gold' : 'text-white/85 hover:bg-white/10'}`;
  useEffect(() => {
    if (previousPath.current !== pathname) window.scrollTo(0, 0);
    previousPath.current = pathname;
    setMenuOpen(false);
    recordPageView(pathname);
  }, [pathname]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <div className="bg-ink px-3 py-2 text-center text-xs text-ivory">{settings.announcement}</div>
      <header className="sticky top-0 z-30 border-b border-gold/20 bg-[#11100e]/95 text-white shadow-lg shadow-black/5 backdrop-blur-xl">
        <div className="wrap relative grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
          <img src="/kachi-logo-navbar.png" alt="KACHI — Live smart. Choose better." className="h-12 w-32 shrink-0 justify-self-start object-contain sm:h-14 sm:w-36" />
          <nav aria-label="Main" className="col-start-2 hidden items-center justify-self-center gap-0.5 xl:flex">
            <NavLink to="/" end className={({ isActive }) => nav(isActive)}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => nav(isActive)}>Shop all</NavLink>
            {categories.filter((c) => !c.parentSlug).map((c) => <NavLink key={c.slug} to={`/collections/${c.slug}`} aria-label={c.name} title={c.name} className={({ isActive }) => nav(isActive)}>{desktopCategoryNames[c.slug] ?? c.name}</NavLink>)}
          </nav>
          <div className="col-start-3 flex shrink-0 items-center justify-self-end gap-1 sm:gap-3">
            <Link to="/wishlist" aria-label="Saved finds" title="Saved finds" className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5"><Heart size={18} strokeWidth={1.8} /></Link>
            <Link to="/compare" aria-label={`Compare products, ${compare.length} selected`} title="Compare products" className="hidden size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 lg:grid"><GitCompareArrows size={17} strokeWidth={1.8} /></Link>
            <Link to="/account" aria-label="Account" title="Account" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 text-white transition hover:border-gold/70 hover:bg-white/5 sm:px-3.5"><UserRound size={18} strokeWidth={1.8} /><span className="hidden text-sm sm:inline xl:hidden">Account</span></Link>
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 text-sm text-white transition hover:border-gold/70 hover:bg-white/5 sm:px-4"><ShoppingBag size={18} strokeWidth={1.8} /><span className="hidden sm:inline">Bag</span><span className="grid min-h-6 min-w-6 place-items-center rounded-full bg-gold px-1.5 text-xs font-bold text-[#171510]">{count}</span></Link>
            <button type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold xl:hidden">
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          <nav id="mobile-navigation" aria-label="Mobile" className={`${menuOpen ? 'grid' : 'hidden'} absolute inset-x-0 top-full z-40 gap-1 rounded-b-2xl border border-t-0 border-white/10 bg-[#11100e] p-3 shadow-2xl xl:hidden`}>
            <NavLink to="/" end className={({ isActive }) => mobileNav(isActive)}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => mobileNav(isActive)}>Shop all</NavLink>
            <NavLink to="/account" className={({ isActive }) => mobileNav(isActive)}>Account / sign in</NavLink>
            <NavLink to="/compare" className={({ isActive }) => mobileNav(isActive)}>Compare products ({compare.length}/4)</NavLink>
            <div className="my-1 border-t border-white/10" />
            {categories.filter((c) => !c.parentSlug).map((c) => <NavLink key={c.slug} to={`/collections/${c.slug}`} className={({ isActive }) => mobileNav(isActive)}>{c.name}</NavLink>)}
          </nav>
        </div>
        <div className="border-t border-white/10 bg-[#171613]/95 px-3 py-2.5 sm:py-3"><div className="wrap flex justify-center"><ProductSearch /></div></div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="mt-24 bg-ink py-12 text-sm text-gray-400">
        <div className="wrap mb-4 flex justify-end"><Link to="/account" className="text-xs text-gray-500 underline underline-offset-4 hover:text-white">My account</Link></div>
        <div className="wrap grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2"><p className="font-heading text-xl font-extrabold tracking-[0.14em] text-ivory">KACHI</p><p className="mt-2">Smart Finds. Better Living.</p><p className="mt-1">Serving the global market.</p></div>
          <div><p className="mb-2 text-ivory">Support</p><a href={`mailto:${settings.contactEmail}`} className="block hover:text-white">{settings.contactEmail}</a><span className="block">{settings.returnsPolicy}</span></div>
          <div>
            <p className="mb-3 text-ivory">Follow</p>
            <div className="flex items-center gap-2">
              <SocialIcon href={settings.socialLinks.instagram} label="Instagram"><Instagram aria-hidden="true" size={18} strokeWidth={1.8} /></SocialIcon>
              <SocialIcon href={settings.socialLinks.pinterest} label="Pinterest"><svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] fill-current"><path d="M12 0C5.372 0 0 5.372 0 12c0 5.084 3.163 9.426 7.627 11.263-.108-.959-.206-2.435.043-3.487.225-.97 1.45-6.157 1.45-6.157s-.37-.74-.37-1.836c0-1.72.998-3.004 2.24-3.004 1.057 0 1.568.794 1.568 1.746 0 1.062-.676 2.65-1.024 4.124-.291 1.234.619 2.24 1.835 2.24 2.202 0 3.898-2.323 3.898-5.677 0-2.968-2.133-5.044-5.178-5.044-3.526 0-5.596 2.646-5.596 5.379 0 1.066.41 2.21.923 2.834.102.124.117.233.087.36-.096.397-.314 1.281-.357 1.46-.056.236-.185.286-.428.173-1.597-.743-2.595-3.078-2.595-4.95 0-4.029 2.926-7.725 8.435-7.725 4.43 0 7.873 3.157 7.873 7.379 0 4.402-2.776 7.946-6.63 7.946-1.295 0-2.514-.673-2.932-1.468l-.797 3.037c-.289 1.093-1.07 2.46-1.59 3.297.978.303 2.017.467 3.095.467 6.627 0 12-5.373 12-12S18.627 0 12 0z" /></svg></SocialIcon>
              <SocialIcon href={settings.socialLinks.youtube} label="YouTube"><Youtube aria-hidden="true" size={19} strokeWidth={1.8} /></SocialIcon>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
