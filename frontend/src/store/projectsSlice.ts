import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { projectsApi, type ProjectInput } from '../api/services';
import type { Project } from '../types';
import { resetAll } from './actions';

import { t } from '../i18n';
interface ProjectsState {
  items: Project[];
  loaded: boolean;
  error: string;
}

const initialState: ProjectsState = { items: [], loaded: false, error: '' };

export const fetchProjects = createAsyncThunk('projects/fetch', () => projectsApi.list());
export const createProject = createAsyncThunk('projects/create', (data: ProjectInput) => projectsApi.create(data));
export const updateProject = createAsyncThunk(
  'projects/update',
  ({ id, data }: { id: string; data: Partial<ProjectInput> }) => projectsApi.update(id, data),
);
export const deleteProject = createAsyncThunk('projects/delete', async (id: string) => {
  await projectsApi.remove(id);
  return id;
});

const slice = createSlice({
  name: 'projects',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(resetAll, () => initialState)
      .addCase(fetchProjects.fulfilled, (s, a) => {
        s.items = a.payload;
        s.loaded = true;
        s.error = '';
      })
      .addCase(fetchProjects.rejected, (s, a) => {
        s.error = a.error.message ?? t('Could not load projects');
      })
      .addCase(createProject.fulfilled, (s, a) => {
        s.items.unshift(a.payload);
      })
      .addCase(updateProject.fulfilled, (s, a) => {
        s.items = s.items.map((p) => (p._id === a.payload._id ? a.payload : p));
      })
      .addCase(deleteProject.fulfilled, (s, a) => {
        s.items = s.items.filter((p) => p._id !== a.payload);
      });
  },
});

export default slice.reducer;
