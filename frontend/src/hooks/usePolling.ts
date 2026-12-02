import { useEffect, useRef } from 'react';

// بيشغّل الدالة كل `ms` مللي ثانية طول ما التاب ظاهر، وفورا لما ترجع للتاب.
// ده اللي بيخلي مهام التيم تتحدث لحظياً (Real-time عن طريق polling).
export function usePolling(fn: () => void, ms: number, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;

  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (document.visibilityState === 'visible') saved.current();
    };
    const id = window.setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [ms, enabled]);
}
