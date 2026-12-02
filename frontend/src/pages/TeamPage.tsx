import { useCallback, useEffect, useMemo, useState } from 'react';
import AssignTaskModal from '../components/AssignTaskModal';
import ConfirmModal from '../components/ConfirmModal';
import { CheckIcon, EditIcon, FlagIcon, LinkIcon, ListIcon, PlusIcon, TrashIcon, UsersIcon } from '../components/Icons';
import Illustration from '../components/Illustrations';
import MemberFormModal from '../components/MemberFormModal';
import { useToast } from '../context/ToastContext';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { createMember, deleteMember, fetchMembers, updateMember } from '../store/membersSlice';
import { fetchAllTasks } from '../store/tasksSlice';
import { fetchProjects } from '../store/projectsSlice';
import type { Member } from '../types';
import { initials } from '../utils/format';
import { ROLE_FAMILIES, roleFamily } from '../utils/roles';

import { t, tn } from '../i18n';
type Dialog =
  | { kind: 'create'; role?: string }
  | { kind: 'edit'; member: Member }
  | { kind: 'delete'; member: Member }
  | { kind: 'assign'; member: Member }
  | null;

export default function TeamPage() {
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { items: members, loaded, error } = useAppSelector((s) => s.members);
  const byProject = useAppSelector((s) => s.tasks.byProject);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(() => {
    void dispatch(fetchMembers());
    void dispatch(fetchProjects());
    void dispatch(fetchAllTasks());
  }, [dispatch]);

  useEffect(load, [load]);

  const closeDialog = useCallback(() => setDialog(null), []);

  // عدد المهام المفتوحة لكل عضو (من كل المشاريع)
  const openCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const list of Object.values(byProject)) {
      for (const t of list) {
        if (t.assignedTo && t.status !== 'Completed') map.set(t.assignedTo, (map.get(t.assignedTo) ?? 0) + 1);
      }
    }
    return map;
  }, [byProject]);

  const allTasks = useMemo(() => Object.values(byProject).flat(), [byProject]);
  const unassigned = allTasks.filter((t) => !t.assignedTo && t.status !== 'Completed').length;
  const totalOpen = allTasks.filter((t) => t.assignedTo && t.status !== 'Completed').length;
  const maxOpen = Math.max(1, ...members.map((m) => openCount.get(m._id) ?? 0));
  const covered = new Set(members.map((m) => roleFamily(m.role)).filter(Boolean));
  const missing = ROLE_FAMILIES.filter((f) => !covered.has(f.key));

  async function handleCreate(data: { name: string; role: string; email: string }) {
    await dispatch(createMember(data)).unwrap();
    setDialog(null);
    toast.success(t("Member added"));
  }

  async function handleEdit(member: Member, data: { name: string; role: string; email: string }) {
    await dispatch(updateMember({ id: member._id, data })).unwrap();
    setDialog(null);
    toast.success(t("Member updated"));
  }

  async function handleDelete(member: Member) {
    try {
      await dispatch(deleteMember(member._id)).unwrap();
      void dispatch(fetchAllTasks());
      toast.success(t("Member removed"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Could not remove the member"));
    }
    setDialog(null);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{t("Team")}</h1>
          <p className="muted mb-0">{loaded ? tn('{n} member', '{n} members', members.length) : t("Loading…")}</p>
        </div>
        <button className="btn btn-gold" onClick={() => setDialog({ kind: 'create' })}>
          <PlusIcon /> {t("Add Member")}</button>
      </div>

      {loaded && members.length > 0 && (
        <div className="mini-stats">
          <div className="mini-stat">
            <span className="mini-stat-icon"><UsersIcon width={20} height={20} /></span>
            <div><b>{members.length}</b><span>{t("Members")}</span></div>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-icon"><FlagIcon width={20} height={20} /></span>
            <div><b>{covered.size}/{ROLE_FAMILIES.length}</b><span>{t("Core roles covered")}</span></div>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-icon"><ListIcon width={20} height={20} /></span>
            <div><b>{totalOpen}</b><span>{t("Open tasks assigned")}</span></div>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-icon"><LinkIcon width={20} height={20} /></span>
            <div><b>{unassigned}</b><span>{t("Unassigned tasks")}</span></div>
          </div>
        </div>
      )}

      {error && !loaded && (
        <div className="banner banner-error" role="alert">
          <span>{error}</span>
          <button className="btn btn-ghost btn-sm" onClick={load}>
            {t("Try again")}</button>
        </div>
      )}

      {!loaded && !error && <div className="card skeleton" style={{ height: 220 }} />}

      {loaded && members.length === 0 && (
        <div className="empty-state">
          <Illustration kind="team" />
          <h2>{t("No team members yet")}</h2>
          <p className="muted">{t("Add the people working on your sprints. Give them roles and the AI will assign tasks to the right person.")}</p>
          <button className="btn btn-gold" onClick={() => setDialog({ kind: 'create' })}>
            <PlusIcon /> {t("Add Member")}</button>
        </div>
      )}

      {loaded && members.length > 0 && (
        <div className="row g-3">
          <div className="col-12 col-xl-8">
        <div className="card table-card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th>{t("Member")}</th>
                  <th>{t("Role")}</th>
                  <th className="d-none d-md-table-cell">{t("Email")}</th>
                  <th>{t("Open tasks")}</th>
                  <th className="text-end">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m._id}>
                    <td>
                      <div className="member-cell">
                        <span className="avatar">{initials(m.name)}</span>
                        <span>{m.name}</span>
                      </div>
                    </td>
                    <td>{m.role || <span className="muted">—</span>}</td>
                    <td className="d-none d-md-table-cell">{m.email || <span className="muted">—</span>}</td>
                    <td>
                      <span className="badge pts-badge">{openCount.get(m._id) ?? 0}</span>
                    </td>
                    <td className="td-actions">
                      <button className="btn btn-soft btn-xs" onClick={() => setDialog({ kind: 'assign', member: m })}>
                        <LinkIcon width={14} height={14} /> {t("Assign task")}</button>
                      <button className="icon-btn" onClick={() => setDialog({ kind: 'edit', member: m })} aria-label={t('Edit {name}', { name: m.name })}>
                        <EditIcon />
                      </button>
                      <button className="icon-btn icon-btn-danger" onClick={() => setDialog({ kind: 'delete', member: m })} aria-label={t('Remove {name}', { name: m.name })}>
                        <TrashIcon />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
          </div>

          <div className="col-12 col-xl-4">
            <div className="card panel mb-3">
              <h2 className="panel-title">{t("Workload")}</h2>
              {members.map((m) => {
                const n = openCount.get(m._id) ?? 0;
                return (
                  <div key={m._id} className="workload-row">
                    <div className="d-flex justify-content-between small">
                      <span>{m.name}</span>
                      <span className="muted">{t('{n} open', { n })}</span>
                    </div>
                    <div className="progress progress-thin">
                      <div className="progress-bar" style={{ width: `${(n / maxOpen) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="card panel">
              <h2 className="panel-title">{t("Team roles")}</h2>
              <p className="muted small">{t("A balanced sprint team usually covers these roles. The AI uses them to assign tasks.")}</p>
              <div className="d-flex flex-wrap gap-2">
                {ROLE_FAMILIES.map((f) =>
                  covered.has(f.key) ? (
                    <span key={f.key} className="role-ok">
                      <CheckIcon width={14} height={14} /> {t(f.label)}
                    </span>
                  ) : (
                    <button key={f.key} className="role-chip" onClick={() => setDialog({ kind: 'create', role: t(f.label) })}>
                      <PlusIcon width={14} height={14} /> {t(f.label)}
                    </button>
                  ),
                )}
              </div>
              {missing.length === 0 && <p className="muted small mt-3 mb-0">{t("Every core role is covered. Nice team!")}</p>}
            </div>
          </div>
        </div>
      )}

      {dialog?.kind === 'create' && <MemberFormModal defaultRole={dialog.role} onSubmit={handleCreate} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && (
        <MemberFormModal member={dialog.member} onSubmit={(data) => handleEdit(dialog.member, data)} onClose={closeDialog} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmModal
          title={t("Remove member?")}
          message={t('{name} will be removed from the team. Tasks assigned to them become unassigned.', { name: dialog.member.name })}
          confirmLabel={t("Remove member")}
          onConfirm={() => handleDelete(dialog.member)}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'assign' && (
        <AssignTaskModal
          member={dialog.member}
          onAssigned={() => {
            setDialog(null);
            void dispatch(fetchAllTasks());
            toast.success(t("Task assigned"));
          }}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
