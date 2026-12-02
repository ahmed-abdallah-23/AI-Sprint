import { useState, type FormEvent } from 'react';
import Modal from './Modal';
import type { ProjectInput } from '../api/services';
import type { Project } from '../types';
import { toInputDate } from '../utils/format';

import { t } from '../i18n';
interface ProjectFormModalProps {
  /** لو موجود يبقى تعديل، لو لأ يبقى مشروع جديد */
  project?: Project;
  /** قيم مبدئية (مثلاً من Template) لمشروع جديد */
  defaults?: { name: string; goal: string };
  onSubmit: (data: ProjectInput) => Promise<void>;
  onClose: () => void;
}

export default function ProjectFormModal({ project, defaults, onSubmit, onClose }: ProjectFormModalProps) {
  const [name, setName] = useState(project?.name ?? defaults?.name ?? '');
  const [goal, setGoal] = useState(project?.goal ?? defaults?.goal ?? '');
  const [sprintStart, setSprintStart] = useState(toInputDate(project?.sprintStart));
  const [sprintEnd, setSprintEnd] = useState(toInputDate(project?.sprintEnd));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError(t("Give the project a name"));
      return;
    }
    if (sprintStart && sprintEnd && sprintEnd < sprintStart) {
      setError(t("The sprint end date must be after the start date"));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        name: name.trim(),
        goal: goal.trim(),
        sprintStart: sprintStart || null,
        sprintEnd: sprintEnd || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not save the project. Try again."));
      setSaving(false);
    }
  }

  return (
    <Modal title={project ? t("Edit project") : t("New project")} onClose={onClose} locked={saving}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-3">
          <label className="form-label" htmlFor="project-name">{t("Name")}</label>
          <input
            id="project-name"
            className="form-control"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("e.g. Online store checkout")}
            autoFocus
          />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="project-goal">{t("Goal")}</label>
          <textarea
            id="project-goal"
            className="form-control"
            rows={4}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder={t("What should this project achieve? The AI uses it to plan your sprint.")}
          />
        </div>
        <div className="row g-3">
          <div className="col-6">
            <label className="form-label" htmlFor="sprint-start">{t("Sprint start")}</label>
            <input id="sprint-start" type="date" className="form-control" value={sprintStart} onChange={(e) => setSprintStart(e.target.value)} />
          </div>
          <div className="col-6">
            <label className="form-label" htmlFor="sprint-end">{t("Sprint end")}</label>
            <input id="sprint-end" type="date" className="form-control" value={sprintEnd} onChange={(e) => setSprintEnd(e.target.value)} />
          </div>
        </div>
        <p className="muted small mt-2 mb-0">{t("Sprint dates are optional. They power the “days left” badge and the burndown chart.")}</p>
        {error && (
          <div className="form-error mt-3" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            {t("Cancel")}</button>
          <button type="submit" className="btn btn-gold" disabled={saving}>
            {saving ? t("Saving…") : project ? t("Save changes") : t("Create project")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
