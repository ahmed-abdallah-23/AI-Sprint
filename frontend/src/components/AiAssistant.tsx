import { useEffect, useRef, useState, type FormEvent } from 'react';
import { aiApi } from '../api/services';
import type { ChatMessage } from '../types';
import { BotIcon, CloseIcon, SendIcon } from './Icons';

import { t } from '../i18n';
const SUGGESTIONS_BOARD = ['What is left in this sprint?', 'Who has the most work?', 'What should we do first?'];
const SUGGESTIONS_HOME = ['How do I write good acceptance criteria?', 'How big should a sprint be?', 'What is a user story?'];

// زرار عايم بيفتح مساعد AI بيعرف مشروعك المفتوح
export default function AiAssistant({ projectId }: { projectId?: string }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', text: t('Hi! I am your Sprint Assistant. Ask me about your tasks, priorities or agile practices.') },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open, sending]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || sending) return;
    const history = messages.slice(1); // من غير رسالة الترحيب
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setInput('');
    setSending(true);
    try {
      const res = await aiApi.chat(question, history, projectId);
      setMessages((m) => [...m, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: err instanceof Error ? err.message : t('Something went wrong.') }]);
    } finally {
      setSending(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  const suggestions = projectId ? SUGGESTIONS_BOARD : SUGGESTIONS_HOME;

  return (
    <>
      {open && (
        <section className="ai-panel" role="dialog" aria-label={t("Sprint Assistant")}>
          <header className="ai-panel-head">
            <span className="d-flex align-items-center gap-2">
              <BotIcon /> <strong>{t("Sprint Assistant")}</strong>
            </span>
            <button className="icon-btn" onClick={() => setOpen(false)} aria-label={t("Close assistant")}>
              <CloseIcon />
            </button>
          </header>
          <div className="ai-messages">
            {messages.map((m, i) => (
              <div key={i} className={`ai-msg ai-msg-${m.role}`}>
                {m.text}
              </div>
            ))}
            {sending && <div className="ai-msg ai-msg-assistant ai-typing">{t("Thinking…")}</div>}
            <div ref={endRef} />
          </div>
          {messages.length === 1 && (
            <div className="ai-suggestions">
              {suggestions.map((s) => (
                <button key={s} className="chip" onClick={() => void send(t(s))}>
                  {t(s)}
                </button>
              ))}
            </div>
          )}
          <form className="ai-input" onSubmit={onSubmit}>
            <input
              className="form-control"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={projectId ? t("Ask about this project…") : t("Ask anything…")}
              aria-label={t("Message")}
              maxLength={1000}
            />
            <button className="btn btn-gold" type="submit" disabled={sending || !input.trim()} aria-label={t("Send")}>
              <SendIcon />
            </button>
          </form>
        </section>
      )}
      <button className="ai-fab" onClick={() => setOpen((o) => !o)} aria-label={open ? t("Close assistant") : t("Ask AI")}>
        <BotIcon /> <span>{t("Ask AI")}</span>
      </button>
    </>
  );
}
