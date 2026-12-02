import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { membersApi } from '../api/services';
import type { Member } from '../types';
import { resetAll } from './actions';

import { t } from '../i18n';
interface MembersState {
  items: Member[];
  loaded: boolean;
  error: string;
}

const initialState: MembersState = { items: [], loaded: false, error: '' };
type MemberInput = Pick<Member, 'name' | 'role' | 'email'>;

export const fetchMembers = createAsyncThunk('members/fetch', () => membersApi.list());
export const createMember = createAsyncThunk('members/create', (data: MemberInput) => membersApi.create(data));
export const updateMember = createAsyncThunk('members/update', ({ id, data }: { id: string; data: MemberInput }) =>
  membersApi.update(id, data),
);
export const deleteMember = createAsyncThunk('members/delete', async (id: string) => {
  await membersApi.remove(id);
  return id;
});

const slice = createSlice({
  name: 'members',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(resetAll, () => initialState)
      .addCase(fetchMembers.fulfilled, (s, a) => {
        s.items = a.payload;
        s.loaded = true;
        s.error = '';
      })
      .addCase(fetchMembers.rejected, (s, a) => {
        s.error = a.error.message ?? t('Could not load the team');
      })
      .addCase(createMember.fulfilled, (s, a) => {
        s.items.unshift(a.payload);
      })
      .addCase(updateMember.fulfilled, (s, a) => {
        s.items = s.items.map((m) => (m._id === a.payload._id ? a.payload : m));
      })
      .addCase(deleteMember.fulfilled, (s, a) => {
        s.items = s.items.filter((m) => m._id !== a.payload);
      });
  },
});

export default slice.reducer;
