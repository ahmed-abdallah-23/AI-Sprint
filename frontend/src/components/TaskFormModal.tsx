import { useState, type FormEvent } from 'react';
import Modal from './Modal';
import { POINTS, PRIORITIES, STATUSES, type Member, type Priority, type Task, type TaskStatus } from '../types';
import { toInputDate } from '../utils/format';

import { t } from '../i18n';
export interface TaskFormData {
  title: string;
  description: string;
  userStory: string;
  acceptanceCriteria: string[];
  priority: Priority;
  storyPoints: number;
  labels: string[];
  dueDate: string | null;
  status: TaskStatus;
  assignedTo: string | null;
}

interface TaskFormModalProps {
  task?: Task;
  defaultStatus?: TaskStatus;
  members: Member[];
  onSubmit: (data: TaskFormData) => Promise<void>;
  onClose: () => void;
}

export default function TaskFormModal({ task, defaultStatus = 'Pending', members, onSubmit, onClose }: TaskFormModalProps) {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [userStory, setUserStory] = useState(task?.userStory ?? '');
  const [criteria, setCriteria] = useState((task?.acceptanceCriteria ?? []).join('\n'));
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'Medium');
  const [points, setPoints] = useState<number>(task?.storyPoints ?? 3);
  const [labels, setLabels] = useState((task?.labels ?? []).join(', '));
  const [dueDate, setDueDate] = useState(toInputDate(task?.dueDate));
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus);
  const [assignedTo, setAssignedTo] = useState<string>(task?.assignedTo ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError(t("Describe the task"));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        userStory: userStory.trim(),
        acceptanceCriteria: criteria.split('\n').map((l) => l.trim()).filter(Boolean),
        priority,
        storyPoints: points,
        labels: labels.split(',').map((l) => l.trim().toLowerCase()).filter(Boolean),
        dueDate: dueDate || null,
        status,
        assignedTo: assignedTo || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not save the task. Try again."));
      setSaving(false);
    }
  }

  return (
    <Modal title={task ? t("Edit task") : t("Add task")} onClose={onClose} locked={saving} wide>
      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-3">
          <label className="form-label" htmlFor="task-title">{t("Task")}</label>
          <input
            id="task-title"
            className="form-control"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("e.g. Build the login endpoint")}
            autoFocus
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="task-story">{t("User story")}</label>
          <textarea
            id="task-story"
            className="form-control"
            rows={2}
            value={userStory}
            onChange={(e) => setUserStory(e.target.value)}
            placeholder={t("As a <role>, I want <capability> so that <benefit>.")}
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="task-criteria">{t("Acceptance criteria")}{" "}<span className="muted">{t("(one per line)")}</span></label>
          <textarea
            id="task-criteria"
            className="form-control"
            rows={3}
            value={criteria}
            onChange={(e) => setCriteria(e.target.value)}
            placeholder={t('Given a valid email and password, the user is signed in\nA wrong password shows an error')}
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="task-desc">{t("Description")}</label>
          <textarea id="task-desc" className="form-control" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="row g-3">
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="task-priority">{t("Priority")}</label>
            <select id="task-priority" className="form-select" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{t(p)}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="task-points">{t("Story points")}</label>
            <select id="task-points" className="form-select" value={points} onChange={(e) => setPoints(Number(e.target.value))}>
              {POINTS.map((p) => (
                <option key={p} value={p}>
                  {p === 0 ? t("No estimate") : p}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="task-status">{t("Column")}</label>
            <select id="task-status" className="form-select" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {t(s.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="task-due">{t("Due date")}</label>
            <input id="task-due" type="date" className="form-control" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="task-assignee">{t("Assignee")}</label>
            <select id="task-assignee" className="form-select" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              <option value="">{t("Unassigned")}</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="task-labels">{t("Labels")}{" "}<span className="muted">{t("(comma separated)")}</span></label>
            <input id="task-labels" className="form-control" value={labels} onChange={(e) => setLabels(e.target.value)} placeholder={t("backend, api")} />
          </div>
        </div>
        {error && (
          <div className="form-error mt-3" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            {t("Cancel")}</button>
          <button type="submit" className="btn btn-gold" disabled={saving}>
            {saving ? t("Saving…") : task ? t("Save changes") : t("Add task")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
