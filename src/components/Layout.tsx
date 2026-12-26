import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, GitCompareArrows, Heart, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useCart } from '../store/cart';
import { recordPageView } from '../lib/analytics';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';
import ProductSearch from './ProductSearch';
import StoreFooter from './StoreFooter';
const desktopCategoryNames: Record<string, string> = {
  'beauty-personal-care': 'Beauty',
  'pet-essentials': 'Pets',
  'home-kitchen': 'Kitchen',
  'travel-organization': 'Travel',
  'tech-everyday-accessories': 'Tech',
};
const categoryPanel = 'border border-white/15 bg-[#191814]/85 shadow-2xl backdrop-blur-xl';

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
  const nav = (active: boolean) => `inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors ${active ? 'bg-white/5 text-gold' : 'text-white/80 hover:bg-white/10 hover:text-white'}`;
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
        <div className="relative z-40 mx-auto flex min-h-[72px] max-w-[1600px] items-center justify-between gap-2 px-2 py-2 sm:gap-4 sm:px-6 xl:gap-6 xl:px-8">
          <img src="/kachi-logo-navbar.png" alt="KACHI — Live smart. Choose better." className="h-10 w-24 shrink-0 object-contain object-left sm:h-14 sm:w-36" />
          <nav ref={desktopNavRef} aria-label="Main" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpenCategory(null); }} className="hidden min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-1 xl:flex 2xl:gap-x-4">
            <NavLink to="/" end className={({ isActive }) => nav(isActive)}>Home</NavLink>
            <NavLink to="/shop" className={({ isActive }) => nav(isActive)}>Shop all</NavLink>
            {roots.map((category) => {
              const children = childrenOf(category.slug);
              const expanded = openCategory === category.slug;
              if (!children.length) return <NavLink key={category.slug} to={`/collections/${category.slug}`} aria-label={category.name} title={category.name} className={({ isActive }) => nav(isActive)}>{desktopCategoryNames[category.slug] ?? category.name}</NavLink>;
              return <div key={category.slug} className="flex shrink-0 items-center">
                <button id={`category-toggle-${category.slug}`} type="button" aria-label={`${category.name} categories`} aria-expanded={expanded} aria-controls={`category-panel-${category.slug}`} onClick={() => setOpenCategory(expanded ? null : category.slug)} className={nav(expanded || categoryActive(category.slug))}>{desktopCategoryNames[category.slug] ?? category.name}<ChevronDown size={14} className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} /></button>
                {expanded && <div id={`category-panel-${category.slug}`} className="absolute left-1/2 top-full z-50 w-[min(46rem,calc(100vw_-_2rem))] -translate-x-1/2 pt-2">
                  <div className={`max-h-[min(65vh,34rem)] overflow-y-auto rounded-2xl p-4 ${categoryPanel}`}>
                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3"><span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">{category.name}</span><Link to={`/collections/${category.slug}`} onClick={() => setOpenCategory(null)} className="text-xs font-semibold text-white/80 underline decoration-gold/50 underline-offset-4 hover:text-gold">View all</Link></div>
                    <div className="grid grid-cols-3 gap-1">{children.map((child) => <Link key={child.slug} to={`/collections/${child.slug}`} onClick={() => setOpenCategory(null)} className={`rounded-xl px-3 py-2.5 text-sm font-semibold leading-snug transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${pathname === `/collections/${child.slug}` ? 'bg-white/10 text-gold' : 'text-white/90'}`}>{child.name}</Link>)}</div>
                  </div>
                </div>}
              </div>;
            })}
          </nav>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2 xl:gap-3">
            <Link to="/wishlist" aria-label="Saved finds" title="Saved finds" className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5"><Heart size={18} strokeWidth={1.8} /></Link>
            <Link to="/compare" aria-label={`Compare products, ${compare.length} selected`} title="Compare products" className="hidden size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 lg:grid"><GitCompareArrows size={17} strokeWidth={1.8} /></Link>
            <Link to="/account" aria-label="Account" title="Account" className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 xl:size-11"><UserRound size={18} strokeWidth={1.8} /></Link>
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-white/15 px-2 text-sm text-white transition hover:border-gold/70 hover:bg-white/5 sm:gap-2 sm:px-3 xl:h-11 xl:px-4"><ShoppingBag size={18} strokeWidth={1.8} /><span className="hidden sm:inline">Bag</span><span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-xs font-bold text-[#171510] sm:min-h-6 sm:min-w-6">{count}</span></Link>
            <button ref={mobileToggleRef} type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => { setMenuOpen((open) => !open); setMobileCategory(null); }} className="grid size-10 shrink-0 place-items-center rounded-full border border-white/15 text-white transition hover:border-gold/70 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold xl:hidden">
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          <nav ref={mobileNavRef} id="mobile-navigation" aria-label="Mobile" className={`${menuOpen ? 'grid' : 'hidden'} absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-90px)] gap-1 overflow-y-auto rounded-b-2xl p-3 xl:hidden ${categoryPanel}`}>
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
      <StoreFooter />
    </>
  );
}
