import { ArrowLeftIcon, ArrowRightIcon, CalendarIcon, EditIcon, ListIcon, MessageIcon, TrashIcon } from './Icons';
import { STATUSES, type Member, type Task, type TaskStatus } from '../types';
import { formatShort, initials, isOverdue } from '../utils/format';

import { t } from '../i18n';
interface TaskCardProps {
  task: Task;
  members: Member[];
  onOpen: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
  onAssign: (task: Task, memberId: string | null) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export default function TaskCard({ task, members, onOpen, onMove, onAssign, onEdit, onDelete }: TaskCardProps) {
  const index = STATUSES.findIndex((s) => s.value === task.status);
  const prev = index > 0 ? STATUSES[index - 1] : null;
  const next = index < STATUSES.length - 1 ? STATUSES[index + 1] : null;
  const assignee = members.find((m) => m._id === task.assignedTo);
  const subDone = task.subtasks.filter((s) => s.done).length;
  const overdue = isOverdue(task);

  return (
    <article
      className={`task-card priority-${task.priority.toLowerCase()}${task.status === 'Completed' ? " is-done" : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task._id);
        e.dataTransfer.effectAllowed = 'move';
        e.currentTarget.classList.add('dragging');
      }}
      onDragEnd={(e) => e.currentTarget.classList.remove('dragging')}
    >
      <div className="task-top">
        <div className="d-flex flex-wrap gap-1 align-items-center">
          <span className={`badge pri-badge pri-${task.priority.toLowerCase()}`}>{t(task.priority)}</span>
          {task.storyPoints > 0 && <span className="badge pts-badge" title={t("Story points")}>{t('{n} pts', { n: task.storyPoints })}</span>}
        </div>
        <div className="card-actions">
          <button className="icon-btn" onClick={() => onEdit(task)} aria-label={t("Edit task")}>
            <EditIcon width={16} height={16} />
          </button>
          <button className="icon-btn icon-btn-danger" onClick={() => onDelete(task)} aria-label={t("Delete task")}>
            <TrashIcon width={16} height={16} />
          </button>
        </div>
      </div>

      <button className="task-title" onClick={() => onOpen(task)} title={t("Open details")}>
        {task.title}
      </button>

      {task.labels.length > 0 && (
        <div className="d-flex flex-wrap gap-1">
          {task.labels.slice(0, 3).map((l) => (
            <span key={l} className="badge label-badge">{l}</span>
          ))}
        </div>
      )}

      {(task.dueDate || task.subtasks.length > 0 || task.comments.length > 0) && (
        <div className="task-meta">
          {task.dueDate && (
            <span className={overdue ? 'meta-overdue' : ''} title={overdue ? t("Overdue") : t("Due date")}>
              <CalendarIcon width={13} height={13} /> {formatShort(task.dueDate)}
            </span>
          )}
          {task.subtasks.length > 0 && (
            <span title={t("Subtasks")}>
              <ListIcon width={13} height={13} /> {subDone}/{task.subtasks.length}
            </span>
          )}
          {task.comments.length > 0 && (
            <span title={t("Comments")}>
              <MessageIcon width={13} height={13} /> {task.comments.length}
            </span>
          )}
        </div>
      )}

      <div className="task-assignee">
        <span className={`avatar avatar-sm${assignee ? '' : " avatar-empty"}`}>{assignee ? initials(assignee.name) : '?'}</span>
        <select aria-label={t("Assign to")} value={assignee ? assignee._id : ''} onChange={(e) => onAssign(task, e.target.value || null)}>
          <option value="">{t("Unassigned")}</option>
          {members.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>

      <div className="task-moves">
        {prev ? (
          <button className="btn btn-ghost btn-xs" onClick={() => onMove(task, prev.value)}>
            <ArrowLeftIcon width={14} height={14} /> {t(prev.label)}
          </button>
        ) : (
          <span />
        )}
        {next && (
          <button className="btn btn-soft btn-xs" onClick={() => onMove(task, next.value)}>
            {t(next.label)} <ArrowRightIcon width={14} height={14} />
          </button>
        )}
      </div>
    </article>
  );
}
