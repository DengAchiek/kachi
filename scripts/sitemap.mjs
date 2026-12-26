import fs from 'node:fs';
const site = process.env.VITE_SITE_URL || 'https://www.example.com';
const src = fs.readFileSync('src/data/products.ts', 'utf8');
const seedSource = src.split('const seed:')[1]?.split('export const products:')[0] ?? '';
const groupedSource = src.split('const groupedCategories')[1]?.split('// Prices')[0] ?? '';
const products = [...seedSource.matchAll(/^\s*\['([a-z0-9-]+)'/gm)].map((m) => `/product/${m[1]}`);
const categorySlugs = [
  ...[...src.matchAll(/slug:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]),
  ...[...groupedSource.matchAll(/^\s*\['([a-z0-9-]+)'/gm)].map((m) => m[1]),
];
const cats = [...new Set(categorySlugs)].map((slug) => `/collections/${slug}`);
const urls = ['/', '/shop', ...cats, ...products];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/sitemap.xml', xml);
console.log(`sitemap.xml written with ${urls.length} URLs`);
