import { ThemeProvider as BsThemeProvider } from 'react-bootstrap';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyBootstrap } from '../i18n/bootstrapCss';
import { getLang, isRtl, setLang as storeLang, t, type Lang } from '../i18n';

interface LangValue {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  setLang: (lang: Lang) => void;
  toggle: () => void;
}

const LanguageContext = createContext<LangValue | null>(null);

export function applyDocumentLang(lang: Lang): void {
  const root = document.documentElement;
  root.setAttribute('lang', lang);
  root.setAttribute('dir', isRtl(lang) ? 'rtl' : 'ltr');
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getLang);

  const setLang = useCallback((next: Lang) => {
    if (next === getLang()) return;
    // نحمّل CSS الاتجاه الجديد الأول، وبعدين نبدّل اللغة (من غير وميض)
    void applyBootstrap(next).then(() => {
      storeLang(next);
      applyDocumentLang(next);
      document.title = t('AI Sprint');
      setLangState(next);
    });
  }, []);

  useEffect(() => {
    applyDocumentLang(lang);
    document.title = t('AI Sprint');
  }, [lang]);

  const toggle = useCallback(() => setLang(getLang() === 'ar' ? 'en' : 'ar'), [setLang]);
  const value = useMemo<LangValue>(() => ({ lang, dir: isRtl(lang) ? 'rtl' : 'ltr', setLang, toggle }), [lang, setLang, toggle]);

  // key={lang}: بعد تغيير اللغة بنعيد رسم الواجهة كلها عشان كل النصوص تتحدث
  return (
    <LanguageContext.Provider value={value}>
      {/* react-bootstrap محتاج يعرف الاتجاه عشان القوائم المنسدلة والـ Modals تتموضع صح */}
      <BsThemeProvider dir={value.dir}>
        <Fragment key={lang}>{children}</Fragment>
      </BsThemeProvider>
    </LanguageContext.Provider>
  );
}

export function useLang(): LangValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used inside <LanguageProvider>');
  return ctx;
}
