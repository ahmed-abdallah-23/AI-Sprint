import { useEffect, useState } from 'react';
import { aiApi } from '../api/services';
import Modal from './Modal';

import { t } from '../i18n';
interface StandupModalProps {
  projectId: string;
  onClose: () => void;
}

// ملخص الـ Daily Stand-up بيتولد من حالة المهام الحالية
export default function StandupModal({ projectId, onClose }: StandupModalProps) {
  const [summary, setSummary] = useState('');
  const [source, setSource] = useState<'ai' | 'fallback'>('ai');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    aiApi
      .standup(projectId)
      .then((r) => {
        if (cancelled) return;
        setSummary(r.summary);
        setSource(r.source);
      })
      .catch((err: Error) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <Modal title={t("Daily stand-up")} subtitle={t("Generated from your board right now.")} onClose={onClose}>
      {!summary && !error && (
        <div className="ai-loading" role="status">
          <span className="spinner" />
          <strong>{t("Writing your stand-up…")}</strong>
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {summary && (
        <>
          <pre className="standup-text">{summary}</pre>
          {source === 'fallback' && <p className="muted small">{t("The AI was unavailable, so this summary was built directly from the board.")}</p>}
        </>
      )}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>
          {t("Close")}</button>
        <button className="btn btn-gold" onClick={() => void copy()} disabled={!summary}>
          {copied ? t("Copied!") : t("Copy")}
        </button>
      </div>
    </Modal>
  );
}
