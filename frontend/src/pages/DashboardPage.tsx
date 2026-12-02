import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { activityApi } from '../api/services';
import { ProjectsBar, StatusPie } from '../components/Charts';
import { PlusIcon } from '../components/Icons';
import Illustration from '../components/Illustrations';
import { useAuth } from '../context/AuthContext';
import { usePolling } from '../hooks/usePolling';
import { useRealtime } from '../hooks/useRealtime';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchProjects } from '../store/projectsSlice';
import { fetchAllTasks } from '../store/tasksSlice';
import { fetchMembers } from '../store/membersSlice';
import type { ActivityItem } from '../types';
import { daysLeft, isOverdue, progressOf, relativeTime, activityText } from '../utils/format';

import { t } from '../i18n';
export default function DashboardPage() {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const { items: projects, loaded } = useAppSelector((s) => s.projects);
  const byProject = useAppSelector((s) => s.tasks.byProject);
  const [activity, setActivity] = useState<ActivityItem[]>([]);

  const load = useCallback(() => {
    void dispatch(fetchProjects());
    void dispatch(fetchAllTasks());
    void dispatch(fetchMembers());
    activityApi.list(undefined, 8).then(setActivity).catch(() => undefined);
  }, [dispatch]);

  useEffect(load, [load]);
  const live = useRealtime(load, ['tasks', 'projects', 'members', 'activity']);
  usePolling(load, live ? 60000 : 15000);

  const allTasks = useMemo(() => Object.values(byProject).flat(), [byProject]);
  const prog = progressOf(allTasks);
  const inProgress = allTasks.filter((t) => t.status === 'In Progress').length;
  const overdue = allTasks.filter(isOverdue).length;
  const points = allTasks.reduce((s, t) => s + t.storyPoints, 0);
  const donePoints = allTasks.filter((t) => t.status === 'Completed').reduce((s, t) => s + t.storyPoints, 0);
  const firstName = user?.name.split(' ')[0] ?? '';
  const projectName = (id: string) => projects.find((p) => p._id === id)?.name ?? '';

  const stats = [
    { label: t('Projects'), value: projects.length, hint: t('active workspaces') },
    { label: t('Tasks'), value: allTasks.length, hint: t('{n} story points', { n: points }) },
    { label: t('Completed'), value: `${prog.percent}%`, hint: t('{done} done · {pts} pts', { done: prog.done, pts: donePoints }) },
    { label: t('In progress'), value: inProgress, hint: t('being worked on now') },
    { label: t('Overdue'), value: overdue, hint: overdue ? t('need attention') : t('all on track'), warn: overdue > 0 },
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>
            {t("Welcome back,")}{" "}<em className="gold-text">{firstName}</em>
          </h1>
          <p className="muted mb-0">{t("Here is how your sprints are doing.")}</p>
        </div>
        <Link to="/app/projects" className="btn btn-gold">
          <PlusIcon /> {t("New Project")}</Link>
      </div>

      <div className="row g-3 mb-4">
        {stats.map((s) => (
          <div key={s.label} className="col-6 col-md-4 col-xl">
            <div className={`card stat-card${s.warn ? " stat-warn" : ''}`}>
              <span className="stat-label">{s.label}</span>
              <span className="stat-value"><bdi dir="ltr">{s.value}</bdi></span>
              <span className="stat-hint">{s.hint}</span>
            </div>
          </div>
        ))}
      </div>

      {loaded && projects.length === 0 ? (
        <div className="empty-state">
          <Illustration kind="board" />
          <h2>{t("Your dashboard is waiting")}</h2>
          <p className="muted">{t("Create a project, describe the goal, and the AI will plan the sprint for you.")}</p>
          <Link to="/app/projects" className="btn btn-gold">
            <PlusIcon /> {t("Create your first project")}</Link>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-5">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Tasks by status")}</h2>
              <StatusPie tasks={allTasks} />
            </div>
          </div>
          <div className="col-12 col-lg-7">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Progress per project")}</h2>
              <ProjectsBar projects={projects} tasks={byProject} />
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Your projects")}</h2>
              <ul className="plain-list">
                {projects.slice(0, 5).map((p) => {
                  const pr = progressOf(byProject[p._id] ?? []);
                  const left = daysLeft(p);
                  return (
                    <li key={p._id}>
                      <Link to={`/app/projects/${p._id}`} className="plain-link">
                        <div className="d-flex justify-content-between">
                          <strong>{p.name}</strong>
                          <span className="muted small">
                            {pr.done}/{pr.total} · {left === null ? t("no sprint dates") : left < 0 ? t('ended') : t('{n}d left', { n: left })}
                          </span>
                        </div>
                        <div className="progress progress-thin mt-2">
                          <div className="progress-bar" style={{ width: `${pr.percent}%` }} />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Recent activity")}</h2>
              {activity.length === 0 ? (
                <p className="muted">{t("Nothing yet. Activity shows up here as your team works.")}</p>
              ) : (
                <ul className="feed">
                  {activity.map((a) => (
                    <li key={a._id}>
                      <span className="feed-dot" />
                      <div>
                        <p className="mb-0">
                          <strong>{a.actorName}</strong> {activityText(a)}
                        </p>
                        <span className="muted small">
                          {projectName(a.projectId) && `${projectName(a.projectId)} · `}
                          {relativeTime(a.createdAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
