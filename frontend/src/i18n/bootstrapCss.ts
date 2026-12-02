import ltrUrl from 'bootstrap/dist/css/bootstrap.min.css?url';
import rtlUrl from 'bootstrap/dist/css/bootstrap.rtl.min.css?url';
import type { Lang } from './index';

// Bootstrap عنده نسختين من الـ CSS: LTR و RTL (بيقلب الهوامش والمحاذاة تلقائياً).
// بنبدّل بينهم حسب اللغة، وبنستنى النسخة الجديدة تتحمل قبل ما نشيل القديمة عشان ما يحصلش وميض.
export function applyBootstrap(lang: Lang): Promise<void> {
  const href = lang === 'ar' ? rtlUrl : ltrUrl;
  const old = document.getElementById('bs-css') as HTMLLinkElement | null;
  if (old && old.getAttribute('href') === href) return Promise.resolve();

  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    const done = () => {
      old?.remove();
      link.id = 'bs-css';
      resolve();
    };
    link.onload = done;
    link.onerror = done;
    // prepend: لازم يبقى قبل theme.css عشان تعديلاتنا تكسب
    document.head.prepend(link);
  });
}
