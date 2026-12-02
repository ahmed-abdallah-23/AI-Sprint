import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import type { AppDispatch, RootState } from './index';
import type { Task } from '../types';

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

const EMPTY: Task[] = [];
export const selectProjectTasks = (projectId: string) => (s: RootState) => s.tasks.byProject[projectId] ?? EMPTY;
