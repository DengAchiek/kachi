import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Category, Product } from '../data/products';
import CategoryArtwork from './CategoryArtwork';

type CarouselCategory = { slug: string; name: string; color: string; image?: string; all?: boolean };

function CategoryTile({ item, active, duplicate }: { item: CarouselCategory; active: boolean; duplicate: boolean }) {
  const [failedImage, setFailedImage] = useState<string>();
  const showImage = Boolean(item.image && failedImage !== item.image);
  return <Link
    to={item.all ? '/shop' : `/collections/${item.slug}`}
    tabIndex={duplicate ? -1 : undefined}
    aria-current={active ? 'page' : undefined}
    className={`group relative block h-28 w-40 shrink-0 overflow-hidden rounded-2xl border bg-[#eee8dc] shadow-sm transition sm:h-32 sm:w-48 ${active ? 'border-[#987a40] ring-2 ring-[#b89a59] ring-offset-2' : 'border-[#e4ded1] hover:border-[#ad9561] hover:shadow-md'}`}
  >
    {showImage ? <img src={item.image} alt="" loading="lazy" decoding="async" onError={() => setFailedImage(item.image)} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" /> :
      <span className="absolute inset-0 flex items-center justify-center pb-5 text-[#493e2c]" style={{ background: `radial-gradient(circle at 72% 16%, #ffffffaa, transparent 35%), linear-gradient(140deg, ${item.color}, #f4eee3)` }}>
        <span className="grid size-16 place-items-center rounded-[1.3rem] border border-white/60 bg-white/35 shadow-sm transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none">
          {item.all ? <LayoutGrid size={32} strokeWidth={1.5} aria-hidden="true" /> : <CategoryArtwork category={item.slug} size={34} />}
        </span>
      </span>}
    <span className="absolute inset-0 bg-gradient-to-t from-[#191710]/85 via-[#191710]/15 to-transparent" />
    <span className="absolute inset-x-0 bottom-0 px-3 pb-3 text-sm font-semibold leading-tight text-white drop-shadow-sm">{item.name}</span>
  </Link>;
}

export default function CategoryCarousel({ categories, products, current }: { categories: Category[]; products: Product[]; current?: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const firstGroup = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const lastWritten = useRef(0);
  const pauseUntil = useRef(0);
  const pointerDown = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const imageFor = (category?: Category) => {
    const matches = products.filter((product) => product.published && (product.image || product.images?.[0]) && (!category || product.category === category.slug || categories.some((child) => child.slug === product.category && child.parentSlug === category.slug)));
    const product = matches.find((match) => match.featured) ?? matches[0];
    return product?.image || product?.images?.[0];
  };
  const items: CarouselCategory[] = [
    { slug: 'all', name: 'All collections', color: '#d4c6a8', image: imageFor(), all: true },
    ...categories.map((category) => ({ ...category, image: imageFor(category) })),
  ];
  const itemKeys = items.map((item) => item.slug).join('|');

  useEffect(() => {
    const element = viewport.current;
    const group = firstGroup.current;
    if (!element || !group) return;
    const activeIndex = current ? itemKeys.split('|').indexOf(current) : 0;
    const tile = group.children[activeIndex] as HTMLElement | undefined;
    if (!tile || activeIndex <= 0) return;
    const offset = tile.getBoundingClientRect().left - group.getBoundingClientRect().left;
    position.current = Math.max(0, offset - (element.clientWidth - tile.offsetWidth) / 2);
    element.scrollLeft = position.current;
    lastWritten.current = element.scrollLeft;
    // Recenter when the selected category or the available categories change.
  }, [current, itemKeys]);

  useEffect(() => {
    if (paused || reducedMotion || hovered || focused) return;
    let frame = 0;
    let previous = 0;
    const tick = (time: number) => {
      const element = viewport.current;
      const width = firstGroup.current?.offsetWidth ?? 0;
      if (element && width && previous && !pointerDown.current && time >= pauseUntil.current) {
        position.current = (position.current + Math.min(time - previous, 50) * 0.025) % width;
        element.scrollLeft = position.current;
        lastWritten.current = element.scrollLeft;
      }
      previous = time;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, reducedMotion, hovered, focused]);

  const move = (direction: number) => {
    const element = viewport.current;
    const width = firstGroup.current?.offsetWidth ?? 0;
    if (!element || !width) return;
    const tile = firstGroup.current?.firstElementChild as HTMLElement | null;
    const step = (tile?.offsetWidth ?? 160) + 12;
    position.current = ((element.scrollLeft + direction * step) % width + width) % width;
    element.scrollLeft = position.current;
    lastWritten.current = element.scrollLeft;
    pauseUntil.current = performance.now() + 2500;
  };

  return <section aria-label="Explore product categories" className="my-7"
    onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHovered(false); }}
    onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-[#28261f]">Explore categories</h2>
      <div className="flex items-center gap-1.5">
        {!reducedMotion && <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play category carousel' : 'Pause category carousel'} aria-pressed={paused} className="grid size-9 place-items-center rounded-full border border-[#ded9ce] bg-white text-[#514d44] hover:border-[#ad9561]">{paused ? <Play size={15} /> : <Pause size={15} />}</button>}
        <button type="button" onClick={() => move(-1)} aria-label="Previous categories" className="grid size-9 place-items-center rounded-full border border-[#ded9ce] bg-white text-[#514d44] hover:border-[#ad9561]"><ChevronLeft size={18} /></button>
        <button type="button" onClick={() => move(1)} aria-label="Next categories" className="grid size-9 place-items-center rounded-full border border-[#ded9ce] bg-white text-[#514d44] hover:border-[#ad9561]"><ChevronRight size={18} /></button>
      </div>
    </div>
    <div ref={viewport} className="category-carousel-viewport overflow-x-auto py-1"
      onPointerDown={() => { pointerDown.current = true; }}
      onPointerUp={() => { pointerDown.current = false; pauseUntil.current = performance.now() + 2500; }}
      onPointerCancel={() => { pointerDown.current = false; pauseUntil.current = performance.now() + 2500; }}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') pointerDown.current = false; }}
      onScroll={() => {
        const element = viewport.current;
        const width = firstGroup.current?.offsetWidth ?? 0;
        if (!element || !width || Math.abs(element.scrollLeft - lastWritten.current) < 1) return;
        position.current = element.scrollLeft % width;
        if (element.scrollLeft >= width) element.scrollLeft = position.current;
        lastWritten.current = element.scrollLeft;
        pauseUntil.current = performance.now() + 2500;
      }}>
      <div className="flex w-max">
        {[0, 1, 2].map((copy) => <div key={copy} ref={copy === 0 ? firstGroup : undefined} aria-hidden={copy > 0 ? true : undefined} className="category-carousel-group flex shrink-0 justify-between gap-3 pr-3">
          {items.map((item) => <CategoryTile key={item.slug} item={item} active={item.all ? !current : item.slug === current} duplicate={copy > 0} />)}
        </div>)}
      </div>
    </div>
  </section>;
}
