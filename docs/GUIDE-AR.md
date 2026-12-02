# دليل المشروع

## 1) الفرونت اند عمل إيه (مطابق لطلب صاحبك)

| الصفحة | المسار | بتكلّم |
|---|---|---|
| تسجيل الدخول / إنشاء حساب | `/login` و `/register` | `POST /api/auth/login`, `POST /api/auth/register` |
| المشاريع (Dashboard) | `/` | `GET/POST/PUT/DELETE /api/projects` |
| اللوحة (Board) | `/projects/:id` | `GET /api/tasks/:projectId`، `POST /api/tasks`، `PUT /api/tasks/:id`، `DELETE /api/tasks/:id` |
| توليد مهام بالـ AI | نافذة جوه اللوحة | `POST /api/ai/generate-sprint` |
| الفريق (Team) | `/team` | `GET/POST/PUT/DELETE /api/members` + `PUT /api/tasks/:id` للتعيين |
| Navbar | كل الصفحات | لوجو + Projects + Team + Logout |

- الأعمدة: To Do = `Pending` ، In Progress = `In Progress` ، Done = `Completed` (متظبطة في `src/types.ts`).
- نقل المهمة: أزرار على الكارت **أو** سحب وإفلات (Bonus).
- AI: Loading بعداد ثواني، رسالة خطأ واضحة + زرار Try again، وزرار إلغاء. لو الباك رجّع `source: "fallback"` بيظهر تنبيه إن دي مهام احتياطية.
- الداتا بتتحدّث فوراً على الشاشة وبترجع لو السيرفر رفض (Optimistic update).

## 2) إزاي الفرونت مربوط بالباك

- عنوان الباك في `frontend/.env` → `VITE_API_URL=http://localhost:5000`.
- كل الطلبات في ملفين بس: `src/api/client.ts` (fetch + التوكن + الأخطاء) و `src/api/services.ts` (كل الـ endpoints).
- CORS مفعّل في الباك فمفيش إعداد زيادة (ولو عايز تقفله على دومين معين حط `CORS_ORIGIN` في `.env`).
- التحديث اللحظي بيشتغل بـ WebSockets (Socket.io) على نفس بورت الـ API، وبيظهر على البورد علامة خضرا "مباشر".
- بعد الدخول التوكن بيتخزن (localStorage لو "Keep me logged in"، وإلا sessionStorage) وبيتبعت تلقائي في Header `Authorization: Bearer ...`. لو رجع 401 المستخدم بيتخرّج تلقائي.

### التغييرات اللي عملتها في الباك اند (إضافات بس)
1. ملفات جديدة: `models/User.js`, `routes/auth.js`, `middleware/auth.js`.
2. في `server.js`: أضفت `/api/health` و `/api/auth` وسطر `app.use('/api', requireAuth)` — كل الـ API التانية بقت محمية بالتوكن.
3. `GEMINI_MODEL` اختياري في `.env` (الافتراضي نفس اللي كتبه صاحبك).
4. حزم جديدة: `bcryptjs` و `jsonwebtoken`، ومتغير `JWT_SECRET` في `.env`.

> لو صاحبك عايز يجرّب الـ API بـ Postman بدون تسجيل دخول، يمسح سطر `app.use('/api', requireAuth)` مؤقتاً.
> قبل ما ترفع على GitHub: الـ branch الخاص بيك، وبلاش ترفع `.env` أبداً.

## 3) تنبيه أمان مهم

باسورد MongoDB ومفتاح Gemini اللي اتبعتوا في الشات بقوا مكشوفين. **غيّرهم**:
- MongoDB Atlas → Database Access → Edit user → Edit Password.
- Gemini: Google AI Studio → API keys → أنشئ مفتاح جديد واحذف القديم.
وحط القيم الجديدة في `backend/.env` بس (ملف `.env.example` فيه أماكن فاضية).
ولو عايز تتأكد إن الاتصال شغال: Atlas → Network Access لازم يكون فيه IP بتاعك (أو 0.0.0.0/0 للتجربة بس).

## 4) شرح كلام صاحبك

- **تجهيز Node و npm**: Node.js بيشغّل JavaScript برا المتصفح (الباك اند شغال بيه)، و npm مدير الحزم بيحمّل المكتبات (`npm install`). اتأكد: `node -v` و `npm -v`.
- **حساب MongoDB Atlas وربطه بالسيرفر**: Atlas هي قاعدة البيانات على الإنترنت (مجانية). بتعمل Cluster وUser، وبتاخد رابط الاتصال وتحطه في `MONGO_URI` جوه `.env`. دي اتعملت فعلاً.
- **المشاريع/المهام/الأعضاء: إضافة وعرض وتعديل وحذف**: دي CRUD (Create/Read/Update/Delete) — ومتعملة كلها في الباك، والفرونت دلوقتي بيستخدمها.
- **ربط المهمة بعضو**: كل مهمة فيها حقل `assignedTo` فيه id العضو. بتعينه من قايمة على كارت المهمة أو من زرار Assign task في صفحة الفريق.
- **توليد المهام بـ Gemini حقيقي (مع خطة احتياطية)**: الباك بيبعت الـ Goal لـ Gemini ويحاول 3 مرات؛ لو فشل بيحط مهام جاهزة بدلها ويرد بـ `source: "fallback"`.
- **تغيير باسورد الداتابيز**: ده بالظبط التنبيه الأمني فوق.
- **رفع الباك اند وAPI.md على GitHub**: خلص — وده اللي في الصورة.
- **Auth (تسجيل ودخول + JWT)**: JWT هو "تذكرة" نصية بيديها السيرفر بعد الدخول، والفرونت بيبعتها مع كل طلب عشان السيرفر يعرف مين اللي بيطلب. اتعمل في الباك والفرونت.
- **Docker Compose**: ملف بيشغّل الباك (وقاعدة بيانات لو عايز) بأمر واحد `docker compose up` على أي جهاز. لسه محتاج يتعمل.
- **اختبارات Jest**: كود بيجرّب الـ API تلقائي ويتأكد إنه شغال (مثلاً إن إضافة مشروع بترجع 201). لسه محتاج يتعمل.
- **التوثيق (User Stories و Acceptance Criteria)**: User Story جملة بالشكل "كمستخدم أريد ... عشان ..."، و Acceptance Criteria شروط قبول الميزة (مثلاً: "لو الباسورد غلط تظهر رسالة"). دي وثيقة مش كود.
- **اللي فاضل**: Docker Compose + Jest + التوثيق (الفرونت والـ Auth خلصوا).

## 5) حل المشاكل

| المشكلة | الحل |
|---|---|
| "Can't reach the server at http://localhost:5000" | الباك مش شغال، شغّله (`npm run dev` في `backend`) |
| خطأ "secret or private key must be provided" أو 401 دايماً | ضيف `JWT_SECRET` في `backend/.env` وأعد تشغيل الباك |
| MongoDB Connection Error | راجع `MONGO_URI` والباسورد، وIP في Network Access |
| التوليد بالـ AI بيرجع مهام احتياطية | راجع `GEMINI_API_KEY` أو جرّب `GEMINI_MODEL` تاني |
| غيّرت `.env` في الفرونت ومفيش تغيير | أعد تشغيل `npm run dev` |
