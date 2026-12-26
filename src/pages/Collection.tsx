import { Link, useParams, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import CategoryArtwork from '../components/CategoryArtwork';
import NotFound from './NotFound';
import { useCatalog } from '../store/catalog';
const PAGE = 12;

export default function Collection() {
  const { slug } = useParams();
  const { products, categories, settings } = useCatalog();
  const [sp, setSp] = useSearchParams();
  const cat = categories.find((category) => category.slug === slug);
  const parent = categories.find((category) => category.slug === cat?.parentSlug);
  const children = categories.filter((category) => category.parentSlug === cat?.slug && Boolean(cat));
  const q = (sp.get('q') ?? '').toLowerCase().trim();
  const sort = sp.get('sort') ?? 'featured';
  const min = Number(sp.get('min') ?? 0);
  const max = Number(sp.get('max') ?? 0);
  const inStockOnly = sp.get('stock') === '1';
  const page = Math.max(1, Number(sp.get('page') ?? 1) || 1);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(sp);
    value ? next.set(key, value) : next.delete(key);
    if (key !== 'page') next.delete('page');
    setSp(next);
  };
  let list = products.filter((product) => {
    const text = `${product.name} ${product.short} ${product.description} ${product.sku} ${product.keywords.join(' ')} ${categories.find((category) => category.slug === product.category)?.name ?? ''}`.toLowerCase();
    const belongsToCollection = !cat || product.category === cat.slug || categories.some((category) => category.slug === product.category && category.parentSlug === cat.slug);
    if (!product.published || !belongsToCollection || (q && !text.includes(q))) return false;
    if (min > 0 || max > 0) {
      if (!product.priceVerified || (min > 0 && product.price < min) || (max > 0 && product.price > max)) return false;
    }
    if (inStockOnly && (!product.priceVerified || !product.inStock || (product.inventoryQty !== undefined && product.inventoryQty <= 0))) return false;
    return true;
  });
  list = [...list].sort((a, b) => {
    if (sort === 'low') return (a.priceVerified ? a.price : Number.POSITIVE_INFINITY) - (b.priceVerified ? b.price : Number.POSITIVE_INFINITY);
    if (sort === 'high') return (b.priceVerified ? b.price : -1) - (a.priceVerified ? a.price : -1);
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'available') return Number(b.inStock && b.priceVerified) - Number(a.inStock && a.priceVerified);
    return Number(b.featured) - Number(a.featured);
  });
  const shown = list.slice(0, page * PAGE);
  const title = cat ? cat.name : q ? `Results for “${sp.get('q')}”` : 'Shop all';
  const pill = (active: boolean) => `rounded-full border px-4 py-1.5 text-sm transition ${active ? 'border-[#1d1c18] bg-[#1d1c18] text-white' : 'border-[#ded9ce] bg-white text-[#514d44] hover:border-[#b9a46e]'}`;
  const hasFilters = Boolean(q || min > 0 || max > 0 || inStockOnly || sort !== 'featured');
  const recommendations = products.filter((product) => product.published && product.featured && !list.some((match) => match.slug === product.slug)).slice(0, 3);

  if (slug && !cat) return <NotFound />;

  return <main className="wrap py-8 sm:py-12">
    <Seo title={`${title} | KACHI`} description={cat ? cat.blurb : 'Browse every KACHI product.'} />
    <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Explore the KACHI edit</p>
    {parent && <nav aria-label="Breadcrumb" className="mb-3 text-xs text-[#77736b]"><Link to={`/collections/${parent.slug}`} className="font-semibold text-[#6d5933] underline underline-offset-4">{parent.name}</Link><span className="mx-2">/</span>{cat?.name}</nav>}
    <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
    {cat && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#77736b]">{cat.blurb}</p>}
    <nav aria-label="Product categories" className="my-6 flex gap-2 overflow-x-auto pb-1">
      <Link to="/shop" className={pill(!cat)} aria-current={!cat ? 'page' : undefined}>All</Link>{categories.filter((category) => !category.parentSlug || category.parentSlug === (parent?.slug ?? cat?.slug) || category.slug === slug).map((category) => <Link key={category.slug} to={`/collections/${category.slug}`} className={pill(category.slug === slug)} aria-current={category.slug === slug ? 'page' : undefined}>{category.name}</Link>)}
    </nav>
    {children.length > 0 && <section aria-label={`${cat?.name} categories`} className="mb-8"><h2 className="mb-4 font-heading text-xl font-semibold text-[#28261f]">Browse {cat?.name}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{children.map((category) => <Link key={category.slug} to={`/collections/${category.slug}`} className="group rounded-2xl border border-[#ece8df] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#c6b58e] hover:shadow-sm"><span style={{ backgroundColor: category.color }} className="mb-3 grid size-10 place-items-center rounded-xl text-[#443b2c]"><CategoryArtwork category={category.slug} size={20} /></span><span className="block text-sm font-semibold text-[#28261f]">{category.name}</span><span className="mt-1 block text-xs leading-relaxed text-[#77736b]">{category.blurb}</span></Link>)}</div></section>}
    <div className="mb-5 grid gap-3 rounded-2xl border border-[#ece8df] bg-[#f7f5f0] p-3 sm:p-4 md:grid-cols-[minmax(0,1fr)_auto_auto_auto] md:items-end">
      <label className="block"><span className="sr-only">Search products</span><input type="search" value={sp.get('q') ?? ''} onChange={(event) => set('q', event.target.value)} placeholder="Search products or SKU" className="min-h-12 w-full rounded-xl border border-[#ded9ce] bg-white px-4 text-sm outline-none transition placeholder:text-[#a09b90] focus:border-[#a48a55] focus:ring-2 focus:ring-[#d6b779]/25" /></label>
      <label className="block"><span className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#827b6c]">Sort by</span><select value={sort} onChange={(event) => set('sort', event.target.value)} className="min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm text-[#343129] outline-none focus:border-[#a48a55] sm:min-w-40"><option value="featured">Featured</option><option value="available">Availability</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name: A to Z</option></select></label>
      <div className="grid grid-cols-2 gap-2"><label className="block"><span className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#827b6c]">Min ({settings.currency})</span><input aria-label="Minimum price" type="number" min="0" step="0.01" value={min || ''} onChange={(event) => set('min', event.target.value)} placeholder="0" className="min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm text-[#343129] outline-none focus:border-[#a48a55] sm:w-28" /></label><label className="block"><span className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#827b6c]">Max ({settings.currency})</span><input aria-label="Maximum price" type="number" min="0" step="0.01" value={max || ''} onChange={(event) => set('max', event.target.value)} placeholder="Any" className="min-h-11 w-full rounded-xl border border-[#ded9ce] bg-white px-3 text-sm text-[#343129] outline-none focus:border-[#a48a55] sm:w-28" /></label></div>
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[#ded9ce] bg-white px-3 text-xs font-medium text-[#514d44] md:col-span-4"><input type="checkbox" checked={inStockOnly} onChange={(event) => set('stock', event.target.checked ? '1' : '')} className="size-4 accent-[#8b713d]" />In stock only</label>
    </div>
    <div className="mb-4 flex items-center justify-between text-xs text-[#77736b]"><span>{list.length} {list.length === 1 ? 'find' : 'finds'}</span>{hasFilters && <button type="button" onClick={() => setSp(new URLSearchParams())} className="font-semibold text-[#625333] underline decoration-[#cdbb91] underline-offset-4 hover:text-black">Clear filters</button>}</div>
    {shown.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">{shown.map((product) => <ProductCard key={product.slug} p={product} />)}</div> : <section className="rounded-2xl border border-dashed border-[#d9d3c6] bg-[#f8f6f1] px-5 py-10 text-center"><p className="font-heading text-lg font-semibold text-[#343129]">{cat && !hasFilters ? 'No products in this category yet.' : 'No finds match those filters.'}</p><p className="mt-2 text-sm text-[#77736b]">{cat && !hasFilters ? 'Check back soon or explore the other collections.' : 'Try a broader phrase or remove the price range.'}</p>{hasFilters && <button type="button" className="mt-4 rounded-full border border-[#d9d1bf] bg-white px-5 py-2.5 text-xs font-semibold text-[#5d5035]" onClick={() => setSp(new URLSearchParams())}>Clear filters</button>}</section>}
    {shown.length < list.length && <div className="mt-9 flex justify-center"><button className="min-h-12 rounded-full border border-[#ded9ce] bg-white px-7 text-sm font-semibold text-[#514d44] transition hover:border-[#b9a46e] hover:bg-[#faf8f3]" onClick={() => set('page', String(page + 1))}>Load more finds</button></div>}
    {!list.length && (!cat || hasFilters) && recommendations.length > 0 && <section className="mt-10"><h2 className="mb-5 font-heading text-xl font-semibold text-[#28261f]">Popular finds</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{recommendations.map((product) => <ProductCard key={product.slug} p={product} />)}</div></section>}
  </main>;
}
