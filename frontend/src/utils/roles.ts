// الأدوار الأساسية في أي سبرنت، ونفس منطق المطابقة اللي في الباك اند (auto-assign).
// الكلمات المفتاحية بالإنجليزي والعربي، عشان العضو يقدر يكتب دوره بأي لغة.
export const ROLE_FAMILIES = [
  { key: 'frontend', label: 'Frontend developer', words: ['front', 'ui', 'ux', 'react', 'web', 'design'], ar: ['واجهة', 'واجهات', 'فرونت', 'تصميم'] },
  { key: 'backend', label: 'Backend developer', words: ['back', 'api', 'server', 'node', 'database', 'db'], ar: ['باك', 'خلفية', 'خلفي', 'سيرفر', 'خادم', 'قواعد بيانات'] },
  { key: 'ai', label: 'AI engineer', words: ['ai', 'ml', 'data', 'machine', 'prompt'], ar: ['ذكاء', 'بيانات', 'تعلم آلي'] },
  { key: 'qa', label: 'QA engineer', words: ['qa', 'test', 'quality'], ar: ['اختبار', 'جودة', 'كواليتي'] },
  { key: 'devops', label: 'DevOps engineer', words: ['devops', 'docker', 'deploy', 'infra', 'cloud'], ar: ['ديف اوبس', 'ديف أوبس', 'نشر', 'سحابة', 'بنية تحتية'] },
] as const;

export function roleFamily(text: string): string {
  const lower = text.toLowerCase();
  for (const f of ROLE_FAMILIES) {
    if (f.words.some((w) => new RegExp('\\b' + w).test(lower)) || f.ar.some((w) => lower.includes(w))) return f.key;
  }
  return '';
}
