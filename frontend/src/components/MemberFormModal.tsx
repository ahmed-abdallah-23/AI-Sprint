import { useState, type FormEvent } from 'react';
import Modal from './Modal';
import type { Member } from '../types';
import { isEmail } from '../utils/format';

import { t } from '../i18n';
interface MemberFormModalProps {
  member?: Member;
  defaultRole?: string;
  onSubmit: (data: { name: string; role: string; email: string }) => Promise<void>;
  onClose: () => void;
}

const ROLE_HINTS = ['Frontend developer', 'Backend developer', 'AI engineer', 'QA engineer', 'DevOps engineer', 'UI/UX designer'];

export default function MemberFormModal({ member, defaultRole, onSubmit, onClose }: MemberFormModalProps) {
  const [name, setName] = useState(member?.name ?? '');
  const [role, setRole] = useState(member?.role ?? defaultRole ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError(t("Enter the member’s name"));
    if (email.trim() && !isEmail(email.trim())) return setError(t("Enter a valid email or leave it empty"));
    setSaving(true);
    setError('');
    try {
      await onSubmit({ name: name.trim(), role: role.trim(), email: email.trim() });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Could not save the member. Try again."));
      setSaving(false);
    }
  }

  return (
    <Modal title={member ? t("Edit member") : t("Add member")} onClose={onClose} locked={saving}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-3">
          <label className="form-label" htmlFor="member-name">{t("Name")}</label>
          <input id="member-name" className="form-control" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="member-role">{t("Role")}</label>
          <input
            id="member-role"
            className="form-control"
            list="role-hints"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={t("e.g. Frontend developer")}
          />
          <datalist id="role-hints">
            {ROLE_HINTS.map((r) => (
              <option key={r} value={t(r)} />
            ))}
          </datalist>
          <p className="muted small mt-1 mb-0">{t("The AI uses roles to auto-assign tasks to the right person.")}</p>
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="member-email">{t("Email")}</label>
          <input
            id="member-email"
            className="form-control"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("name@company.com")}
          />
        </div>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            {t("Cancel")}</button>
          <button type="submit" className="btn btn-gold" disabled={saving}>
            {saving ? t("Saving…") : member ? t("Save changes") : t("Add member")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
