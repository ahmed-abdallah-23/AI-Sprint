// نظام ترجمة خفيف: النص الإنجليزي نفسه هو المفتاح.
//   t('Save changes')                      -> "حفظ التغييرات" في العربي
//   t('Hello {name}', { name })            -> متغيرات
//   tn('{n} task', '{n} tasks', count)     -> جمع (العربي له 6 صيغ)
// أي نص ملوش ترجمة بيظهر بالإنجليزي (وبيتسجل تحذير في وضع التطوير).
import { ar, arPlural } from './ar';

export type Lang = 'en' | 'ar';
const KEY = 'ai-sprint:lang';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    /* storage blocked */
  }
  return 'en';
}

let current: Lang = detect();
const warned = new Set<string>();

export const getLang = (): Lang => current;
export const isRtl = (lang: Lang = current): boolean => lang === 'ar';
/** أرقام لاتينية (2026) حتى في العربي، عشان تتماشى مع باقي الأرقام في الواجهة */
export const getLocale = (lang: Lang = current): string => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US');

export function setLang(lang: Lang): void {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* ignore */
  }
}

type Vars = Record<string, string | number>;

function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

function missing(text: string): void {
  if (import.meta.env.DEV && !warned.has(text)) {
    warned.add(text);
    console.warn('[i18n-missing]', text);
  }
}

export function t(text: string, vars?: Vars): string {
  let out = text;
  if (current === 'ar') {
    const hit = ar[text];
    if (hit !== undefined) out = hit;
    else missing(text);
  }
  return fill(out, vars);
}

/** جمع: `other` هو المفتاح في قاموس العربي. {n} بيتبدّل بالعدد. */
export function tn(one: string, other: string, n: number, vars?: Vars): string {
  const all: Vars = { n, ...vars };
  if (current === 'ar') {
    const forms = arPlural[other];
    if (forms) {
      const cat = new Intl.PluralRules('ar').select(n) as keyof typeof forms;
      return fill(forms[cat] ?? forms.other ?? other, all);
    }
    missing(other);
  }
  return fill(n === 1 ? one : other, all);
}
