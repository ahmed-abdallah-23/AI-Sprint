import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { tasksApi, type TaskInput } from '../api/services';
import type { Task, TaskPatch } from '../types';
import { resetAll } from './actions';
import { deleteProject } from './projectsSlice';
import type { RootState } from './index';

import { t } from '../i18n';
interface TasksState {
  byProject: Record<string, Task[]>;
  /** عدد التعديلات اللي لسه ماتأكدتش من السيرفر (الـ polling بيستناها) */
  pending: number;
}

const initialState: TasksState = { byProject: {}, pending: 0 };

function upsert(state: TasksState, task: Task) {
  const list = state.byProject[task.projectId] ?? [];
  const i = list.findIndex((t) => t._id === task._id);
  if (i >= 0) list[i] = task;
  else list.push(task);
  state.byProject[task.projectId] = list;
}

function findTask(state: TasksState, id: string): Task | undefined {
  for (const list of Object.values(state.byProject)) {
    const t = list.find((x) => x._id === id);
    if (t) return t;
  }
  return undefined;
}

export const fetchProjectTasks = createAsyncThunk('tasks/fetchProject', async (projectId: string) => ({
  projectId,
  tasks: await tasksApi.listByProject(projectId),
}));

export const fetchAllTasks = createAsyncThunk('tasks/fetchAll', () => tasksApi.listAll());

export const createTask = createAsyncThunk('tasks/create', (data: TaskInput) => tasksApi.create(data));

// تعديل متفائل: الشاشة بتتغير فوراً، ولو السيرفر رفض بنرجّع المهمة زي ما كانت
export const updateTask = createAsyncThunk<
  Task,
  { id: string; patch: TaskPatch },
  { state: RootState; rejectValue: { message: string; original?: Task } }
>('tasks/update', async ({ id, patch }, { getState, rejectWithValue }) => {
  const original = findTask(getState().tasks, id);
  try {
    return await tasksApi.update(id, patch);
  } catch (err) {
    return rejectWithValue({ message: err instanceof Error ? err.message : t('Could not update the task'), original });
  }
});

export const deleteTask = createAsyncThunk('tasks/delete', async (task: Task) => {
  await tasksApi.remove(task._id);
  return task;
});

export const addComment = createAsyncThunk('tasks/addComment', ({ id, text }: { id: string; text: string }) =>
  tasksApi.addComment(id, text),
);

export const removeComment = createAsyncThunk(
  'tasks/removeComment',
  ({ id, commentId }: { id: string; commentId: string }) => tasksApi.removeComment(id, commentId),
);

const slice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    /** مهام جديدة جاية من الـ AI */
    tasksAdded(state, a: PayloadAction<Task[]>) {
      a.payload.forEach((t) => upsert(state, t));
    },
    /** استبدال مهمة بنسخة جديدة من السيرفر (AI subtasks, regenerate...) */
    taskReplaced(state, a: PayloadAction<Task>) {
      upsert(state, a.payload);
    },
    projectTasksReplaced(state, a: PayloadAction<{ projectId: string; tasks: Task[] }>) {
      state.byProject[a.payload.projectId] = a.payload.tasks;
    },
  },
  extraReducers: (b) => {
    b.addCase(resetAll, () => initialState)
      .addCase(deleteProject.fulfilled, (s, a) => {
        delete s.byProject[a.payload];
      })
      .addCase(fetchProjectTasks.fulfilled, (s, a) => {
        if (s.pending > 0) return; // فيه تعديل شغال، الـ polling الجاي هيجيب النسخة الصح
        s.byProject[a.payload.projectId] = a.payload.tasks;
      })
      .addCase(fetchAllTasks.fulfilled, (s, a) => {
        if (s.pending > 0) return;
        const grouped: Record<string, Task[]> = {};
        for (const t of a.payload) (grouped[t.projectId] ??= []).push(t);
        // مشاريع من غير مهام لازم تفضل موجودة كـ []
        for (const id of Object.keys(s.byProject)) grouped[id] ??= [];
        s.byProject = grouped;
      })
      .addCase(createTask.fulfilled, (s, a) => upsert(s, a.payload))
      .addCase(updateTask.pending, (s, a) => {
        s.pending += 1;
        const t = findTask(s, a.meta.arg.id);
        if (t) Object.assign(t, a.meta.arg.patch);
      })
      .addCase(updateTask.fulfilled, (s, a) => {
        s.pending = Math.max(0, s.pending - 1);
        upsert(s, a.payload);
      })
      .addCase(updateTask.rejected, (s, a) => {
        s.pending = Math.max(0, s.pending - 1);
        if (a.payload?.original) upsert(s, a.payload.original);
      })
      .addCase(deleteTask.fulfilled, (s, a) => {
        const list = s.byProject[a.payload.projectId];
        if (list) s.byProject[a.payload.projectId] = list.filter((t) => t._id !== a.payload._id);
      })
      .addCase(addComment.fulfilled, (s, a) => upsert(s, a.payload))
      .addCase(removeComment.fulfilled, (s, a) => upsert(s, a.payload));
  },
});

export const { tasksAdded, taskReplaced, projectTasksReplaced } = slice.actions;
export default slice.reducer;
