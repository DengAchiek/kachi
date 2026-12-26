import { Link } from 'react-router-dom';
import { ArrowRight, CircleArrowRight } from 'lucide-react';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import CategoryArtwork from '../components/CategoryArtwork';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';
import { fmt } from '../lib/format';

export default function Home() {
  const { products, categories, settings, promotions } = useCatalog();
  const { recent } = useShopper();
  const featured = products.filter((p) => p.featured && p.published).slice(0, 6);
  const recentlyViewed = recent.map((slug) => products.find((product) => product.slug === slug && product.published)).filter((product) => product !== undefined);
  const focusedCategories = categories.filter((category) => settings.homepage.featuredCategories.includes(category.slug));
  const activePromotion = promotions[0];
  return (
    <>
      <Seo title="KACHI | Smart Finds. Better Living." description="Practical everyday essentials for beauty, pets, home and travel." />
      <section aria-label="Welcome to KACHI" className="relative isolate h-[420px] overflow-hidden bg-[#8d7c69] text-white sm:h-[470px] lg:h-[500px]">
        {settings.homepage.heroVideo ? <video src={settings.homepage.heroVideo} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" /> : settings.homepage.heroImage ? <img src={settings.homepage.heroImage} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <><div className="absolute inset-y-0 left-0 w-[44%] sm:w-[39%] lg:w-[36%]"><img src="/hero-still-left.png" alt="" className="h-full w-full object-cover object-center" /></div><div className="absolute inset-y-0 right-0 w-[44%] sm:w-[39%] lg:w-[36%]"><img src="/hero-still-right.png" alt="" className="h-full w-full object-cover object-center" /></div></>}
        <div className="absolute inset-0 -z-0 bg-[linear-gradient(90deg,rgba(25,22,18,.28)_0%,rgba(34,29,23,.66)_34%,rgba(34,29,23,.66)_66%,rgba(25,22,18,.28)_100%)]" />
        <div className="absolute inset-0 -z-0 bg-[radial-gradient(ellipse_at_center,rgba(35,30,24,.34),transparent_68%)]" />
        <div className="wrap relative z-10 grid h-full place-items-center py-8 text-center">
          <div className="mx-auto max-w-3xl">
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.23em] text-[#f0d9a8] sm:text-xs">Thoughtful finds by KACHI</p>
            <h1 className="font-serif text-4xl font-semibold leading-tight tracking-[-0.035em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.45)] sm:text-5xl lg:text-6xl">{settings.homepage.heroTitle}</h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/90 drop-shadow sm:text-base sm:leading-7">{settings.homepage.heroSubtitle}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <a href={settings.homepage.primaryUrl} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-white px-6 text-sm font-semibold text-[#211e18] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#f4e8ce]">{settings.homepage.primaryLabel}</a>
              <a href={settings.homepage.secondaryUrl} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-white/70 bg-black/10 px-6 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/15">{settings.homepage.secondaryLabel}</a>
            </div>
          </div>
        </div>
      </section>
      {activePromotion && <div className="bg-[#f2ecdc] px-4 py-3 text-center text-xs text-[#49402e] sm:text-sm"><span className="font-semibold">{activePromotion.kind === 'percent' ? `${activePromotion.value}% off` : `${fmt(activePromotion.value, settings.currency)} off`}</span>{activePromotion.description && <span> · {activePromotion.description}</span>}<span> · Use code </span><code className="rounded bg-white/70 px-1.5 py-0.5 font-mono font-bold tracking-wide">{activePromotion.code}</code><Link to="/shop" className="ml-2 inline-flex items-center gap-1 font-semibold underline underline-offset-4">Shop offer <ArrowRight size={13} /></Link></div>}
      <nav aria-label="Shop by category" className="border-b border-[#e9e5dc] bg-white">
        <div className="wrap grid grid-cols-2 divide-x divide-y divide-[#eeeae2] sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-5">
          {categories.filter((c) => !c.parentSlug).map((c) => <Link key={c.slug} to={`/collections/${c.slug}`} className="flex min-h-14 items-center justify-center gap-2 px-2 py-3 text-center text-[10px] font-semibold text-[#504b40] transition hover:bg-[#faf8f3] hover:text-[#8b713d] sm:min-h-16 sm:text-xs"><CategoryArtwork category={c.slug} size={16} className="shrink-0 text-[#9c8658]" /><span>{c.name}</span></Link>)}
        </div>
      </nav>
      <section id="collections" className="wrap scroll-mt-28 py-14 sm:py-20">
        <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
          <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Find your next favorite</p><h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Shop by focus</h2></div>
          <Link to="/shop" className="mb-1 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#5d5035] hover:text-black">View all <ArrowRight size={15} /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {(focusedCategories.length ? focusedCategories : categories.filter((c) => !c.parentSlug)).map((c) => (
            <Link key={c.slug} to={`/collections/${c.slug}`} className="group flex min-h-[148px] flex-col justify-between rounded-2xl border border-[#ece8df] bg-white p-4 shadow-[0_8px_24px_-22px_rgba(30,24,15,0.4)] transition duration-300 hover:-translate-y-1 hover:border-[#d9cba8] hover:shadow-[0_18px_35px_-24px_rgba(30,24,15,0.35)] sm:min-h-[168px] sm:p-5">
              <span className="grid size-11 place-items-center rounded-2xl text-[#504735] transition group-hover:scale-105" style={{ backgroundColor: `${c.color}88` }}><CategoryArtwork category={c.slug} size={22} /></span>
              <span className="mt-5 flex items-end justify-between gap-2"><span><span className="block text-sm font-bold leading-snug text-[#24221d]">{c.name}</span><span className="mt-1 block text-[11px] leading-relaxed text-[#77736b]">{c.blurb}</span></span><CircleArrowRight size={19} className="mb-0.5 shrink-0 text-[#a3926d] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#26231d]" /></span>
            </Link>))}
        </div>
      </section>
      <section id="finds" className="scroll-mt-24 border-y border-[#ece8df] bg-[#f7f5f0] py-14 sm:py-20">
        <div className="wrap">
          <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
            <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">A few good things</p><h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Featured finds</h2><p className="mt-2 text-sm text-[#77736b]">Explore practical picks for your everyday.</p></div>
            <Link to="/shop" className="mb-1 inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#5d5035] hover:text-black">Shop all <ArrowRight size={15} /></Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">{featured.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </div>
      </section>
      {recentlyViewed.length > 0 && <section className="wrap py-12 sm:py-16"><div className="mb-6"><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Picked up where you left off</p><h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">Recently viewed</h2></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{recentlyViewed.slice(0, 4).map((product) => <ProductCard key={product.slug} p={product} />)}</div></section>}
      <section className="wrap py-14 sm:py-20">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#1b1a16] px-6 py-10 text-white sm:px-10 sm:py-12 lg:px-14">
          <span className="absolute -right-16 -top-32 size-80 rounded-full border border-gold/20" /><span className="absolute -right-5 -top-20 size-60 rounded-full border border-gold/15" />
          <div className="relative flex flex-col items-start justify-between gap-7 sm:flex-row sm:items-center">
            <div><p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#dfc88f]">Live smart. Choose better.</p><h2 className="max-w-xl font-heading text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">Make room for the little things that make life easier.</h2></div>
            <Link to="/shop" className="inline-flex min-h-12 shrink-0 items-center gap-3 rounded-full bg-white px-6 text-sm font-semibold text-[#1b1a16] transition hover:bg-[#e8d9b5]">Explore the shop <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
