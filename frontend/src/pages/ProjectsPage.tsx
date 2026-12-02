import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from '../components/ConfirmModal';
import { BotIcon, ChartIcon, EditIcon, FolderIcon, ListIcon, PlusIcon, SparkleIcon, TrashIcon, UsersIcon } from '../components/Icons';
import Illustration from '../components/Illustrations';
import ProjectFormModal from '../components/ProjectFormModal';
import { useToast } from '../context/ToastContext';
import { usePolling } from '../hooks/usePolling';
import type { ProjectInput } from '../api/services';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { createProject, deleteProject, fetchProjects, updateProject } from '../store/projectsSlice';
import { fetchAllTasks } from '../store/tasksSlice';
import type { Project } from '../types';
import { daysLeft, formatDate, formatShort, progressOf } from '../utils/format';

import { t, tn } from '../i18n';
type Dialog = { kind: 'create'; defaults?: { name: string; goal: string } } | { kind: 'edit'; project: Project } | { kind: 'delete'; project: Project } | null;

// قوالب جاهزة: بتفتح نموذج مشروع جديد ومتعبّي، والـ AI يكمل منه
const TEMPLATES = [
  {
    icon: <UsersIcon width={20} height={20} />,
    name: 'Student Portal',
    goal: 'A web portal where students can view grades, class schedules and announcements, and teachers can post and update them.',
  },
  {
    icon: <ListIcon width={20} height={20} />,
    name: 'E-commerce Store',
    goal: 'An online store with a product catalog, shopping cart, secure checkout and an admin dashboard for managing orders.',
  },
  {
    icon: <ChartIcon width={20} height={20} />,
    name: 'Fitness Tracking App',
    goal: 'A mobile app that tracks workouts, meals and body progress, with weekly goals, streaks and reminders.',
  },
  {
    icon: <BotIcon width={20} height={20} />,
    name: 'AI Support Chatbot',
    goal: 'A chatbot that answers customer questions from a knowledge base and hands over to a human agent when it is unsure.',
  },
];

export default function ProjectsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { items, loaded, error } = useAppSelector((s) => s.projects);
  const byProject = useAppSelector((s) => s.tasks.byProject);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(() => {
    void dispatch(fetchProjects());
    void dispatch(fetchAllTasks());
  }, [dispatch]);

  useEffect(load, [load]);
  usePolling(load, 15000);

  const closeDialog = useCallback(() => setDialog(null), []);
  const projects = useMemo(() => [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [items]);
  const totalTasks = useMemo(() => projects.reduce((n, p) => n + (byProject[p._id]?.length ?? 0), 0), [projects, byProject]);
  const doneTasks = useMemo(
    () => projects.reduce((n, p) => n + (byProject[p._id] ?? []).filter((t) => t.status === 'Completed').length, 0),
    [projects, byProject],
  );
  const overall = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  async function handleCreate(data: ProjectInput) {
    const created = await dispatch(createProject(data)).unwrap();
    setDialog(null);
    toast.success(t("Project created"));
    navigate(`/app/projects/${created._id}`);
  }

  async function handleEdit(project: Project, data: ProjectInput) {
    await dispatch(updateProject({ id: project._id, data })).unwrap();
    setDialog(null);
    toast.success(t("Project updated"));
  }

  async function handleDelete(project: Project) {
    try {
      await dispatch(deleteProject(project._id)).unwrap();
      toast.success(t("Project deleted"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Could not delete the project"));
    }
    setDialog(null);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("Projects")}</h1>
          <p className="muted mb-0">{loaded ? tn('{n} project', '{n} projects', projects.length) : t("Loading…")}</p>
        </div>
        <button className="btn btn-gold" onClick={() => setDialog({ kind: 'create' })}>
          <PlusIcon /> {t("New Project")}</button>
      </div>

      {error && !loaded && (
        <div className="banner banner-error" role="alert">
          <span>{error}</span>
          <button className="btn btn-ghost btn-sm" onClick={load}>
            {t("Try again")}</button>
        </div>
      )}

      {loaded && projects.length > 0 && (
        <div className="mini-stats">
          <div className="mini-stat">
            <span className="mini-stat-icon"><FolderIcon width={20} height={20} /></span>
            <div><b>{projects.length}</b><span>{t("Projects")}</span></div>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-icon"><ListIcon width={20} height={20} /></span>
            <div><b>{totalTasks}</b><span>{t("Total tasks")}</span></div>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-icon"><ChartIcon width={20} height={20} /></span>
            <div><b><bdi dir="ltr">{overall}%</bdi></b><span>{t("Overall completion")}</span></div>
          </div>
        </div>
      )}

      {!loaded && !error && (
        <div className="row g-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="col-12 col-md-6 col-lg-4">
              <div className="card skeleton" style={{ height: 170 }} />
            </div>
          ))}
        </div>
      )}

      {loaded && projects.length === 0 && (
        <div className="empty-state">
          <Illustration kind="projects" />
          <h2>{t("No projects yet")}</h2>
          <p className="muted">{t("Create your first project and let the AI break its goal into user stories.")}</p>
          <button className="btn btn-gold" onClick={() => setDialog({ kind: 'create' })}>
            <PlusIcon /> {t("New Project")}</button>
        </div>
      )}

      {loaded && projects.length > 0 && (
        <div className="row g-3">
          {projects.map((p) => {
            const prog = progressOf(byProject[p._id] ?? []);
            const left = daysLeft(p);
            return (
              <div key={p._id} className="col-12 col-md-6 col-lg-4">
                <article
                  className="card project-card h-100"
                  tabIndex={0}
                  role="link"
                  aria-label={t('Open {name}', { name: p.name })}
                  onClick={() => navigate(`/app/projects/${p._id}`)}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      navigate(`/app/projects/${p._id}`);
                    }
                  }}
                >
                  <div className="project-card-top">
                    <h3>{p.name}</h3>
                    <div className="card-actions" onClick={(e) => e.stopPropagation()}>
                      <button className="icon-btn" onClick={() => setDialog({ kind: 'edit', project: p })} aria-label={t('Edit {name}', { name: p.name })}>
                        <EditIcon />
                      </button>
                      <button className="icon-btn icon-btn-danger" onClick={() => setDialog({ kind: 'delete', project: p })} aria-label={t('Delete {name}', { name: p.name })}>
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                  <p className="project-goal">{p.goal || t('No goal yet. Edit the project to add one.')}</p>
                  <div className="mt-auto">
                    <div className="d-flex justify-content-between small mb-1">
                      <span className="muted">
                        {t('{done}/{total} tasks done', { done: prog.done, total: prog.total })}
                      </span>
                      <span className="gold-text fw-semibold"><bdi dir="ltr">{prog.percent}%</bdi></span>
                    </div>
                    <div className="progress progress-thin">
                      <div className="progress-bar" style={{ width: `${prog.percent}%` }} />
                    </div>
                    <div className="d-flex justify-content-between muted small mt-2">
                      <span>{t('Created {date}', { date: formatDate(p.createdAt) })}</span>
                      {left !== null && (
                        <span className={left < 0 ? 'meta-overdue' : ''}>
                          {left < 0 ? t('Ended {date}', { date: formatShort(p.sprintEnd) }) : left === 0 ? t('Ends today') : t('{n}d left', { n: left })}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
          <div className="col-12 col-md-6 col-lg-4">
            <button className="new-tile" onClick={() => setDialog({ kind: 'create' })}>
              <PlusIcon />
              <strong>{t("New project")}</strong>
              <span className="small">{t("Describe a goal, let the AI plan it")}</span>
            </button>
          </div>
        </div>
      )}

      {loaded && (
        <>
          <div className="section-title">
            <h2>{t("Start from a template")}</h2>
            <span className="muted small">{t("Pick one, edit it, then generate the sprint with AI")}</span>
          </div>
          <div className="row g-3">
            {TEMPLATES.map((tpl) => (
              <div key={tpl.name} className="col-12 col-sm-6 col-xl-3">
                <button className="card template-card" onClick={() => setDialog({ kind: 'create', defaults: { name: t(tpl.name), goal: t(tpl.goal) } })}>
                  <span className="feature-icon">{tpl.icon}</span>
                  <h3>{t(tpl.name)}</h3>
                  <p>{t(tpl.goal)}</p>
                  <span className="template-use">
                    <SparkleIcon width={13} height={13} /> {t("Use this template")}</span>
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {dialog?.kind === 'create' && <ProjectFormModal defaults={dialog.defaults} onSubmit={handleCreate} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && (
        <ProjectFormModal project={dialog.project} onSubmit={(data) => handleEdit(dialog.project, data)} onClose={closeDialog} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmModal
          title={t("Delete project?")}
          message={t('“{name}” and all of its tasks will be permanently deleted.', { name: dialog.project.name })}
          confirmLabel={t("Delete project")}
          onConfirm={() => handleDelete(dialog.project)}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
