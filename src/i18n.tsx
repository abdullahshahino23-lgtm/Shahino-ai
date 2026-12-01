import React, { createContext, useContext, useEffect, useState } from 'react';
type Lang = 'ar' | 'en';
const dict: Record<string, { ar: string; en: string }> = {
  home: { ar: 'الرئيسية', en: 'Home' }, menu: { ar: 'المنيو', en: 'Menu' }, cart: { ar: 'السلة', en: 'Cart' },
  login: { ar: 'تسجيل الدخول', en: 'Login' }, logout: { ar: 'تسجيل الخروج', en: 'Logout' },
  addToCart: { ar: 'إضافة للسلة', en: 'Add to cart' }, checkout: { ar: 'إتمام الطلب', en: 'Checkout' },
  delivery: { ar: 'توصيل', en: 'Delivery' }, pickup: { ar: 'استلام', en: 'Pickup' }, total: { ar: 'الإجمالي', en: 'Total' }
};
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: string) => string }>({ lang: 'ar', setLang: () => {}, t: k => k });
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>('ar');
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  const t = (k: string) => dict[k] ? dict[k][lang] : k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
