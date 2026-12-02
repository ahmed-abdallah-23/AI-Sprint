import { getLocale, isRtl, t, tn } from '../i18n';
import type { ActivityItem, Member, Project, Task } from '../types';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(getLocale(), { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatShort(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' });
}

/** "2026-12-03T00:00:00Z" -> "2026-12-03" (للـ <input type="date">) */
export function toInputDate(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 10) : '';
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('just now');
  if (min < 60) return t('{n}m ago', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return t('{n}h ago', { n: h });
  const d = Math.floor(h / 24);
  return d < 7 ? t('{n}d ago', { n: d }) : formatShort(iso);
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isOverdue(task: Task): boolean {
  return task.status !== 'Completed' && !!task.dueDate && new Date(task.dueDate).getTime() < Date.now() - 24 * 3600 * 1000;
}

/** عدد الأيام المتبقية للـ sprint (سالب = خلص) */
export function daysLeft(project: Project): number | null {
  if (!project.sprintEnd) return null;
  const end = new Date(project.sprintEnd);
  end.setHours(23, 59, 59, 999);
  return Math.ceil((end.getTime() - Date.now()) / 86400000);
}

export function progressOf(tasks: Task[]): { done: number; total: number; percent: number } {
  const done = tasks.filter((t) => t.status === 'Completed').length;
  return { done, total: tasks.length, percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

const STATUS_LABEL: Record<Task['status'], string> = { Pending: 'To Do', 'In Progress': 'In Progress', Completed: 'Done' };

/** تصدير المهام كملف CSV (بيفتح في Excel) */
export function exportTasksCsv(project: Project, tasks: Task[], members: Member[]): void {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Title', 'Status', 'Priority', 'Story points', 'Assignee', 'Due date', 'Labels', 'User story', 'Acceptance criteria'].map((h) => t(h));
  const rows = tasks.map((task) => [
    task.title,
    t(STATUS_LABEL[task.status]),
    t(task.priority),
    task.storyPoints,
    members.find((m) => m._id === task.assignedTo)?.name ?? '',
    toInputDate(task.dueDate),
    task.labels.join('; '),
    task.userStory,
    task.acceptanceCriteria.join(' | '),
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^\w\u0600-\u06FF-]+/g, '_') || 'sprint'}-tasks.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** نص سجل النشاط بلغة الواجهة (الأحداث القديمة من غير code بتعرض النص الإنجليزي المخزّن) */
export function activityText(a: ActivityItem): string {
  const d = a.data ?? {};
  const title = String(d.title ?? '');
  const n = Number(d.n ?? 0);
  switch (a.code) {
    case 'project.created':
      return t('Created project “{name}”', { name: String(d.name ?? '') });
    case 'task.added':
      return t('Added task “{title}”', { title });
    case 'task.moved':
      return t('Moved “{title}” to {status}', { title, status: t(STATUS_LABEL[d.status as Task['status']] ?? String(d.status ?? '')) });
    case 'task.assigned':
      return t('Assigned “{title}” to {member}', { title, member: String(d.member ?? '') });
    case 'task.unassigned':
      return t('Unassigned “{title}”', { title });
    case 'task.deleted':
      return t('Deleted task “{title}”', { title });
    case 'task.commented':
      return t('Commented on “{title}”', { title });
    case 'ai.generated':
      return tn('AI generated {n} task', 'AI generated {n} tasks', n);
    case 'ai.template':
      return tn('Added {n} template task (AI unavailable)', 'Added {n} template tasks (AI unavailable)', n);
    case 'ai.subtasks':
      return tn('AI added {n} subtask to “{title}”', 'AI added {n} subtasks to “{title}”', n, { title });
    case 'ai.rewrote':
      return t('AI rewrote the details of “{title}”', { title });
    case 'ai.autoassigned':
      return tn('Auto-assigned {n} task by role', 'Auto-assigned {n} tasks by role', n);
    default:
      return a.message;
  }
}

/** "27 Nov → 9 Dec" (والسهم بيتعكس في العربي: "27 نوفمبر ← 9 ديسمبر") */
export function formatRange(start: string | null | undefined, end: string | null | undefined): string {
  return `${formatShort(start)} ${isRtl() ? '←' : '→'} ${formatShort(end)}`;
}
