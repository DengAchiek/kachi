export const CURRENCY: string = import.meta.env.VITE_CURRENCY || 'USD';
export const SITE_URL: string = import.meta.env.VITE_SITE_URL || 'https://www.example.com';
export const fmt = (n: number, currency = CURRENCY) => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);
