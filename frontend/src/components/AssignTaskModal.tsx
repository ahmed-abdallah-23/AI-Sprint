import { useEffect, useState } from 'react';
import { tasksApi } from '../api/services';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { fetchProjects } from '../store/projectsSlice';
import { taskReplaced } from '../store/tasksSlice';
import Modal from './Modal';
import { STATUSES, type Member, type Task } from '../types';

import { t } from '../i18n';
interface AssignTaskModalProps {
  member: Member;
  onAssigned: () => void;
  onClose: () => void;
}

// تعيين مهمة لعضو: نختار المشروع -> نختار المهمة -> Assign
export default function AssignTaskModal({ member, onAssigned, onClose }: AssignTaskModalProps) {
  const dispatch = useAppDispatch();
  const { items: projects, loaded } = useAppSelector((s) => s.projects);
  const [projectId, setProjectId] = useState('');
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [taskId, setTaskId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loaded) void dispatch(fetchProjects());
  }, [dispatch, loaded]);

  useEffect(() => {
    setTaskId('');
    setTasks(null);
    if (!projectId) return;
    let cancelled = false;
    tasksApi
      .listByProject(projectId)
      .then((list) => !cancelled && setTasks(list))
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function handleAssign() {
    if (!taskId) return setError(t("Pick a task to assign"));
    setSaving(true);
    setError('');
    try {
      const updated = await tasksApi.update(taskId, { assignedTo: member._id });
      dispatch(taskReplaced(updated));
      onAssigned();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not assign the task. Try again."));
      setSaving(false);
    }
  }

  const statusLabel = (task: Task) => t(STATUSES.find((s) => s.value === task.status)?.label ?? task.status);

  return (
    <Modal title={t('Assign a task to {name}', { name: member.name })} onClose={onClose} locked={saving}>
      <div className="mb-3">
        <label className="form-label" htmlFor="assign-project">{t("Project")}</label>
        <select id="assign-project" className="form-select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">{loaded ? t("Choose a project") : t("Loading projects…")}</option>
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="mb-3">
        <label className="form-label" htmlFor="assign-task">{t("Task")}</label>
        <select id="assign-task" className="form-select" value={taskId} onChange={(e) => setTaskId(e.target.value)} disabled={!projectId || !tasks}>
          <option value="">
            {!projectId ? t("Choose a project first") : !tasks ? t("Loading tasks…") : tasks.length ? t("Choose a task") : t("This project has no tasks")}
          </option>
          {tasks?.map((task) => (
            <option key={task._id} value={task._id}>
              {task.title} ({statusLabel(task)})
            </option>
          ))}
        </select>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose} disabled={saving}>
          {t("Cancel")}</button>
        <button className="btn btn-gold" onClick={() => void handleAssign()} disabled={saving || !taskId}>
          {saving ? t("Assigning…") : t("Assign task")}
        </button>
      </div>
    </Modal>
  );
}
