// القيم المسموحة للحالة (بنفس الحروف بالظبط زي ما الباك اند بيطلب)
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';
export type Priority = 'Low' | 'Medium' | 'High';

export const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'Pending', label: 'To Do' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Completed', label: 'Done' },
];

export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];
export const POINTS = [0, 1, 2, 3, 5, 8, 13];

export interface Project {
  _id: string;
  name: string;
  goal: string;
  sprintStart: string | null;
  sprintEnd: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Subtask {
  _id: string;
  title: string;
  done: boolean;
}

export interface TaskComment {
  _id: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface Task {
  _id: string;
  projectId: string;
  title: string;
  description: string;
  userStory: string;
  acceptanceCriteria: string[];
  priority: Priority;
  storyPoints: number;
  labels: string[];
  suggestedRole: string;
  dueDate: string | null;
  completedAt: string | null;
  status: TaskStatus;
  assignedTo: string | null;
  subtasks: Subtask[];
  comments: TaskComment[];
  createdAt: string;
  updatedAt: string;
}

export type TaskPatch = Partial<
  Pick<
    Task,
    | 'title'
    | 'description'
    | 'userStory'
    | 'acceptanceCriteria'
    | 'priority'
    | 'storyPoints'
    | 'labels'
    | 'dueDate'
    | 'status'
    | 'assignedTo'
    | 'subtasks'
  >
>;

export interface Member {
  _id: string;
  name: string;
  role: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  _id: string;
  projectId: string;
  actorName: string;
  type: string;
  /** كود الحدث، بيتترجم في الفرونت. message نسخة إنجليزي احتياطية */
  code?: string;
  data?: Record<string, string | number>;
  message: string;
  createdAt: string;
}

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Session {
  token: string;
  user: AuthUser;
}

export interface GenerateResult {
  message: string;
  source: 'ai' | 'fallback';
  tasks: Task[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}
