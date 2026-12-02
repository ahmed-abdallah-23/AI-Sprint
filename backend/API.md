# AI-Sprint Backend API

Base URL (محلياً): http://localhost:5000
كل الطلبات والردود JSON. في الإرسال لازم Header: Content-Type: application/json

## Projects

| الوظيفة | الطلب | Body |
|---|---|---|
| إضافة مشروع | POST /api/projects | { "name": "...", "goal": "..." } |
| عرض كل المشاريع | GET /api/projects | بدون |
| تعديل مشروع | PUT /api/projects/:id | { "name": "..." } |
| حذف مشروع (ومهامه) | DELETE /api/projects/:id | بدون |

## Tasks

| الوظيفة | الطلب | Body |
|---|---|---|
| إضافة مهمة | POST /api/tasks | { "projectId": "...", "title": "...", "status": "Pending", "assignedTo": "memberId (اختياري)" } |
| عرض مهام مشروع | GET /api/tasks/:projectId | بدون |
| تعديل مهمة (نقل لعمود، تعيين عضو) | PUT /api/tasks/:id | { "status": "In Progress" } أو { "assignedTo": "memberId" } |
| حذف مهمة | DELETE /api/tasks/:id | بدون |

القيم المسموحة لـ status بس (بنفس الحروف):

| العمود | القيمة |
|---|---|
| To Do | Pending |
| In Progress | In Progress |
| Done | Completed |

## Members

| الوظيفة | الطلب | Body |
|---|---|---|
| إضافة عضو | POST /api/members | { "name": "...", "role": "...", "email": "..." } |
| عرض الأعضاء | GET /api/members | بدون |
| تعديل عضو | PUT /api/members/:id | { "role": "..." } |
| حذف عضو | DELETE /api/members/:id | بدون |

## AI

| الوظيفة | الطلب | Body |
|---|---|---|
| توليد مهام بالـ AI وحفظها | POST /api/ai/generate-sprint | { "projectId": "...", "goal": "..." } |

الرد: 201 ومعاه { message, source, tasks: [...] }
- source = "ai" لو Gemini اشتغل، و "fallback" لو استخدم مهام احتياطية.
- الطلب ممكن ياخد من 5 لـ 30 ثانية، فلازم الفرونت يعرض Loading.

## شكل البيانات

Project: { _id, name, goal, createdAt, updatedAt }
Task: { _id, projectId, title, status, assignedTo, createdAt, updatedAt }
Member: { _id, name, role, email, createdAt, updatedAt }

## ملاحظات

- الـ id (_id) دايماً 24 حرف.
- الأخطاء بترجع JSON فيه message أو error.
- ملف .env مش في الريبو. كل واحد يعمل واحد على جهازه فيه MONGO_URI و PORT و GEMINI_API_KEY.

## Auth (JWT)

| الوظيفة | الطلب | Body |
|---|---|---|
| تسجيل حساب | POST /api/auth/register | { "name": "...", "email": "...", "password": "6+ chars" } |
| تسجيل دخول | POST /api/auth/login | { "email": "...", "password": "..." } |
| بيانات المستخدم الحالي | GET /api/auth/me | بدون (محتاج Header) |

الرد من register/login: 201/200 ومعاه `{ token, user: { _id, name, email } }`.

**بعد كده كل الطلبات التانية (projects / tasks / members / ai) لازم يتبعت معاها Header:**

```
Authorization: Bearer <token>
```

لو التوكن ناقص أو منتهي بيرجع 401 `{ message }`. فحص السيرفر بدون تسجيل دخول: GET /api/health
متغيرات .env الجديدة: JWT_SECRET (إجباري) و JWT_EXPIRES_IN (اختياري، الافتراضي 7d).


## Real-time (Socket.io)

Connect to the API origin with `io(API_URL, { auth: { token: <JWT> } })`. The server emits `sync` with `{ scope: 'tasks' | 'projects' | 'members' | 'activity', at }` after any successful POST/PUT/DELETE by someone on the same account. Send the header `X-Socket-Id: <socket.id>` on REST calls to avoid being notified of your own changes. Refetch the matching REST resource when you receive an event.
