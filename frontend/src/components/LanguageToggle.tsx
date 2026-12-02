import { useLang } from '../context/LanguageContext';
import { GlobeIcon } from './Icons';

// زرار تبديل اللغة: بيعرض اسم اللغة التانية بلغتها هي
export default function LanguageToggle() {
  const { lang, toggle } = useLang();
  const isAr = lang === 'ar';
  const label = isAr ? 'Switch to English' : 'التبديل إلى العربية';
  return (
    <button type="button" className="btn btn-ghost btn-sm lang-toggle" onClick={toggle} aria-label={label} title={label}>
      <GlobeIcon width={16} height={16} />
      <span lang={isAr ? 'en' : 'ar'}>{isAr ? 'English' : 'العربية'}</span>
    </button>
  );
}
