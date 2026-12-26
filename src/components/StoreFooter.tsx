import { ArrowUp, Headphones, Instagram, PackageCheck, Truck, Youtube } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../store/catalog';

const footerLink = 'rounded-sm text-sm text-[#c2bdb1] transition-colors hover:text-[#e6c989] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold';

function PinterestIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] fill-current"><path d="M12 0C5.372 0 0 5.372 0 12c0 5.084 3.163 9.426 7.627 11.263-.032-.95-.006-2.088.237-3.117l1.55-6.568s-.384-.77-.384-1.908c0-1.79 1.038-3.127 2.331-3.127 1.1 0 1.63.827 1.63 1.818 0 1.107-.705 2.763-1.07 4.298-.306 1.285.644 2.332 1.91 2.332 2.292 0 4.054-2.416 4.054-5.903 0-3.086-2.218-5.242-5.386-5.242-3.669 0-5.822 2.752-5.822 5.596 0 1.108.426 2.296 1.077 2.943.118.116.135.218.1.337l-.403 1.64c-.065.27-.21.327-.486.197-1.806-.84-2.936-3.473-2.936-5.588 0-4.55 3.306-8.727 9.53-8.727 5.003 0 8.892 3.566 8.892 8.33 0 4.97-3.134 8.968-7.485 8.968-1.462 0-2.836-.76-3.306-1.659l-.9 3.431c-.325 1.257-1.205 2.832-1.794 3.791A12 12 0 1 0 12 0Z" /></svg>;
}

export default function StoreFooter() {
  const { categories, settings } = useCatalog();
  const socials = [
    { name: 'Instagram', url: settings.socialLinks.instagram, icon: <Instagram size={18} /> },
    { name: 'Pinterest', url: settings.socialLinks.pinterest, icon: <PinterestIcon /> },
    { name: 'YouTube', url: settings.socialLinks.youtube, icon: <Youtube size={19} /> },
  ].filter((social) => social.url.trim());
  const collections = categories.filter((category) => !category.parentSlug);
  const contactConfigured = Boolean(settings.contactEmail && !settings.contactEmail.endsWith('@example.com'));
  const top = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const services = [
    { icon: <PackageCheck size={21} />, title: 'Your orders', detail: 'View your order history', to: '/account' },
    { icon: <Truck size={21} />, title: 'Shipping information', detail: 'Explore delivery details', to: '/help/shipping' },
    { icon: <Headphones size={21} />, title: 'Customer support', detail: 'Find help with your purchase', to: '/help/contact' },
  ];

  return <footer className="mt-20 bg-[#171612] text-[#c2bdb1]">
    <div className="border-b border-white/10 bg-[#201e18]">
      <nav aria-label="Shopping help" className="mx-auto grid max-w-7xl gap-1 px-5 py-4 sm:grid-cols-3 sm:gap-0 sm:px-8">
        {services.map((service) => <Link key={service.to} to={service.to} className="group flex items-center gap-3 rounded-xl p-3 transition hover:bg-white/5 sm:justify-center sm:rounded-none sm:border-r sm:border-white/10 last:sm:border-r-0">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border border-[#a98d55]/35 bg-[#a98d55]/10 text-[#dfc181]">{service.icon}</span>
          <span><span className="block text-sm font-semibold text-[#f2ead9]">{service.title}</span><span className="mt-0.5 block text-xs text-[#aaa396]">{service.detail}</span></span>
        </Link>)}
      </nav>
    </div>
    <div className="mx-auto grid max-w-7xl gap-9 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-10 lg:py-16">
      <div>
        <img src="/kachi-logo-navbar.png" alt="KACHI" className="h-16 w-40 object-contain object-left" />
        <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#c2bdb1]">Thoughtfully selected finds for everyday living, from personal care to home, travel and tech.</p>
        {socials.length > 0 && <div className="mt-5 flex flex-wrap gap-2" aria-label="Social profiles">{socials.map((social) => <a key={social.name} href={social.url} target="_blank" rel="noreferrer" aria-label={`${social.name} (opens in a new tab)`} className="grid size-10 place-items-center rounded-full border border-white/15 text-[#d9d1c0] transition hover:border-[#b49a63] hover:text-[#e6c989]">{social.icon}</a>)}</div>}
      </div>
      <nav aria-label="Footer shop" className="flex flex-col items-start gap-2.5">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e6c989]">Shop collections</h2>
        <Link className={footerLink} to="/shop">Shop all</Link>
        {collections.map((category) => <Link key={category.slug} className={footerLink} to={`/collections/${category.slug}`}>{category.name}</Link>)}
      </nav>
      <nav aria-label="Customer care" className="flex flex-col items-start gap-2.5">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e6c989]">Customer care</h2>
        <Link className={footerLink} to="/help/faq">FAQs</Link>
        <Link className={footerLink} to="/help/shipping">Shipping information</Link>
        <Link className={footerLink} to="/help/returns">Returns policy</Link>
        <Link className={footerLink} to="/help/contact">Contact us</Link>
        {contactConfigured && <a className={`${footerLink} break-all`} href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>}
      </nav>
      <nav aria-label="Your account" className="flex flex-col items-start gap-2.5">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e6c989]">Your account</h2>
        <Link className={footerLink} to="/account">My account & orders</Link>
        <Link className={footerLink} to="/register">Create an account</Link>
        <Link className={footerLink} to="/wishlist">Saved finds</Link>
        <Link className={footerLink} to="/compare">Compare products</Link>
        <Link className={footerLink} to="/cart">Shopping bag</Link>
      </nav>
    </div>
    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-[#aaa396] sm:px-8">
        <span>© {new Date().getFullYear()} KACHI. All rights reserved.</span>
        <span className="rounded-full border border-white/15 px-3 py-1.5">Store currency · {settings.currency}</span>
        <button type="button" onClick={top} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 font-semibold text-[#d9c18a] transition hover:bg-white/5 hover:text-white"><ArrowUp size={15} /> Back to top</button>
      </div>
    </div>
  </footer>;
}
