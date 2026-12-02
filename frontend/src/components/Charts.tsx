import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Member, Project, Task } from '../types';

import { getLocale, t } from '../i18n';
// ألوان الشارت: رمادي (To Do) / ذهبي (In Progress) / أخضر هادي (Done)
export const STATUS_COLORS = { Pending: '#8a8474', 'In Progress': '#d4af37', Completed: '#3fae7a' } as const;
const AXIS = { fill: 'var(--ink-muted)', fontSize: 12 };
const TOOLTIP = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10, color: 'var(--ink)' },
  labelStyle: { color: 'var(--ink)' },
  itemStyle: { color: 'var(--ink)' },
};

const pts = (t: Task) => t.storyPoints || 1;

// "Ahmed Saber" -> "Ahmed S." (عشان الأسماء المتشابهة تفضل مفرّقة في الشارت)
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}

export function StatusPie({ tasks }: { tasks: Task[] }) {
  const data = [
    { name: t('To Do'), key: 'Pending' as const, value: tasks.filter((t) => t.status === 'Pending').length },
    { name: t('In Progress'), key: 'In Progress' as const, value: tasks.filter((t) => t.status === 'In Progress').length },
    { name: t('Done'), key: 'Completed' as const, value: tasks.filter((t) => t.status === 'Completed').length },
  ];
  if (tasks.length === 0) return <p className="muted text-center my-5">{t("No tasks yet.")}</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} stroke="none">
          {data.map((d) => (
            <Cell key={d.key} fill={STATUS_COLORS[d.key]} />
          ))}
        </Pie>
        <Tooltip {...TOOLTIP} />
        <Legend wrapperStyle={{ color: 'var(--ink-muted)', fontSize: 13 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function ProjectsBar({ projects, tasks }: { projects: Project[]; tasks: Record<string, Task[]> }) {
  const data = projects.slice(0, 6).map((p) => {
    const list = tasks[p._id] ?? [];
    return {
      name: p.name.length > 14 ? p.name.slice(0, 13) + '…' : p.name,
      'To Do': list.filter((t) => t.status === 'Pending').length,
      'In Progress': list.filter((t) => t.status === 'In Progress').length,
      Done: list.filter((t) => t.status === 'Completed').length,
    };
  });
  if (data.length === 0) return <p className="muted text-center my-5">{t("No projects yet.")}</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: -20, right: 8 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP} cursor={{ fill: 'var(--gold-soft)' }} />
        <Legend wrapperStyle={{ color: 'var(--ink-muted)', fontSize: 13 }} />
        <Bar dataKey="To Do" name={t('To Do')} maxBarSize={64} stackId="a" fill={STATUS_COLORS.Pending} />
        <Bar dataKey="In Progress" name={t('In Progress')} maxBarSize={64} stackId="a" fill={STATUS_COLORS['In Progress']} />
        <Bar dataKey="Done" name={t('Done')} maxBarSize={64} stackId="a" fill={STATUS_COLORS.Completed} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WorkloadBar({ tasks, members }: { tasks: Task[]; members: Member[] }) {
  const data = useMemo(() => {
    const rows = members.map((m) => {
      const mine = tasks.filter((t) => t.assignedTo === m._id);
      return {
        name: shortName(m.name),
        Open: mine.filter((t) => t.status !== 'Completed').reduce((s, t) => s + pts(t), 0),
        Done: mine.filter((t) => t.status === 'Completed').reduce((s, t) => s + pts(t), 0),
      };
    });
    const un = tasks.filter((t) => !t.assignedTo);
    if (un.length) rows.push({ name: t('Unassigned'), Open: un.filter((t) => t.status !== 'Completed').reduce((s, t) => s + pts(t), 0), Done: un.filter((t) => t.status === 'Completed').reduce((s, t) => s + pts(t), 0) });
    return rows;
  }, [tasks, members]);
  if (tasks.length === 0) return <p className="muted text-center my-5">{t("No tasks yet.")}</p>;
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ left: -20, right: 8 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP} cursor={{ fill: 'var(--gold-soft)' }} />
        <Legend wrapperStyle={{ color: 'var(--ink-muted)', fontSize: 13 }} />
        <Bar dataKey="Open" name={t('Open points')} maxBarSize={64} stackId="a" fill={STATUS_COLORS['In Progress']} />
        <Bar dataKey="Done" name={t('Done points')} maxBarSize={64} stackId="a" fill={STATUS_COLORS.Completed} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const DAY = 86400000;

export function Burndown({ project, tasks }: { project: Project; tasks: Task[] }) {
  const data = useMemo(() => {
    if (!project.sprintStart || !project.sprintEnd) return null;
    const start = new Date(project.sprintStart);
    start.setHours(0, 0, 0, 0);
    const end = new Date(project.sprintEnd);
    end.setHours(0, 0, 0, 0);
    const days = Math.min(Math.round((end.getTime() - start.getTime()) / DAY) + 1, 90);
    if (days < 2) return null;
    const total = tasks.reduce((s, t) => s + pts(t), 0);
    const today = Date.now();
    return Array.from({ length: days }, (_, i) => {
      const dayStart = start.getTime() + i * DAY;
      const dayEnd = dayStart + DAY - 1;
      const doneBy = tasks
        .filter((t) => t.status === 'Completed' && t.completedAt && new Date(t.completedAt).getTime() <= dayEnd)
        .reduce((s, t) => s + pts(t), 0);
      return {
        day: new Date(dayStart).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }),
        Ideal: Math.round((total - (total * i) / (days - 1)) * 10) / 10,
        Actual: dayStart <= today ? total - doneBy : null,
      };
    });
  }, [project, tasks]);

  if (!data) {
    return <p className="muted text-center my-5">{t("Set the sprint start and end dates (Edit sprint) to see the burndown chart.")}</p>;
  }
  if (tasks.length === 0) return <p className="muted text-center my-5">{t("Add tasks to see the burndown chart.")}</p>;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ left: -20, right: 12 }}>
        <CartesianGrid stroke="var(--line)" vertical={false} />
        <XAxis dataKey="day" tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
        <Tooltip {...TOOLTIP} />
        <Legend wrapperStyle={{ color: 'var(--ink-muted)', fontSize: 13 }} />
        <Line type="linear" dataKey="Ideal" name={t('Ideal')} stroke="#8a8474" strokeDasharray="5 5" dot={false} strokeWidth={2} />
        <Line type="monotone" dataKey="Actual" name={t('Actual')} stroke="#d4af37" strokeWidth={3} dot={{ r: 3 }} connectNulls={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
