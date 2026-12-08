import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SITE_URL } from '../lib/format';
function upsert(tag: 'meta' | 'link', key: string, val: string, attrs: Record<string, string>) {
  let el = document.head.querySelector(`${tag}[${key}="${val}"]`);
  if (!el) { el = document.createElement(tag); el.setAttribute(key, val); document.head.appendChild(el); }
  Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
}
export default function Seo({ title, description, jsonLd }: { title: string; description: string; jsonLd?: object }) {
  const { pathname } = useLocation();
  useEffect(() => {
    const url = SITE_URL + pathname;
    document.title = title;
    upsert('meta', 'name', 'description', { content: description });
    upsert('link', 'rel', 'canonical', { href: url });
    upsert('meta', 'property', 'og:title', { content: title });
    upsert('meta', 'property', 'og:description', { content: description });
    upsert('meta', 'property', 'og:url', { content: url });
    upsert('meta', 'property', 'og:type', { content: jsonLd ? 'product' : 'website' });
    let s = document.getElementById('jsonld');
    if (jsonLd) {
      if (!s) { s = document.createElement('script'); s.id = 'jsonld'; s.setAttribute('type', 'application/ld+json'); document.head.appendChild(s); }
      s.textContent = JSON.stringify(jsonLd);
    } else s?.remove();
  }, [title, description, pathname, jsonLd]);
  return null;
}
