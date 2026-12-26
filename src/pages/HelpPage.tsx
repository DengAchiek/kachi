import { Link, useParams } from 'react-router-dom';
import { ChevronRight, Mail, PackageCheck } from 'lucide-react';
import Seo from '../components/Seo';
import { useCatalog } from '../store/catalog';
import { fmt } from '../lib/format';
import NotFound from './NotFound';

const topics = [
  { slug: 'faq', title: 'Frequently asked questions' },
  { slug: 'shipping', title: 'Shipping information' },
  { slug: 'returns', title: 'Returns policy' },
  { slug: 'contact', title: 'Contact us' },
];

export default function HelpPage() {
  const { topic } = useParams();
  const { settings } = useCatalog();
  const selected = topics.find((item) => item.slug === topic);
  if (!selected) return <NotFound />;
  const contactConfigured = Boolean(settings.contactEmail && !settings.contactEmail.endsWith('@example.com'));
  const { shipping } = settings;
  const questions = [
    { title: 'How do I place an order?', answer: 'Browse the shop, open a product, and add your selection to your bag. Open your bag to review it and continue to checkout.' },
    { title: 'Where can I see my orders?', answer: 'Sign in to your KACHI account to see your orders and their payment status.' },
    { title: 'How are shipping costs calculated?', answer: 'Visit Shipping information for the rates currently published by the store.' },
    { title: 'How do I request a return?', answer: 'Read the returns policy and contact customer support if you need help with a return.' },
  ];
  return <div className="wrap py-10 sm:py-16">
    <Seo title={`${selected.title} | KACHI`} description={`KACHI customer care — ${selected.title}.`} />
    <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#927a46]">KACHI customer care</p>
    <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{selected.title}</h1>
    <div className="mt-8 grid gap-6 md:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label="Customer care topics" className="flex flex-col gap-1 rounded-2xl border border-[#e7e0d2] bg-[#f7f4ed] p-3">
        {topics.map((item) => <Link key={item.slug} to={`/help/${item.slug}`} aria-current={item.slug === topic ? 'page' : undefined} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${item.slug === topic ? 'bg-[#25221b] text-white' : 'text-[#554e40] hover:bg-white'}`}>{item.title}<ChevronRight size={15} /></Link>)}
      </nav>
      <article className="min-w-0 rounded-2xl border border-[#e7e0d2] bg-white p-5 sm:p-8">
        {topic === 'faq' && <div className="divide-y divide-[#e7e0d2]">{questions.map((question) => <details key={question.title} className="group py-4 first:pt-0 last:pb-0"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-[#28261f]">{question.title}<ChevronRight size={17} className="shrink-0 transition-transform group-open:rotate-90" /></summary><p className="mt-3 text-sm leading-relaxed text-[#68645b]">{question.answer}</p></details>)}</div>}
        {topic === 'shipping' && <div className="space-y-4 text-sm leading-relaxed text-[#68645b]">
          <span className="grid size-11 place-items-center rounded-xl bg-[#f2ebda] text-[#806835]"><PackageCheck size={21} /></span>
          {!shipping.configured ? <p>Shipping rates are not yet published. Please check back for delivery details.</p> : <>
            <p>Shipping rates are shown in {settings.currency}.</p>
            {shipping.zones.length ? <ul className="divide-y divide-[#e7e0d2] rounded-xl border border-[#e7e0d2] px-4">{shipping.zones.map((zone, index) => <li key={`${zone.name}-${index}`} className="py-3"><span className="font-semibold text-[#28261f]">{zone.name}</span><span className="float-right">{fmt(zone.rate, settings.currency)}</span><p className="mt-1 text-xs">{zone.countries.join(', ')}</p></li>)}</ul> : <p>Flat shipping rate <strong>{fmt(shipping.flatRate, settings.currency)}</strong>.</p>}
            {shipping.freeShippingMinimum > 0 && <p>Free shipping threshold <strong>{fmt(shipping.freeShippingMinimum, settings.currency)}</strong>.</p>}
          </>}
        </div>}
        {topic === 'returns' && <div className="space-y-4 text-sm leading-relaxed text-[#68645b]"><p className="whitespace-pre-line">{settings.returnsPolicy}</p><Link to="/help/contact" className="inline-block font-semibold text-[#705a2c] underline underline-offset-4">Contact customer support</Link></div>}
        {topic === 'contact' && <div className="space-y-4 text-sm leading-relaxed text-[#68645b]"><span className="grid size-11 place-items-center rounded-xl bg-[#f2ebda] text-[#806835]"><Mail size={21} /></span>{contactConfigured ? <><p>For help with an order or product, email customer support.</p><a href={`mailto:${settings.contactEmail}`} className="inline-block break-all font-semibold text-[#705a2c] underline underline-offset-4">{settings.contactEmail}</a></> : <p>Customer support contact details have not been published yet.</p>}<Link to="/account" className="block font-semibold text-[#705a2c] underline underline-offset-4">View your account and orders</Link></div>}
      </article>
    </div>
  </div>;
}
