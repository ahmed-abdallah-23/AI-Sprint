// Helpers that turn raw AI output into clean Task documents,
// plus the role matching used by "auto-assign".

const FIB = [1, 2, 3, 5, 8, 13];
const PRIORITIES = ['Low', 'Medium', 'High'];

const str = (v, max = 400) => String(v ?? '').trim().slice(0, max);
const list = (v, max, len = 200) =>
  (Array.isArray(v) ? v : []).map((x) => str(x, len)).filter(Boolean).slice(0, max);

function nearestFib(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x <= 0) return 3;
  return FIB.reduce((best, f) => (Math.abs(f - x) < Math.abs(best - x) ? f : best), FIB[0]);
}

// Accepts the AI's object (or a plain string title) and returns safe task fields.
function normalizeTask(raw) {
  if (typeof raw === 'string') raw = { title: raw };
  const priority = PRIORITIES.find((p) => p.toLowerCase() === str(raw.priority).toLowerCase()) || 'Medium';
  return {
    title: str(raw.title, 140),
    description: str(raw.description, 600),
    userStory: str(raw.userStory, 400),
    acceptanceCriteria: list(raw.acceptanceCriteria, 6),
    priority,
    storyPoints: nearestFib(raw.storyPoints),
    labels: list(raw.labels, 4, 24),
    suggestedRole: str(raw.suggestedRole, 40),
  };
}

// كلمات إنجليزي (بحدود كلمة) + كلمات عربي (بحث نصي، لأن \\b مبتشتغلش مع العربي)
const ROLE_KEYWORDS = [
  ['frontend', ['front', 'ui', 'ux', 'react', 'web', 'design'], ['واجهة', 'واجهات', 'فرونت', 'تصميم']],
  ['backend', ['back', 'api', 'server', 'node', 'database', 'db'], ['باك', 'خلفية', 'خلفي', 'سيرفر', 'خادم', 'قواعد بيانات']],
  ['ai', ['ai', 'ml', 'data', 'machine', 'prompt'], ['ذكاء', 'بيانات', 'تعلم آلي']],
  ['qa', ['qa', 'test', 'quality'], ['اختبار', 'جودة', 'كواليتي']],
  ['devops', ['devops', 'docker', 'deploy', 'infra', 'cloud'], ['ديف اوبس', 'ديف أوبس', 'نشر', 'سحابة', 'بنية تحتية']],
];

function roleFamily(text) {
  const t = String(text || '').toLowerCase();
  // \b = بداية الكلمة، عشان "ai" ما تطابقش "trainer" و"ui" ما تطابقش "build"
  for (const [family, words, arWords] of ROLE_KEYWORDS) {
    if (words.some((w) => new RegExp('\\b' + w).test(t)) || arWords.some((w) => t.includes(w))) return family;
  }
  return '';
}

// Picks the least-busy member whose role matches the task; falls back to the least-busy member overall.
// `load` is a Map(memberId -> number of open tasks) that this function updates.
function pickMember(task, members, load) {
  if (!members.length) return null;
  const family = roleFamily(`${task.suggestedRole} ${(task.labels || []).join(' ')}`);
  const matches = family ? members.filter((m) => roleFamily(m.role) === family) : [];
  const pool = matches.length ? matches : members;
  const best = pool.reduce((a, b) => ((load.get(String(b._id)) || 0) < (load.get(String(a._id)) || 0) ? b : a));
  load.set(String(best._id), (load.get(String(best._id)) || 0) + 1);
  return best._id;
}

const MIN_TASKS = 3;
const MAX_TASKS = 20;
const DEFAULT_TASKS = 10;

// يحوّل قيمة المستخدم لعدد صالح بين MIN و MAX (أي قيمة غلط -> الافتراضي)
function clampCount(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_TASKS;
  return Math.min(MAX_TASKS, Math.max(MIN_TASKS, n));
}

const FALLBACK = [
  ['Set up the repository and tooling', 'DevOps engineer', 'Medium', 2, ['setup', 'devops']],
  ['Analyze requirements and define scope', 'Product Owner', 'High', 3, ['planning']],
  ['Design system architecture and database schema', 'Backend developer', 'High', 5, ['architecture', 'backend']],
  ['Implement authentication and roles', 'Backend developer', 'High', 5, ['backend', 'security']],
  ['Build the core REST API', 'Backend developer', 'High', 8, ['backend', 'api']],
  ['Build the main user interface', 'Frontend developer', 'High', 8, ['frontend', 'ui']],
  ['Connect the frontend to the API', 'Frontend developer', 'Medium', 5, ['integration']],
  ['Add validation and error handling', 'Backend developer', 'Medium', 3, ['backend', 'quality']],
  ['Polish the UI and accessibility', 'Frontend developer', 'Low', 3, ['frontend', 'ui']],
  ['Write tests and fix bugs', 'QA engineer', 'Medium', 5, ['testing']],
  ['Containerize and deploy the application', 'DevOps engineer', 'Low', 3, ['devops', 'docker']],
  ['Write user documentation', 'Product Owner', 'Low', 2, ['docs']],
];

// Template tasks used when the AI is unavailable. Picks `count` of them spread across the
// whole build (not just the first ones), so even 5 tasks still cover setup -> UI -> deploy.
function fallbackTasks(projectName, count = DEFAULT_TASKS, lang = 'en') {
  const g = str(projectName, 80) || 'the project';
  const n = Math.min(clampCount(count), FALLBACK.length);
  const picks = n === 1 ? [0] : Array.from({ length: n }, (_, i) => Math.round((i * (FALLBACK.length - 1)) / (n - 1)));
  return [...new Set(picks)].map((i) => {
    const [enTitle, role, priority, storyPoints, labels] = FALLBACK[i];
    if (lang === 'ar') {
      const title = FALLBACK_AR[i];
      return {
        title,
        description: `جزء من تنفيذ «${g}».`,
        userStory: `بصفتي عضوًا في الفريق، أريد ${title} حتى يتقدم مشروع «${g}».`,
        acceptanceCriteria: ['يراجع زميل في الفريق العمل المنجز', 'يلتزم العمل بالنطاق المتفق عليه', 'يتم عرض العمل وهو يعمل'],
        priority,
        storyPoints,
        labels,
        suggestedRole: role,
      };
    }
    const title = enTitle;
    return {
      title,
      description: `Part of delivering “${g}”.`,
      userStory: `As a team member, I want to ${title.toLowerCase()} so that “${g}” moves forward.`,
      acceptanceCriteria: ['The work is reviewed by a teammate', 'It meets the agreed scope', 'It is demonstrated working'],
      priority,
      storyPoints,
      labels,
      suggestedRole: role,
    };
  });
}

// ---------- اللغة ----------
const normLang = (v) => (String(v || '').toLowerCase().startsWith('ar') ? 'ar' : 'en');

// بتتضاف لأي prompt: لو المستخدم بيستخدم الواجهة العربي، الـ AI يكتب النصوص بالعربي
function langRule(lang) {
  if (lang !== 'ar') return '';
  return `
LANGUAGE: Write every human-readable text value (title, description, userStory, acceptanceCriteria, labels, subtasks, summaries, replies) in clear Modern Standard Arabic.
Keep these EXACTLY in English: JSON keys, the "priority" values (High / Medium / Low) and the "suggestedRole" values (e.g. "Frontend developer"). Technical terms (API, React, Docker, MongoDB, REST) may stay in English.
For userStory use this pattern: "بصفتي <الدور>، أريد <القدرة> حتى <الفائدة>."`;
}

const FALLBACK_AR = [
  'إعداد المستودع وأدوات العمل',
  'تحليل المتطلبات وتحديد النطاق',
  'تصميم هيكلة النظام ومخطط قاعدة البيانات',
  'تنفيذ تسجيل الدخول والصلاحيات',
  'بناء واجهة REST الأساسية',
  'بناء واجهة المستخدم الرئيسية',
  'ربط الواجهة الأمامية بالـ API',
  'إضافة التحقق من المدخلات ومعالجة الأخطاء',
  'تحسين الواجهة وسهولة الاستخدام',
  'كتابة الاختبارات وإصلاح الأخطاء',
  'تجهيز التطبيق بـ Docker ونشره',
  'كتابة دليل المستخدم',
];

module.exports = {
  normLang,
  langRule, normalizeTask, pickMember, fallbackTasks, roleFamily, clampCount, MIN_TASKS, MAX_TASKS, DEFAULT_TASKS, str, list, nearestFib };
