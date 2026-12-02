import { configureStore } from '@reduxjs/toolkit';
import membersReducer from './membersSlice';
import projectsReducer from './projectsSlice';
import tasksReducer from './tasksSlice';

export const store = configureStore({
  reducer: {
    projects: projectsReducer,
    tasks: tasksReducer,
    members: membersReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
