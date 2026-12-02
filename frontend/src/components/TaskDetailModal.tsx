import { useState, type FormEvent } from 'react';
import { aiApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import { useAppDispatch } from '../store/hooks';
import { addComment, removeComment, taskReplaced, updateTask } from '../store/tasksSlice';
import { CalendarIcon, EditIcon, SparkleIcon, TrashIcon } from './Icons';
import Modal from './Modal';
import { STATUSES, type Member, type Task } from '../types';
import { formatDate, initials, isOverdue, relativeTime } from '../utils/format';

import { t } from '../i18n';
interface TaskDetailModalProps {
  task: Task;
  members: Member[];
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onClose: () => void;
}

// تفاصيل المهمة: user story + acceptance criteria + subtasks + تعليقات + أزرار الـ AI
export default function TaskDetailModal({ task, members, onEdit, onDelete, onClose }: TaskDetailModalProps) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState<'' | 'subtasks' | 'regen' | 'comment'>('');

  const assignee = members.find((m) => m._id === task.assignedTo);
  const statusLabel = t(STATUSES.find((s) => s.value === task.status)?.label ?? task.status);

  async function runAi(kind: 'subtasks' | 'regen') {
    setBusy(kind);
    try {
      const updated = kind === 'subtasks' ? await aiApi.subtasks(task._id) : await aiApi.regenerate(task._id);
      dispatch(taskReplaced(updated));
      toast.success(kind === 'subtasks' ? t("Subtasks added") : t("Task details rewritten"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("The AI request failed"));
    } finally {
      setBusy('');
    }
  }

  function toggleSubtask(id: string) {
    const subtasks = task.subtasks.map((s) => (s._id === id ? { ...s, done: !s.done } : s));
    void dispatch(updateTask({ id: task._id, patch: { subtasks } }));
  }

  function removeSubtask(id: string) {
    void dispatch(updateTask({ id: task._id, patch: { subtasks: task.subtasks.filter((s) => s._id !== id) } }));
  }

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    const text = comment.trim();
    if (!text) return;
    setBusy('comment');
    try {
      await dispatch(addComment({ id: task._id, text })).unwrap();
      setComment('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Could not add the comment"));
    } finally {
      setBusy('');
    }
  }

  return (
    <Modal title={task.title} onClose={onClose} xl>
      <div className="row g-4">
        <div className="col-12 col-lg-8">
          <div className="d-flex flex-wrap gap-2 mb-3">
            <span className={`badge pri-badge pri-${task.priority.toLowerCase()}`}>{t('{p} priority', { p: t(task.priority) })}</span>
            {task.storyPoints > 0 && <span className="badge pts-badge">{t('{n} pts', { n: task.storyPoints })}</span>}
            <span className="badge status-badge">{statusLabel}</span>
            {task.labels.map((l) => (
              <span key={l} className="badge label-badge">{l}</span>
            ))}
          </div>

          <section className="detail-block">
            <h3 className="detail-h">{t("User story")}</h3>
            {task.userStory ? <p className="story">{task.userStory}</p> : <p className="muted">{t("No user story yet. Use “Rewrite with AI” or edit the task.")}</p>}
          </section>

          <section className="detail-block">
            <h3 className="detail-h">{t("Acceptance criteria")}</h3>
            {task.acceptanceCriteria.length > 0 ? (
              <ul className="criteria">
                {task.acceptanceCriteria.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">{t("None yet.")}</p>
            )}
          </section>

          {task.description && (
            <section className="detail-block">
              <h3 className="detail-h">{t("Description")}</h3>
              <p className="mb-0">{task.description}</p>
            </section>
          )}

          <section className="detail-block">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h3 className="detail-h mb-0">
                {t('Subtasks')} {task.subtasks.length > 0 && <span className="muted">({task.subtasks.filter((s) => s.done).length}/{task.subtasks.length})</span>}
              </h3>
              <button className="btn btn-soft btn-xs" onClick={() => void runAi('subtasks')} disabled={busy !== ''}>
                <SparkleIcon width={14} height={14} /> {busy === 'subtasks' ? t("Thinking…") : t("Break down with AI")}
              </button>
            </div>
            {task.subtasks.length === 0 && <p className="muted mb-0">{t("No subtasks yet.")}</p>}
            <ul className="subtasks">
              {task.subtasks.map((s) => (
                <li key={s._id}>
                  <label className={s.done ? 'is-done' : ''}>
                    <input type="checkbox" checked={s.done} onChange={() => toggleSubtask(s._id)} /> <span>{s.title}</span>
                  </label>
                  <button className="icon-btn icon-btn-danger" onClick={() => removeSubtask(s._id)} aria-label={t('Remove {name}', { name: s.title })}>
                    <TrashIcon width={14} height={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="col-12 col-lg-4">
          <section className="detail-side">
            <dl>
              <dt>{t("Assignee")}</dt>
              <dd>
                {assignee ? (
                  <span className="d-inline-flex align-items-center gap-2">
                    <span className="avatar avatar-sm">{initials(assignee.name)}</span> {assignee.name}
                  </span>
                ) : (
                  <span className="muted">{t("Unassigned")}</span>
                )}
              </dd>
              <dt>{t("Due date")}</dt>
              <dd className={isOverdue(task) ? 'meta-overdue' : ''}>
                {task.dueDate ? (
                  <>
                    <CalendarIcon width={14} height={14} /> {formatDate(task.dueDate)} {isOverdue(task) && '(overdue)'}
                  </>
                ) : (
                  <span className="muted">{t("Not set")}</span>
                )}
              </dd>
              <dt>{t("Created")}</dt>
              <dd>{formatDate(task.createdAt)}</dd>
            </dl>
            <div className="d-grid gap-2">
              <button className="btn btn-soft btn-sm" onClick={() => void runAi('regen')} disabled={busy !== ''}>
                <SparkleIcon width={14} height={14} /> {busy === 'regen' ? t("Rewriting…") : t("Rewrite with AI")}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>
                <EditIcon width={14} height={14} /> {t("Edit task")}</button>
              <button className="btn btn-ghost btn-sm text-danger-emphasis" onClick={() => onDelete(task)}>
                <TrashIcon width={14} height={14} /> {t("Delete task")}</button>
            </div>
          </section>
        </div>

        <div className="col-12">
          <h3 className="detail-h">{t('Comments ({n})', { n: task.comments.length })}</h3>
          <ul className="comments">
            {task.comments.map((c) => (
              <li key={c._id}>
                <span className="avatar avatar-sm">{initials(c.authorName)}</span>
                <div className="flex-grow-1">
                  <div className="comment-head">
                    <strong>{c.authorName}</strong> <span className="muted small">{relativeTime(c.createdAt)}</span>
                  </div>
                  <p className="mb-0">{c.text}</p>
                </div>
                <button
                  className="icon-btn icon-btn-danger"
                  aria-label={t("Delete comment")}
                  onClick={() => void dispatch(removeComment({ id: task._id, commentId: c._id }))}
                >
                  <TrashIcon width={14} height={14} />
                </button>
              </li>
            ))}
          </ul>
          <form className="d-flex gap-2" onSubmit={(e) => void submitComment(e)}>
            <input
              className="form-control"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t("Write a comment…")}
              aria-label={t("Comment")}
              maxLength={1000}
            />
            <button className="btn btn-gold" type="submit" disabled={busy === 'comment' || !comment.trim()}>
              {t("Post")}</button>
          </form>
        </div>
      </div>
    </Modal>
  );
}
