import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// Load the same TypeScript modules used by the storefront without a browser.
async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const { categories, products } = await loadTypeScript('../src/data/products.ts');
const { isProductInCollection } = await loadTypeScript('../src/lib/collections.ts');

test('each category includes its own products and excludes unrelated categories', () => {
  for (const selected of categories) {
    for (const assigned of categories) {
      const expected = selected.slug === assigned.slug || selected.slug === assigned.parentSlug;
      assert.equal(isProductInCollection({ category: assigned.slug }, selected.slug, categories), expected, `${assigned.slug} in ${selected.slug}`);
    }
  }
});

test('catalog products appear in their category and parent collection', () => {
  for (const product of products) {
    const category = categories.find((item) => item.slug === product.category);
    assert.ok(category, `Missing category for ${product.slug}`);
    assert.equal(isProductInCollection(product, category.slug, categories), true);
    if (category.parentSlug) assert.equal(isProductInCollection(product, category.parentSlug, categories), true);
    assert.equal(isProductInCollection(product, undefined, categories), true);
  }
});

test('an empty or unknown category does not include unrelated products', () => {
  assert.equal(isProductInCollection({ category: 'haircare' }, 'cookware', categories), false);
  assert.equal(isProductInCollection({ category: 'haircare' }, 'missing-category', categories), false);
});
