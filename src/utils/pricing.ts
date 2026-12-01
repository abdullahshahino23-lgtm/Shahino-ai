import type { Product } from '../types';
export function effectivePrice(p: Product): number {
  return p.discountPrice != null && p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price;
}
export function lineTotal(p: Product, sizeId: string | undefined, addonIds: string[], quantity: number): number {
  const size = p.sizes.find(s => s.id === sizeId);
  const addonsTotal = p.addons.filter(a => addonIds.includes(a.id)).reduce((sum, a) => sum + a.price, 0);
  const unit = effectivePrice(p) + (size ? size.priceDelta : 0) + addonsTotal;
  return Math.round(unit * Math.max(1, quantity) * 100) / 100;
}
export function validateAddons(p: Product, addonIds: string[]): string | null {
  for (const a of p.addons) {
    const count = addonIds.filter(id => id === a.id).length;
    if (a.required && count < Math.max(1, a.min)) return `اختيار مطلوب: ${a.nameAr}`;
    if (count > a.max) return `تجاوز الحد الأقصى: ${a.nameAr}`;
  }
  return null;
}
export function slugify(input: string): string {
  return input.toLowerCase().trim().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '');
}
