import { useState } from 'react';
import Modal from './Modal';

import { t } from '../i18n';
interface ConfirmModalProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export default function ConfirmModal({ title, message, confirmLabel, onConfirm, onClose }: ConfirmModalProps) {
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} locked={busy}>
      <p className="mb-0">{message}</p>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
          {t("Cancel")}</button>
        <button className="btn btn-danger" onClick={handleConfirm} disabled={busy}>
          {busy ? t("Deleting…") : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
