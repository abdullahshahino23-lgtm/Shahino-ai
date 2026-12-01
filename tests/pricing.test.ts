import { describe, expect, it } from 'vitest';
import { effectivePrice, lineTotal, validateAddons } from '../src/utils/pricing';
import type { Product } from '../src/types';
const p: Product = { id: 'p1', categoryId: 'c1', nameAr: 'برجر', nameEn: 'Burger', price: 100, discountPrice: 80, available: true, sortOrder: 1, sizes: [{ id: 'big', nameAr: 'كبير', nameEn: 'Large', priceDelta: 20 }], addons: [{ id: 'cheese', nameAr: 'جبن', nameEn: 'Cheese', price: 10, required: true, min: 1, max: 1 }] };
describe('pricing', () => {
  it('uses discount price', () => expect(effectivePrice(p)).toBe(80));
  it('computes line total with size and addon', () => expect(lineTotal(p, 'big', ['cheese'], 2)).toBe(220));
  it('requires mandatory addon', () => expect(validateAddons(p, [])).toContain('اختيار مطلوب'));
});
