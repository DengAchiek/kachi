import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, GitCompareArrows, Heart, Instagram, Menu, ShoppingBag, UserRound, X, Youtube } from 'lucide-react';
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
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [mobileCategory, setMobileCategory] = useState<string | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const roots = categories.filter((category) => !category.parentSlug);
  const childrenOf = (slug: string) => categories.filter((category) => category.parentSlug === slug);
  const categoryActive = (slug: string) => pathname === `/collections/${slug}` || childrenOf(slug).some((child) => pathname === `/collections/${child.slug}`);
  const nav = (active: boolean) => `rounded-full px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.11em] transition-colors xl:px-3 ${active ? 'text-gold' : 'text-white/75 hover:bg-white/10 hover:text-white'}`;
  const mobileNav = (active: boolean) => `rounded-xl px-4 py-3 text-sm font-medium transition-colors ${active ? 'bg-white/10 text-gold' : 'text-white/85 hover:bg-white/10'}`;
  useEffect(() => {
    if (previousPath.current !== pathname) window.scrollTo(0, 0);
    previousPath.current = pathname;
    setMenuOpen(false);
    setOpenCategory(null);
    setMobileCategory(null);
    recordPageView(pathname);
  }, [pathname]);
  useEffect(() => {
    if (!openCategory && !menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (openCategory && !desktopNavRef.current?.contains(target)) setOpenCategory(null);
      if (menuOpen && !mobileNavRef.current?.contains(target) && !mobileToggleRef.current?.contains(target)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (openCategory) {
        document.getElementById(`category-toggle-${openCategory}`)?.focus();
        setOpenCategory(null);
      }
      if (menuOpen) {
        mobileToggleRef.current?.focus();
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openCategory, menuOpen]);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <div className="bg-ink px-3 py-2 text-center text-xs text-ivory">{settings.announcement}</div>
      <header className="sticky top-0 z-30 border-b border-gold/20 bg-[#11100e]/95 text-white shadow-lg shadow-black/5 backdrop-blur-xl">
        <div className="wrap relative grid min-h-[72px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
          <img src="/kachi-logo-navbar.png" alt="KACHI — Live smart. Choose better." className="h-12 w-32 shrink-0 justify-self-start object-contain sm:h-14 sm:w-36" />
          <nav ref={desktopNavRef} aria-label="Main" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenCategory(null); }} className="col-start-2 hidden items-center justify-self-center gap-0.5 xl:flex">
            <NavLink to="/" end className={({ isActive }) => nav(isActive)}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => nav(isActive)}>Shop all</NavLink>
            {roots.map((category) => {
              const children = childrenOf(category.slug);
              const expanded = openCategory === category.slug;
              if (!children.length) return <NavLink key={category.slug} to={`/collections/${category.slug}`} aria-label={category.name} title={category.name} className={({ isActive }) => nav(isActive)}>{desktopCategoryNames[category.slug] ?? category.name}</NavLink>;
              const alignment = category.slug === 'beauty-personal-care' ? 'left-0' : category.slug === 'tech-everyday-accessories' ? 'right-0' : 'left-1/2 -translate-x-1/2';
              return <div key={category.slug} className="relative flex items-center">
                <NavLink to={`/collections/${category.slug}`} aria-label={category.name} title={category.name} onClick={() => setOpenCategory(null)} className={nav(categoryActive(category.slug))}>{desktopCategoryNames[category.slug] ?? category.name}</NavLink>
                <button id={`category-toggle-${category.slug}`} type="button" aria-label={`${category.name} categories`} aria-expanded={expanded} aria-controls={`category-panel-${category.slug}`} onClick={() => setOpenCategory(expanded ? null : category.slug)} className={`grid size-7 place-items-center rounded-full transition hover:bg-white/10 hover:text-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${expanded || categoryActive(category.slug) ? 'text-gold' : 'text-white/70'}`}><ChevronDown size={14} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} /></button>
                {expanded && <div id={`category-panel-${category.slug}`} className={`absolute top-full z-50 w-[min(46rem,75vw)] pt-3 ${alignment}`}>
                  <div className="max-h-[min(65vh,34rem)] overflow-y-auto rounded-2xl border border-white/10 bg-[#191814] p-4 shadow-2xl">
                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">{category.name}</span><Link to={`/collections/${category.slug}`} onClick={() => setOpenCategory(null)} className="text-xs font-semibold text-white/80 underline decoration-gold/50 underline-offset-4 hover:text-gold">View all</Link></div>
                    <div className="grid grid-cols-3 gap-1">{children.map((child) => <Link key={child.slug} to={`/collections/${child.slug}`} onClick={() => setOpenCategory(null)} className={`rounded-xl px-3 py-2.5 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${pathname === `/collections/${child.slug}` ? 'bg-white/10 text-gold' : 'text-white/90'}`}><span className="block text-sm font-semibold leading-snug">{child.name}</span><span className="mt-1 block text-xs leading-relaxed text-white/55">{child.blurb}</span></Link>)}</div>
                  </div>
                </div>}
              </div>;
            })}
          </nav>
          <div className="col-start-3 flex shrink-0 items-center justify-self-end gap-1 sm:gap-3">
            <Link to="/wishlist" aria-label="Saved finds" title="Saved finds" className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5"><Heart size={18} strokeWidth={1.8} /></Link>
            <Link to="/compare" aria-label={`Compare products, ${compare.length} selected`} title="Compare products" className="hidden size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 lg:grid"><GitCompareArrows size={17} strokeWidth={1.8} /></Link>
            <Link to="/account" aria-label="Account" title="Account" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 text-white transition hover:border-gold/70 hover:bg-white/5 sm:px-3.5"><UserRound size={18} strokeWidth={1.8} /><span className="hidden text-sm sm:inline xl:hidden">Account</span></Link>
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 px-3 text-sm text-white transition hover:border-gold/70 hover:bg-white/5 sm:px-4"><ShoppingBag size={18} strokeWidth={1.8} /><span className="hidden sm:inline">Bag</span><span className="grid min-h-6 min-w-6 place-items-center rounded-full bg-gold px-1.5 text-xs font-bold text-[#171510]">{count}</span></Link>
            <button ref={mobileToggleRef} type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => { setMenuOpen((open) => !open); setMobileCategory(null); }} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold xl:hidden">
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          <nav ref={mobileNavRef} id="mobile-navigation" aria-label="Mobile" className={`${menuOpen ? 'grid' : 'hidden'} absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-90px)] gap-1 overflow-y-auto rounded-b-2xl border border-t-0 border-white/10 bg-[#11100e] p-3 shadow-2xl xl:hidden`}>
            <NavLink to="/" end className={({ isActive }) => mobileNav(isActive)}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => mobileNav(isActive)}>Shop all</NavLink>
            <NavLink to="/account" className={({ isActive }) => mobileNav(isActive)}>Account / sign in</NavLink>
            <NavLink to="/compare" className={({ isActive }) => mobileNav(isActive)}>Compare products ({compare.length}/4)</NavLink>
            <div className="my-1 border-t border-white/10" />
            {roots.map((category) => {
              const children = childrenOf(category.slug);
              const expanded = mobileCategory === category.slug;
              if (!children.length) return <NavLink key={category.slug} to={`/collections/${category.slug}`} onClick={() => setMenuOpen(false)} className={({ isActive }) => mobileNav(isActive)}>{category.name}</NavLink>;
              return <div key={category.slug} className="rounded-xl border border-white/10">
                <button type="button" aria-expanded={expanded} aria-controls={`mobile-category-${category.slug}`} onClick={() => setMobileCategory(expanded ? null : category.slug)} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-4 text-left text-sm font-medium ${categoryActive(category.slug) ? 'text-gold' : 'text-white/85'}`}><span>{category.name}</span><ChevronDown size={16} className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} /></button>
                {expanded && <div id={`mobile-category-${category.slug}`} className="grid gap-1 border-t border-white/10 p-2"><Link to={`/collections/${category.slug}`} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 text-xs font-semibold text-gold hover:bg-white/10">View all {desktopCategoryNames[category.slug] ?? category.name}</Link>{children.map((child) => <Link key={child.slug} to={`/collections/${child.slug}`} onClick={() => setMenuOpen(false)} className={`rounded-lg px-3 py-2 text-sm hover:bg-white/10 ${pathname === `/collections/${child.slug}` ? 'text-gold' : 'text-white/80'}`}>{child.name}</Link>)}</div>}
              </div>;
            })}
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
