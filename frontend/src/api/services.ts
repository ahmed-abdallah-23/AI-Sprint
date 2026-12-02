import { getLang } from '../i18n';
import { request } from './client';
import type {
  ActivityItem,
  AuthUser,
  GenerateResult,
  Member,
  Project,
  Session,
  Task,
  TaskPatch,
  TaskStatus,
  ChatMessage,
  Priority,
} from '../types';

// ---------- Auth ----------
export const authApi = {
  login: (email: string, password: string) =>
    request<Session>('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (name: string, email: string, password: string) =>
    request<Session>('/api/auth/register', { method: 'POST', body: { name, email, password }, auth: false }),
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  updateProfile: (name: string) => request<{ user: AuthUser }>('/api/auth/me', { method: 'PUT', body: { name } }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/api/auth/password', { method: 'PUT', body: { currentPassword, newPassword } }),
};

// ---------- Projects ----------
export interface ProjectInput {
  name: string;
  goal: string;
  sprintStart: string | null;
  sprintEnd: string | null;
}

export const projectsApi = {
  list: () => request<Project[]>('/api/projects'),
  create: (data: ProjectInput) => request<Project>('/api/projects', { method: 'POST', body: data }),
  update: (id: string, data: Partial<ProjectInput>) =>
    request<Project>(`/api/projects/${id}`, { method: 'PUT', body: data }),
  remove: (id: string) => request<{ message: string }>(`/api/projects/${id}`, { method: 'DELETE' }),
};

// ---------- Tasks ----------
export interface TaskInput extends TaskPatch {
  projectId: string;
  title: string;
}

export const tasksApi = {
  listAll: () => request<Task[]>('/api/tasks'),
  listByProject: (projectId: string) => request<Task[]>(`/api/tasks/${projectId}`),
  create: (data: TaskInput) => request<Task>('/api/tasks', { method: 'POST', body: data }),
  update: (id: string, data: TaskPatch) => request<Task>(`/api/tasks/${id}`, { method: 'PUT', body: data }),
  remove: (id: string) => request<{ message: string }>(`/api/tasks/${id}`, { method: 'DELETE' }),
  addComment: (id: string, text: string) =>
    request<Task>(`/api/tasks/${id}/comments`, { method: 'POST', body: { text } }),
  removeComment: (id: string, commentId: string) =>
    request<Task>(`/api/tasks/${id}/comments/${commentId}`, { method: 'DELETE' }),
};

// ---------- Members ----------
export const membersApi = {
  list: () => request<Member[]>('/api/members'),
  create: (data: Pick<Member, 'name' | 'role' | 'email'>) =>
    request<Member>('/api/members', { method: 'POST', body: data }),
  update: (id: string, data: Partial<Pick<Member, 'name' | 'role' | 'email'>>) =>
    request<Member>(`/api/members/${id}`, { method: 'PUT', body: data }),
  remove: (id: string) => request<{ message: string }>(`/api/members/${id}`, { method: 'DELETE' }),
};

// ---------- Activity ----------
export const activityApi = {
  list: (projectId?: string, limit = 30) =>
    request<ActivityItem[]>(`/api/activity?limit=${limit}${projectId ? `&projectId=${projectId}` : ''}`),
};

// ---------- AI ----------
export const aiApi = {
  // الطلب ممكن ياخد من 5 لـ 30 ثانية (والباك بيعيد المحاولة لحد 3 مرات) فبنديه وقت أطول
  generateSprint: (projectId: string, goal: string, count: number, signal?: AbortSignal) =>
    request<GenerateResult>('/api/ai/generate-sprint', {
      method: 'POST',
      body: { projectId, goal, count, lang: getLang() },
      timeoutMs: 120000,
      signal,
    }),
  subtasks: (taskId: string) =>
    request<Task>(`/api/ai/tasks/${taskId}/subtasks`, { method: 'POST', body: { lang: getLang() }, timeoutMs: 60000 }),
  regenerate: (taskId: string) =>
    request<Task>(`/api/ai/tasks/${taskId}/regenerate`, { method: 'POST', body: { lang: getLang() }, timeoutMs: 60000 }),
  autoAssign: (projectId: string) =>
    request<{ assigned: number; tasks: Task[] }>(`/api/ai/projects/${projectId}/auto-assign`, { method: 'POST' }),
  standup: (projectId: string) =>
    request<{ summary: string; source: 'ai' | 'fallback' }>(`/api/ai/projects/${projectId}/standup`, {
      method: 'POST',
      body: { lang: getLang() },
      timeoutMs: 60000,
    }),
  chat: (message: string, history: ChatMessage[], projectId?: string) =>
    request<{ reply: string; source: 'ai' | 'fallback' }>('/api/ai/chat', {
      method: 'POST',
      body: { message, history, projectId, lang: getLang() },
      timeoutMs: 60000,
    }),
};

export type { TaskStatus, Priority };
