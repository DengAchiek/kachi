import type { Category, Product } from '../data/products';

/** A collection includes its own products and those of its immediate subcategories. */
export function isProductInCollection(product: Pick<Product, 'category'>, collectionSlug: string | undefined, categories: Category[]): boolean {
  if (!collectionSlug) return true;
  if (product.category === collectionSlug) return true;
  return categories.some((category) => category.slug === product.category && category.parentSlug === collectionSlug);
}
