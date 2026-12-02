import { io, type Socket } from 'socket.io-client';
import { API_URL } from './client';
import { getToken } from './storage';

export type SyncScope = 'tasks' | 'projects' | 'members' | 'activity';

let socket: Socket | null = null;
let users = 0; // how many mounted components use the connection

// One shared connection for the whole app. It opens when the first page needs it
// and closes when the last one leaves (so logout / leaving the app disconnects).
export function acquireSocket(): Socket | null {
  const token = getToken();
  if (!token) return null;
  if (!socket) {
    socket = io(API_URL, {
      auth: (cb) => cb({ token: getToken() }), // fresh token on every (re)connect
      transports: ['websocket', 'polling'],
      reconnectionDelayMax: 10000,
    });
  }
  users += 1;
  return socket;
}

export function releaseSocket(): void {
  users = Math.max(0, users - 1);
  if (users === 0 && socket) {
    socket.disconnect();
    socket = null;
  }
}

// The server skips the tab that made a change; the REST client sends this id so it can.
export function currentSocketId(): string | undefined {
  return socket?.connected ? socket.id : undefined;
}
