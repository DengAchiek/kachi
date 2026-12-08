import { GitCompareArrows, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import ProductCard from '../components/ProductCard';
import { categories } from '../data/products';
import { fmt } from '../lib/format';
import { useCatalog } from '../store/catalog';
import { useShopper } from '../store/shopper';

export default function ComparePage() {
  const { products, settings } = useCatalog();
  const { compare, toggleCompared } = useShopper();
  const selected = compare.map((slug) => products.find((product) => product.slug === slug && product.published)).filter((product) => product !== undefined);
  const additions = products.filter((product) => product.published && !compare.includes(product.slug)).slice(0, 8);
  const rows: { label: string; value: (product: (typeof selected)[number]) => string }[] = [
    { label: 'Category', value: (product) => categories.find((category) => category.slug === product.category)?.name ?? product.category },
    { label: 'Price', value: (product) => product.priceVerified ? fmt(product.price, settings.currency) : 'Price coming soon' },
    { label: 'Availability', value: (product) => !product.priceVerified ? 'Price and stock being confirmed' : product.inStock && (product.inventoryQty === undefined || product.inventoryQty > 0) ? product.inventoryQty !== undefined && product.inventoryQty <= 5 ? `Low stock · ${product.inventoryQty} left` : 'In stock' : 'Sold out' },
    { label: 'Options', value: (product) => product.variants.join(', ') || 'Standard' },
    { label: 'Features', value: (product) => product.features.join(' · ') || 'See product details' },
    { label: 'SKU', value: (product) => product.sku },
  ];

  return (
    <main className="wrap max-w-7xl py-10 sm:py-14">
      <Seo title="Compare products | KACHI" description="Compare KACHI product details side by side." />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9c8658]">Make the right choice</p><h1 className="font-heading text-3xl font-semibold tracking-tight text-[#25231e] sm:text-4xl">Compare products</h1><p className="mt-2 text-sm text-[#77736b]">Select up to four products to compare their details.</p></div>
        <div className="flex items-center gap-3"><span className="rounded-full bg-[#f2ede1] px-3 py-2 text-xs font-semibold text-[#6d5933]">{selected.length}/4 selected</span>{selected.length > 0 && <button type="button" onClick={() => selected.forEach((product) => toggleCompared(product.slug))} className="text-xs font-semibold text-[#6d5933] underline underline-offset-4">Clear all</button>}</div>
      </div>

      {selected.length > 0 ? <div className="mt-7 overflow-x-auto rounded-2xl border border-[#e9e4d9] bg-white shadow-sm">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead><tr><th className="w-36 border-b border-[#eeeae2] p-4 text-[10px] font-semibold uppercase tracking-wide text-[#858075]" scope="col">Product</th>{selected.map((product) => <th key={product.slug} className="min-w-48 border-b border-l border-[#eeeae2] p-4 align-top" scope="col"><div className="flex items-start justify-between gap-2"><div><p className="font-heading text-base font-semibold text-[#28261f]">{product.name}</p><Link to={`/product/${product.slug}`} className="mt-1 inline-block text-[10px] font-semibold text-[#6d5933] underline underline-offset-4">View details</Link></div><button type="button" aria-label={`Remove ${product.name} from comparison`} onClick={() => toggleCompared(product.slug)} className="grid size-8 shrink-0 place-items-center rounded-full border border-[#e9e4d9] text-[#77736b] hover:bg-[#f7f5f0]"><X size={15} /></button></div></th>)}</tr></thead>
          <tbody>
            <tr><th scope="row" className="border-b border-[#eeeae2] p-4 text-[10px] font-semibold uppercase tracking-wide text-[#858075]">Summary</th>{selected.map((product) => <td key={product.slug} className="border-b border-l border-[#eeeae2] p-4 align-top text-xs leading-relaxed text-[#514d44]">{product.short}</td>)}</tr>
            {rows.map((row) => <tr key={row.label}><th scope="row" className="border-b border-[#eeeae2] p-4 text-[10px] font-semibold uppercase tracking-wide text-[#858075]">{row.label}</th>{selected.map((product) => <td key={product.slug} className={`border-b border-l border-[#eeeae2] p-4 align-top text-xs leading-relaxed ${row.label === 'Availability' && product.priceVerified && product.inStock ? 'font-semibold text-emerald-800' : 'text-[#514d44]'}`}>{row.value(product)}</td>)}</tr>)}
          </tbody>
        </table>
      </div> : <div className="mt-7 rounded-2xl border border-dashed border-[#d9d3c6] bg-white px-6 py-12 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f2ede1] text-[#806b40]"><GitCompareArrows size={20} /></span><h2 className="mt-4 font-heading text-xl font-semibold text-[#343129]">Choose products to compare</h2><p className="mt-2 text-sm text-[#77736b]">Use the compare control on a product card, then return here to view key details together.</p><Link to="/shop" className="mt-5 inline-flex min-h-10 items-center justify-center rounded-full bg-[#1d1c18] px-5 text-xs font-semibold text-white">Browse the shop</Link></div>}

      {selected.length > 0 && selected.length < 4 && additions.length > 0 && <section className="mt-10"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9c8658]">Keep comparing</p><h2 className="font-heading text-xl font-semibold text-[#25231e]">Add another product</h2></div><Link to="/shop" className="text-xs font-semibold text-[#6d5933] underline underline-offset-4">Browse all</Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{additions.map((product) => <ProductCard key={product.slug} p={product} />)}</div></section>}
    </main>
  );
}
