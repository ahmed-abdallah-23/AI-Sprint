import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { Dropdown } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { activityApi, aiApi, type ProjectInput } from '../api/services';
import { Burndown, StatusPie, WorkloadBar } from '../components/Charts';
import ConfirmModal from '../components/ConfirmModal';
import GenerateModal from '../components/GenerateModal';
import {
  ActivityIcon,
  ArrowLeftIcon,
  BoardIcon,
  CalendarIcon,
  ChartIcon,
  DownloadIcon,
  PlusIcon,
  PrintIcon,
  SearchIcon,
  SparkleIcon,
} from '../components/Icons';
import Illustration from '../components/Illustrations';
import ProjectFormModal from '../components/ProjectFormModal';
import StandupModal from '../components/StandupModal';
import TaskCard from '../components/TaskCard';
import TaskDetailModal from '../components/TaskDetailModal';
import TaskFormModal, { type TaskFormData } from '../components/TaskFormModal';
import { useToast } from '../context/ToastContext';
import { usePolling } from '../hooks/usePolling';
import { useRealtime } from '../hooks/useRealtime';
import { selectProjectTasks, useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchMembers } from '../store/membersSlice';
import { fetchProjects, updateProject } from '../store/projectsSlice';
import { createTask, deleteTask, fetchProjectTasks, projectTasksReplaced, tasksAdded, updateTask } from '../store/tasksSlice';
import { PRIORITIES, STATUSES, type ActivityItem, type GenerateResult, type Priority, type Task, type TaskStatus } from '../types';
import { daysLeft, exportTasksCsv, progressOf, relativeTime, activityText, formatRange } from '../utils/format';

import { t, tn } from '../i18n';
type Dialog =
  | { kind: 'add'; status: TaskStatus }
  | { kind: 'edit'; task: Task }
  | { kind: 'delete'; task: Task }
  | { kind: 'detail'; taskId: string }
  | { kind: 'generate' }
  | { kind: 'standup' }
  | { kind: 'sprint' }
  | null;

type Tab = 'board' | 'insights' | 'activity';

export default function BoardPage() {
  const { projectId = '' } = useParams();
  const toast = useToast();
  const dispatch = useAppDispatch();

  const { items: projects, loaded: projectsLoaded } = useAppSelector((s) => s.projects);
  const tasks = useAppSelector(selectProjectTasks(projectId));
  const tasksLoaded = useAppSelector((s) => s.tasks.byProject[projectId] !== undefined);
  const members = useAppSelector((s) => s.members.items);
  const project = projects.find((p) => p._id === projectId) ?? null;

  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dragOver, setDragOver] = useState<TaskStatus | null>(null);
  const [tab, setTab] = useState<Tab>('board');
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<'' | Priority>('');
  const [assignee, setAssignee] = useState('');

  const load = useCallback(async () => {
    try {
      await Promise.all([
        dispatch(fetchProjects()).unwrap(),
        dispatch(fetchProjectTasks(projectId)).unwrap(),
        dispatch(fetchMembers()).unwrap(),
      ]);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not load the board"));
    }
  }, [dispatch, projectId]);

  const loadActivity = useCallback(() => {
    activityApi.list(projectId, 40).then(setActivity).catch(() => undefined);
  }, [projectId]);

  useEffect(() => {
    void load();
    loadActivity();
  }, [load, loadActivity]);

  // تحديث لحظي لمهام التيم: السيرفر بيبعت حدث WebSocket أول ما حد يعدّل حاجة،
  // والـ polling فضل احتياطي (8 ثواني لو الاتصال واقع، 45 ثانية لو شغال)
  const live = useRealtime(
    (scopes) => {
      if (scopes.has('tasks')) void dispatch(fetchProjectTasks(projectId));
      if (scopes.has('projects')) void dispatch(fetchProjects());
      if (scopes.has('members')) void dispatch(fetchMembers());
      if (scopes.has('activity')) loadActivity();
    },
    ['tasks', 'projects', 'members', 'activity'],
  );
  usePolling(() => {
    void dispatch(fetchProjectTasks(projectId));
    void dispatch(fetchMembers());
    loadActivity();
  }, live ? 45000 : 8000);

  const closeDialog = useCallback(() => setDialog(null), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (priority && t.priority !== priority) return false;
      if (assignee === 'none' && t.assignedTo) return false;
      if (assignee && assignee !== 'none' && t.assignedTo !== assignee) return false;
      if (q && !`${t.title} ${t.userStory} ${t.labels.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, search, priority, assignee]);

  const byStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = { Pending: [], 'In Progress': [], Completed: [] };
    for (const t of filtered) map[t.status]?.push(t);
    return map;
  }, [filtered]);

  const prog = progressOf(tasks);
  const totalPoints = tasks.reduce((s, t) => s + t.storyPoints, 0);
  const donePoints = tasks.filter((t) => t.status === 'Completed').reduce((s, t) => s + t.storyPoints, 0);
  const filtering = !!(search || priority || assignee);
  const left = project ? daysLeft(project) : null;

  async function moveTask(task: Task, status: TaskStatus) {
    if (task.status === status) return;
    try {
      await dispatch(updateTask({ id: task._id, patch: { status } })).unwrap();
    } catch (err) {
      toast.error(errMessage(err, t('Could not move the task')));
    }
  }

  async function assignTask(task: Task, memberId: string | null) {
    try {
      await dispatch(updateTask({ id: task._id, patch: { assignedTo: memberId } })).unwrap();
    } catch (err) {
      toast.error(errMessage(err, t('Could not assign the task')));
    }
  }

  async function addTask(data: TaskFormData) {
    await dispatch(createTask({ projectId, ...data })).unwrap();
    setDialog(null);
    toast.success(t("Task added"));
  }

  async function editTask(task: Task, data: TaskFormData) {
    await dispatch(updateTask({ id: task._id, patch: data })).unwrap();
    setDialog(null);
    toast.success(t("Task updated"));
  }

  async function removeTask(task: Task) {
    try {
      await dispatch(deleteTask(task)).unwrap();
      toast.success(t("Task deleted"));
    } catch (err) {
      toast.error(errMessage(err, t('Could not delete the task')));
    }
    setDialog(null);
  }

  function handleGenerated(result: GenerateResult) {
    dispatch(tasksAdded(result.tasks));
    setDialog(null);
    loadActivity();
    if (result.source === 'fallback') {
      toast.info(tn('The AI was unavailable, so {n} template task was added instead.', 'The AI was unavailable, so {n} template tasks were added instead.', result.tasks.length));
    } else {
      toast.success(tn('{n} task generated with user stories', '{n} tasks generated with user stories', result.tasks.length));
    }
  }

  async function autoAssign() {
    try {
      const res = await aiApi.autoAssign(projectId);
      dispatch(projectTasksReplaced({ projectId, tasks: res.tasks }));
      toast.success(res.assigned ? tn('Assigned {n} task by role', 'Assigned {n} tasks by role', res.assigned) : t("Every open task already has an owner"));
      loadActivity();
    } catch (err) {
      toast.error(errMessage(err, t('Could not auto-assign')));
    }
  }

  async function saveSprint(data: ProjectInput) {
    await dispatch(updateProject({ id: projectId, data })).unwrap();
    setDialog(null);
    toast.success(t("Sprint updated"));
  }

  function handleDrop(e: DragEvent, status: TaskStatus) {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData('text/plain');
    const task = tasks.find((t) => t._id === id);
    if (task) void moveTask(task, status);
  }

  const loading = !project && !error && (!projectsLoaded || !tasksLoaded);

  if (loading) {
    return (
      <div className="row g-3">
        {STATUSES.map((s) => (
          <div key={s.value} className="col-12 col-md-4">
            <div className="column skeleton" style={{ height: 320 }} />
          </div>
        ))}
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="empty-state">
        <Illustration kind="search" />
        <h2>{t("Couldn’t open this project")}</h2>
        <p className="muted">{error || t('This project doesn’t exist or was deleted.')}</p>
        <div className="row-gap">
          <button className="btn btn-ghost" onClick={() => void load()}>
            {t("Try again")}</button>
          <Link to="/app/projects" className="btn btn-gold">
            {t("Back to projects")}</Link>
        </div>
      </div>
    );
  }

  const detailTask = dialog?.kind === 'detail' ? tasks.find((t) => t._id === dialog.taskId) : undefined;

  return (
    <>
      <Link to="/app/projects" className="back-link no-print">
        <ArrowLeftIcon width={16} height={16} /> {t("Projects")}</Link>

      <div className="page-head">
        <div className="board-title">
          <h1>{project.name}</h1>
          {project.goal && <p className="muted board-goal">{project.goal}</p>}
        </div>
        <div className="row-gap no-print">
          <button className="btn btn-ghost" onClick={() => setDialog({ kind: 'add', status: 'Pending' })}>
            <PlusIcon /> {t("Add Task")}</button>
          <button className="btn btn-gold" onClick={() => setDialog({ kind: 'generate' })}>
            <SparkleIcon /> {t("Generate with AI")}</button>
          <Dropdown align="end">
            <Dropdown.Toggle variant="ghost" className="btn-ghost" id="board-more" aria-label={t("More actions")}>
              {t("More")}</Dropdown.Toggle>
            <Dropdown.Menu className="app-menu">
              <Dropdown.Item onClick={() => void autoAssign()}>
                <SparkleIcon width={15} height={15} /> {t("Auto-assign by role")}</Dropdown.Item>
              <Dropdown.Item onClick={() => setDialog({ kind: 'standup' })}>
                <ActivityIcon width={15} height={15} /> {t("Daily stand-up")}</Dropdown.Item>
              <Dropdown.Item onClick={() => setDialog({ kind: 'sprint' })}>
                <CalendarIcon width={15} height={15} /> {t("Edit sprint")}</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item onClick={() => exportTasksCsv(project, tasks, members)}>
                <DownloadIcon width={15} height={15} /> {t("Export CSV")}</Dropdown.Item>
              <Dropdown.Item onClick={() => window.print()}>
                <PrintIcon width={15} height={15} /> {t("Print / Save as PDF")}</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </div>
      </div>

      <div className="sprint-bar card">
        <div className="sprint-info">
          <span className="sprint-chip">
            <CalendarIcon width={14} height={14} />
            {project.sprintStart && project.sprintEnd
              ? formatRange(project.sprintStart, project.sprintEnd)
              : t("No sprint dates")}
          </span>
          {left !== null && (
            <span className={`sprint-chip${left < 0 ? " chip-danger" : left <= 2 ? " chip-warn" : ''}`}>
              {left < 0 ? t("Sprint ended") : left === 0 ? t("Ends today") : tn('{n} day left', '{n} days left', left)}
            </span>
          )}
          <span className="sprint-chip">
            {t('{done}/{total} points', { done: donePoints, total: totalPoints })}
          </span>
          <span
            className={`sprint-chip live-chip${live ? ' is-live' : ''}`}
            title={live ? t('Connected: changes from your team appear instantly') : t('Offline: refreshing every few seconds')}
          >
            <span className="live-dot" aria-hidden="true" /> {live ? t('Live') : t('Syncing')}
          </span>
        </div>
        <div className="sprint-progress" aria-label={t('{p}% complete', { p: prog.percent })}>
          <div className="progress progress-thin flex-grow-1">
            <div className="progress-bar" style={{ width: `${prog.percent}%` }} />
          </div>
          <span className="small">
            {t('{done} of {total} done', { done: prog.done, total: prog.total })} · <strong className="gold-text"><bdi dir="ltr">{prog.percent}%</bdi></strong>
          </span>
        </div>
      </div>

      <ul className="nav tab-nav no-print" role="tablist">
        {(
          [
            ['board', 'Board', <BoardIcon key="b" width={16} height={16} />],
            ['insights', 'Insights', <ChartIcon key="i" width={16} height={16} />],
            ['activity', 'Activity', <ActivityIcon key="a" width={16} height={16} />],
          ] as const
        ).map(([key, label, icon]) => (
          <li className="nav-item" key={key}>
            <button role="tab" aria-selected={tab === key} className={`nav-link${tab === key ? " active" : ''}`} onClick={() => setTab(key)}>
              {icon} {t(label)}
            </button>
          </li>
        ))}
      </ul>

      {tab === 'board' && (
        <>
          <div className="filter-bar no-print">
            <div className="search-box">
              <SearchIcon width={16} height={16} />
              <input
                className="form-control"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search tasks, stories, labels…")}
                aria-label={t("Search tasks")}
              />
            </div>
            <select className="form-select" value={priority} onChange={(e) => setPriority(e.target.value as '' | Priority)} aria-label={t("Filter by priority")}>
              <option value="">{t("All priorities")}</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{t(p)}</option>
              ))}
            </select>
            <select className="form-select" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label={t("Filter by assignee")}>
              <option value="">{t("Everyone")}</option>
              <option value="none">{t("Unassigned")}</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
            {filtering && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSearch('');
                  setPriority('');
                  setAssignee('');
                }}
              >
                {t('Clear ({a}/{b})', { a: filtered.length, b: tasks.length })}
              </button>
            )}
          </div>

          {tasks.length === 0 ? (
            <div className="empty-state">
              <Illustration kind="board" />
              <h2>{t("This board is empty")}</h2>
              <p className="muted">{t("Let the AI plan the sprint from your project goal, or add your first task by hand.")}</p>
              <div className="row-gap">
                <button className="btn btn-ghost" onClick={() => setDialog({ kind: 'add', status: 'Pending' })}>
                  <PlusIcon /> {t("Add Task")}</button>
                <button className="btn btn-gold" onClick={() => setDialog({ kind: 'generate' })}>
                  <SparkleIcon /> {t("Generate with AI")}</button>
              </div>
            </div>
          ) : (
            <div className="row g-3 board-row">
              {STATUSES.map((s) => (
                <div key={s.value} className="col-12 col-md-4">
                  <section
                    className={`column col-${s.value.replace(' ', '-').toLowerCase()}${dragOver === s.value ? " drag-over" : ''}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(s.value);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null);
                    }}
                    onDrop={(e) => handleDrop(e, s.value)}
                    aria-label={t(s.label)}
                  >
                    <header className="column-head">
                      <h2>
                        <span className="dot" /> {t(s.label)}
                      </h2>
                      <span className="count">{byStatus[s.value].length}</span>
                      <button className="icon-btn no-print" onClick={() => setDialog({ kind: 'add', status: s.value })} aria-label={t('Add task to {name}', { name: t(s.label) })}>
                        <PlusIcon width={16} height={16} />
                      </button>
                    </header>

                    <div className="column-body">
                      {byStatus[s.value].map((t) => (
                        <TaskCard
                          key={t._id}
                          task={t}
                          members={members}
                          onOpen={(task) => setDialog({ kind: 'detail', taskId: task._id })}
                          onMove={(task, status) => void moveTask(task, status)}
                          onAssign={(task, id) => void assignTask(task, id)}
                          onEdit={(task) => setDialog({ kind: 'edit', task })}
                          onDelete={(task) => setDialog({ kind: 'delete', task })}
                        />
                      ))}
                      {byStatus[s.value].length === 0 && <p className="column-empty">{filtering ? t("No matching tasks") : t("Drop tasks here")}</p>}
                    </div>
                  </section>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'insights' && (
        <div className="row g-3">
          <div className="col-12">
            <div className="card panel">
              <h2 className="panel-title">{t("Burndown")}</h2>
              <p className="muted small">{t("Remaining story points per day against the ideal line.")}</p>
              <Burndown project={project} tasks={tasks} />
            </div>
          </div>
          <div className="col-12 col-lg-5">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Tasks by status")}</h2>
              <StatusPie tasks={tasks} />
            </div>
          </div>
          <div className="col-12 col-lg-7">
            <div className="card panel h-100">
              <h2 className="panel-title">{t("Workload by member (points)")}</h2>
              <WorkloadBar tasks={tasks} members={members} />
            </div>
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="card panel">
          <h2 className="panel-title">{t("Activity")}</h2>
          {activity.length === 0 ? (
            <p className="muted mb-0">{t("No activity yet.")}</p>
          ) : (
            <ul className="feed">
              {activity.map((a) => (
                <li key={a._id}>
                  <span className="feed-dot" />
                  <div>
                    <p className="mb-0">
                      <strong>{a.actorName}</strong> {activityText(a)}
                    </p>
                    <span className="muted small">{relativeTime(a.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {dialog?.kind === 'add' && <TaskFormModal defaultStatus={dialog.status} members={members} onSubmit={addTask} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && (
        <TaskFormModal task={dialog.task} members={members} onSubmit={(data) => editTask(dialog.task, data)} onClose={closeDialog} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmModal
          title={t("Delete task?")}
          message={t('“{name}” will be permanently deleted.', { name: dialog.task.title })}
          confirmLabel={t("Delete task")}
          onConfirm={() => removeTask(dialog.task)}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'detail' && detailTask && (
        <TaskDetailModal
          task={detailTask}
          members={members}
          onEdit={(task) => setDialog({ kind: 'edit', task })}
          onDelete={(task) => setDialog({ kind: 'delete', task })}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'generate' && (
        <GenerateModal projectId={projectId} initialGoal={project.goal} onGenerated={handleGenerated} onClose={closeDialog} />
      )}
      {dialog?.kind === 'standup' && <StandupModal projectId={projectId} onClose={closeDialog} />}
      {dialog?.kind === 'sprint' && <ProjectFormModal project={project} onSubmit={saveSprint} onClose={closeDialog} />}
    </>
  );
}

function errMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return t((err as { message: string }).message);
  }
  return fallback;
}
