import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Clock3, Search, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../store/catalog';

const SEARCH_HISTORY_KEY = 'kachi-search-history';
type Suggestion = { type: 'product' | 'category'; slug: string; label: string; detail: string };

function normalize(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').trim();
}

function editDistance(left: string, right: string) {
  if (Math.abs(left.length - right.length) > 2) return 3;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      current[column] = Math.min(current[column - 1] + 1, previous[column] + 1, previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[right.length];
}

export default function ProductSearch({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { products, categories } = useCatalog();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [history, setHistory] = useState<string[]>(() => {
    try { const items: unknown = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]'); return Array.isArray(items) ? items.filter((item): item is string => typeof item === 'string').slice(0, 5) : []; }
    catch { return []; }
  });
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputId = compact ? 'mobile-product-search' : 'product-search';
  const normalizedQuery = normalize(query);

  const { suggestions, correction } = useMemo(() => {
    if (!normalizedQuery) return { suggestions: [] as Suggestion[], correction: '' };
    const categoryMatches: Suggestion[] = categories.filter((category) => normalize(`${category.name} ${category.blurb} ${category.slug}`).includes(normalizedQuery)).slice(0, 2).map((category) => ({ type: 'category', slug: category.slug, label: category.name, detail: 'Collection' }));
    const productMatches: Suggestion[] = products.filter((product) => product.published && normalize(`${product.name} ${product.short} ${product.description} ${product.sku} ${product.keywords.join(' ')} ${categories.find((category) => category.slug === product.category)?.name ?? ''}`).includes(normalizedQuery)).sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 5).map((product) => ({ type: 'product', slug: product.slug, label: product.name, detail: product.short }));
    const directMatches = [...productMatches, ...categoryMatches].slice(0, 6);
    if (directMatches.length || normalizedQuery.split(/\s+/).length !== 1 || normalizedQuery.length < 4) return { suggestions: directMatches, correction: '' };
    const vocabulary = new Set<string>();
    products.filter((product) => product.published).forEach((product) => `${product.name} ${product.keywords.join(' ')}`.split(/[^\p{L}\p{N}]+/u).forEach((word) => { if (word.length >= 4) vocabulary.add(normalize(word)); }));
    categories.forEach((category) => category.name.split(/[^\p{L}\p{N}]+/u).forEach((word) => { if (word.length >= 4) vocabulary.add(normalize(word)); }));
    const maxDistance = normalizedQuery.length >= 7 ? 2 : 1;
    const closest = [...vocabulary].map((word) => ({ word, distance: editDistance(normalizedQuery, word) })).filter((item) => item.distance > 0 && item.distance <= maxDistance).sort((a, b) => a.distance - b.distance || Math.abs(normalizedQuery.length - a.word.length) - Math.abs(normalizedQuery.length - b.word.length))[0];
    if (!closest) return { suggestions: directMatches, correction: '' };
    const correctedProducts: Suggestion[] = products.filter((product) => product.published && `${product.name} ${product.keywords.join(' ')}`.split(/[^\p{L}\p{N}]+/u).some((word) => normalize(word) === closest.word)).sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 5).map((product) => ({ type: 'product', slug: product.slug, label: product.name, detail: `Closest match · ${product.short}` }));
    return { suggestions: correctedProducts, correction: correctedProducts.length ? `Closest match for “${normalizedQuery}”: “${closest.word}”` : '' };
  }, [categories, products, normalizedQuery]);

  const visible = focused && Boolean(normalizedQuery || history.length);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setFocused(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  function saveSearch(value: string) {
    const next = [value.trim(), ...history.filter((item) => normalize(item) !== normalize(value))].filter(Boolean).slice(0, 5);
    setHistory(next);
    try { localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next)); } catch { /* Search still works when browser storage is unavailable. */ }
  }

  function submit(event?: FormEvent, value = query) {
    event?.preventDefault();
    const search = value.trim();
    if (!search) { navigate('/shop'); onNavigate?.(); setFocused(false); return; }
    saveSearch(search);
    navigate(`/shop?q=${encodeURIComponent(search)}`);
    setQuery(search);
    setFocused(false);
    onNavigate?.();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const options = normalizedQuery ? suggestions : history.map((item) => ({ type: 'product' as const, slug: '', label: item, detail: 'Recent search' }));
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((current) => Math.min(options.length - 1, current + 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((current) => Math.max(-1, current - 1)); }
    else if (event.key === 'Escape') setFocused(false);
    else if (event.key === 'Enter' && activeIndex >= 0 && options[activeIndex]) {
      event.preventDefault();
      const selected = options[activeIndex];
      if (selected.detail === 'Recent search') submit(undefined, selected.label);
      else { saveSearch(query); navigate(selected.type === 'category' ? `/collections/${selected.slug}` : `/product/${selected.slug}`); setFocused(false); onNavigate?.(); }
    }
  }

  return (
    <div ref={rootRef} className={`relative ${compact ? 'w-full' : 'w-full max-w-2xl'}`}>
      <form role="search" onSubmit={(event) => submit(event)} className="flex min-h-11 overflow-hidden rounded-xl border border-[#d9d2c3] bg-white shadow-sm transition focus-within:border-[#a48a55] focus-within:ring-2 focus-within:ring-[#d6b779]/25">
        <label htmlFor={inputId} className="sr-only">Search products and collections</label>
        <span className="grid w-11 shrink-0 place-items-center text-[#8c8063]"><Search size={17} /></span>
        <input id={inputId} type="search" autoComplete="off" value={query} onFocus={() => setFocused(true)} onChange={(event) => { setQuery(event.target.value); setActiveIndex(-1); }} onKeyDown={handleKeyDown} placeholder="Search products and collections" className="min-w-0 flex-1 border-0 bg-transparent py-2 pr-2 text-sm text-[#28261f] outline-none ring-0 placeholder:text-[#9a958a] focus:ring-0" aria-expanded={visible} aria-controls={`${inputId}-suggestions`} aria-autocomplete="list" />
        {query && <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); setFocused(true); }} className="grid w-9 shrink-0 place-items-center text-[#8c877d] hover:text-black"><X size={15} /></button>}
        <button type="submit" className="m-1 inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#1d1c18] px-4 text-xs font-semibold text-white transition hover:bg-[#3a3529]"><span className="hidden sm:inline">Search</span><ArrowRight size={15} /></button>
      </form>
      {visible && <div id={`${inputId}-suggestions`} role="listbox" aria-label="Search suggestions" className="absolute inset-x-0 top-[calc(100%+8px)] z-50 max-h-[min(70vh,420px)] overflow-y-auto rounded-2xl border border-[#e7e1d5] bg-white p-2 text-[#28261f] shadow-[0_22px_55px_-25px_rgba(25,22,15,.4)]">
        {normalizedQuery ? suggestions.length ? <>
          {correction && <p className="px-3 pb-1 pt-2 text-[10px] text-[#858075]">{correction}</p>}
          {suggestions.map((suggestion, index) => <Link key={`${suggestion.type}-${suggestion.slug}`} role="option" aria-selected={activeIndex === index} to={suggestion.type === 'category' ? `/collections/${suggestion.slug}` : `/product/${suggestion.slug}`} onClick={() => { saveSearch(query); setFocused(false); onNavigate?.(); }} className={`flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 py-2 transition ${activeIndex === index ? 'bg-[#f4f0e7]' : 'hover:bg-[#faf8f3]'}`}><span className="min-w-0"><span className="block truncate text-xs font-semibold">{suggestion.label}</span><span className="mt-0.5 block truncate text-[10px] text-[#858075]">{suggestion.detail}</span></span><span className="shrink-0 rounded-full bg-[#f4f0e7] px-2 py-1 text-[9px] font-semibold uppercase tracking-wide text-[#736446]">{suggestion.type}</span></Link>)}
          <button type="button" onClick={() => submit(undefined, query)} className="mt-1 flex min-h-11 w-full items-center justify-between rounded-xl border-t border-[#eeeae2] px-3 pt-1 text-left text-xs font-semibold text-[#625333] hover:bg-[#faf8f3]">See all results for “{query.trim()}”<ArrowRight size={14} /></button>
        </> : <div className="px-3 py-5 text-center"><p className="text-xs font-semibold text-[#514d44]">No matching products or collections</p><p className="mt-1 text-[10px] text-[#858075]">Try a category, product name, or SKU.</p><button type="button" onClick={() => submit(undefined, query)} className="mt-3 text-xs font-semibold text-[#625333] underline underline-offset-4">See all search results</button></div> : <>
          <div className="flex items-center justify-between px-3 py-2"><p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#858075]"><Clock3 size={13} />Recent searches</p>{history.length > 0 && <button type="button" onClick={() => { setHistory([]); try { localStorage.removeItem(SEARCH_HISTORY_KEY); } catch { /* Ignore unavailable storage. */ } }} className="text-[10px] font-semibold text-[#7b6a43] underline underline-offset-4">Clear</button>}</div>
          {history.length ? history.map((item) => <button key={item} type="button" onClick={() => submit(undefined, item)} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-xs text-[#514d44] hover:bg-[#faf8f3]"><Search size={13} className="text-[#aaa18e]" />{item}</button>) : <p className="px-3 py-3 text-xs text-[#858075]">Your recent searches will appear here on this device.</p>}
        </>}
      </div>}
    </div>
  );
}
