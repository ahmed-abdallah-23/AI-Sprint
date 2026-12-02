import { useEffect, useRef, useState } from 'react';
import { aiApi } from '../api/services';
import { ApiError } from '../api/client';
import Modal from './Modal';
import { PlusIcon, SparkleIcon } from './Icons';
import type { GenerateResult } from '../types';

import { t, tn } from '../i18n';
interface GenerateModalProps {
  projectId: string;
  initialGoal: string;
  onGenerated: (result: GenerateResult) => void;
  onClose: () => void;
}

const MIN = 3;
const MAX = 20;
const KEY = 'ai-sprint:task-count';
const PRESETS = [
  { label: 'Quick', value: 5, hint: 'Big steps only' },
  { label: 'Standard', value: 10, hint: 'Balanced sprint' },
  { label: 'Detailed', value: 15, hint: 'Finer steps' },
  { label: 'Deep', value: 20, hint: 'Maximum detail' },
];

function initialCount(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    if (Number.isFinite(n) && n >= MIN && n <= MAX) return Math.round(n);
  } catch {
    /* storage blocked */
  }
  return 10;
}

function levelOf(n: number): string {
  if (n <= 5) return t('A small, focused sprint');
  if (n <= 10) return t('A balanced sprint');
  if (n <= 15) return t('A detailed sprint');
  return t('A very detailed breakdown');
}

export default function GenerateModal({ projectId, initialGoal, onGenerated, onClose }: GenerateModalProps) {
  const [goal, setGoal] = useState(initialGoal);
  const [count, setCount] = useState(initialCount);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const [failedOnce, setFailedOnce] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // عداد الثواني أثناء التحميل (الطلب ممكن ياخد لحد 30 ثانية)
  useEffect(() => {
    if (!loading) return;
    setSeconds(0);
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [loading]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function handleGenerate() {
    if (!goal.trim()) {
      setError(t("Describe the goal first"));
      return;
    }
    setError('');
    setLoading(true);
    try {
      localStorage.setItem(KEY, String(count));
    } catch {
      /* ignore */
    }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await aiApi.generateSprint(projectId, goal.trim(), count, controller.signal);
      onGenerated(result);
    } catch (err) {
      if (err instanceof ApiError && err.message === 'Request cancelled') return;
      setError(err instanceof Error ? err.message : t("Something went wrong"));
      setFailedOnce(true);
      setLoading(false);
    }
  }

  function handleCancel() {
    abortRef.current?.abort();
    setLoading(false);
  }

  return (
    <Modal
      title={t("Generate tasks with AI")}
      subtitle={t("Describe what you want to build. Gemini turns it into user stories with acceptance criteria.")}
      onClose={onClose}
      locked={loading}
      wide
    >
      <div className="mb-3">
        <label className="form-label" htmlFor="ai-goal">{t("Project goal")}</label>
        <textarea
          id="ai-goal"
          className="form-control"
          rows={6}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          disabled={loading}
          placeholder={t("e.g. Build a student portal where students can see grades, schedules and announcements.")}
          autoFocus
        />
      </div>

      <div className="count-picker" role="group" aria-label={t("Number of tasks")}>
        <div className="count-head">
          <div>
            <span className="form-label d-block mb-0">{t("How many tasks?")}</span>
            <span className="muted small">{levelOf(count)}</span>
          </div>
          <div className="stepper">
            <button type="button" className="icon-btn" onClick={() => setCount((c) => Math.max(MIN, c - 1))} disabled={loading || count <= MIN} aria-label={t("Fewer tasks")}>
              <span aria-hidden="true">−</span>
            </button>
            <output className="count-value" aria-live="polite">{count}</output>
            <button type="button" className="icon-btn" onClick={() => setCount((c) => Math.min(MAX, c + 1))} disabled={loading || count >= MAX} aria-label={t("More tasks")}>
              <PlusIcon width={16} height={16} />
            </button>
          </div>
        </div>

        <input
          type="range"
          className="count-range"
          min={MIN}
          max={MAX}
          step={1}
          value={count}
          disabled={loading}
          onChange={(e) => setCount(Number(e.target.value))}
          style={{ ['--pct' as string]: `${((count - MIN) / (MAX - MIN)) * 100}%` }}
          aria-label={t("Number of tasks")}
        />
        <div className="count-scale" aria-hidden="true">
          <span>{MIN}</span>
          <span>{MAX}</span>
        </div>

        <div className="count-presets">
          {PRESETS.map((p) => (
            <button key={p.value} type="button" className={`preset${count === p.value ? " on" : ''}`} onClick={() => setCount(p.value)} disabled={loading}>
              <b>{t(p.label)}</b>
              <span>
                {t('{n} tasks · {hint}', { n: p.value, hint: t(p.hint) })}
              </span>
            </button>
          ))}
        </div>
      </div>

      <ul className="ai-hints">
        <li>{t("Each task gets a user story, acceptance criteria, priority and story points")}</li>
        <li>{t("The prompt knows your team roles, so tasks are auto-assigned to the right person")}</li>
        <li>{t("Tasks that already exist on the board are not repeated")}</li>
      </ul>

      {loading && (
        <div className="ai-loading" role="status" aria-live="polite">
          <span className="spinner" />
          <div>
            <strong>{t('Planning your sprint… {s}s', { s: seconds })}</strong>
            <p className="muted small mb-0">{t('About {sec} seconds for {n} tasks. Keep this window open.', { sec: Math.round(6 + count * 1.2), n: count })}</p>
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="form-error" role="alert">
          <strong>{t("Couldn’t generate tasks.")}</strong> {error} {t('Try again.')}
        </div>
      )}

      <div className="modal-actions">
        {loading ? (
          <button className="btn btn-ghost" onClick={handleCancel}>
            {t("Cancel request")}</button>
        ) : (
          <button className="btn btn-ghost" onClick={onClose}>
            {t("Close")}</button>
        )}
        <button className="btn btn-gold" onClick={() => void handleGenerate()} disabled={loading}>
          <SparkleIcon /> {loading ? t("Generating…") : failedOnce ? t("Try again") : tn('Generate {n} task', 'Generate {n} tasks', count)}
        </button>
      </div>
    </Modal>
  );
}
