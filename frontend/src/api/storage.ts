import type { Session } from '../types';

const KEY = 'ai-sprint:session';

// "Keep me logged in" ON  -> localStorage (يفضل بعد قفل المتصفح)
// "Keep me logged in" OFF -> sessionStorage (بيتمسح لما التاب يتقفل)
export function loadSession(): Session | null {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const raw = store.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Session;
        if (parsed?.token && parsed?.user) return parsed;
      }
    } catch {
      /* ignore corrupted storage */
    }
  }
  return null;
}

export function saveSession(session: Session, remember: boolean): void {
  clearSession();
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {
    /* storage may be blocked; session will live in memory only */
  }
}

// بيحدّث بيانات المستخدم جوه الـ session الموجودة (في نفس المكان اللي اتخزنت فيه)
export function updateStoredUser(user: Session['user']): void {
  for (const store of [localStorage, sessionStorage]) {
    try {
      const raw = store.getItem(KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Session;
      store.setItem(KEY, JSON.stringify({ ...parsed, user }));
      return;
    } catch {
      /* ignore */
    }
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getToken(): string | null {
  return loadSession()?.token ?? null;
}
