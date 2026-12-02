import { createAction } from '@reduxjs/toolkit';

// بيتنده لما المستخدم يعمل Logout عشان كل الـ slices ترجع فاضية
export const resetAll = createAction('app/resetAll');
