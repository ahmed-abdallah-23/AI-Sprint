import { useEffect, useRef, useState } from 'react';
import { acquireSocket, releaseSocket, type SyncScope } from '../api/socket';

// Calls `onSync` when a teammate changes something (WebSocket push from the server).
// Bursts of events (e.g. AI creating 10 tasks) are merged into a single refresh.
// Returns `connected` so pages can slow their polling down: polling stays as a safety net.
export function useRealtime(onSync: (scopes: Set<SyncScope>) => void, scopes: SyncScope[]): boolean {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onSync);
  handler.current = onSync;
  const key = scopes.join(',');

  useEffect(() => {
    const socket = acquireSocket();
    if (!socket) return;
    const wanted = new Set(key.split(',') as SyncScope[]);
    const pending = new Set<SyncScope>();
    let timer: number | undefined;

    const onEvent = (e: { scope: SyncScope }) => {
      if (!wanted.has(e.scope)) return;
      pending.add(e.scope);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const batch = new Set(pending);
        pending.clear();
        handler.current(batch);
      }, 250);
    };
    const onConnect = () => {
      setConnected(true);
      // we may have missed changes while offline: catch up once
      handler.current(new Set(wanted));
    };
    const onDisconnect = () => setConnected(false);

    socket.on('sync', onEvent);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    setConnected(socket.connected);

    return () => {
      window.clearTimeout(timer);
      socket.off('sync', onEvent);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      releaseSocket();
      setConnected(false);
    };
  }, [key]);

  return connected;
}
