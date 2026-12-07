# API Integration

AI Sprint is a React + TypeScript frontend talking to a Node.js/Express REST API (MongoDB) and an AI layer (Google Gemini), with Socket.io for real-time updates.

## 1. APIs used

| API                         | Purpose                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------- |
| Internal REST API (Express) | Auth, projects, tasks, members, activity                                                             |
| Google Gemini API           | Generates user stories, subtasks, stand-up summaries and chat answers (called only from the backend) |
| Socket.io                   | Real-time team updates                                                                               |

Base URL (local): `http://localhost:5000`
Production frontend: https://ai-sprint-nine.vercel.app

## 2. Authentication

All routes except `/api/auth/*` and `/api/health` require:

```
Authorization: Bearer <token>
Content-Type: application/json
```

| Route                     | Body                        | Response              |
| ------------------------- | --------------------------- | --------------------- |
| `POST /api/auth/register` | `{ name, email, password }` | `201 { token, user }` |
| `POST /api/auth/login`    | `{ email, password }`       | `200 { token, user }` |
| `GET /api/auth/me`        | none                        | current user          |

Missing or expired token returns `401 { message }`.

## 3. Endpoints

| Area     | Routes                                                                                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projects | `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`                                                                                                                                              |
| Tasks    | `GET /api/tasks`, `GET /api/tasks/:projectId`, `POST /api/tasks`, `PUT/DELETE /api/tasks/:id`, `POST /api/tasks/:id/comments`                                                                             |
| Members  | `GET/POST /api/members`, `PUT/DELETE /api/members/:id`                                                                                                                                                    |
| Activity | `GET /api/activity?projectId=`                                                                                                                                                                            |
| AI       | `POST /api/ai/generate-sprint`, `POST /api/ai/tasks/:id/subtasks`, `POST /api/ai/tasks/:id/regenerate`, `POST /api/ai/projects/:id/auto-assign`, `POST /api/ai/projects/:id/standup`, `POST /api/ai/chat` |

Task `status` values: `Pending` (To Do), `In Progress`, `Completed` (Done).

## 4. Examples

**Generate a sprint**

Request:

```json
POST /api/ai/generate-sprint
{ "projectId": "64f...", "goal": "Online bookstore", "count": 8 }
```

Response (`201`):

```json
{
  "message": "...",
  "source": "ai",
  "tasks": [{ "_id": "...", "title": "...", "status": "Pending" }]
}
```

`source` is `"ai"` when Gemini answered and `"fallback"` when template tasks were used. The request can take 5-30 seconds, so the UI shows a loading state.

**Update a task (move to a column)**

```json
PUT /api/tasks/64f...
{ "status": "In Progress" }
```

**Errors:** returned as JSON with `message` or `error`.

## 5. How the frontend connects

- **HTTP client:** the native `fetch` API, wrapped in a single `request<T>()` helper in `frontend/src/api/` (no Axios).
- **Base URL:** `VITE_API_URL` from the environment, defaulting to `http://localhost:5000`.
- **Authentication:** the JWT is read from local storage and attached to every request as `Authorization: Bearer <token>` (except login and register).
- **Auto logout:** a `401` response triggers a global handler that signs the user out.
- **Timeout:** every request is aborted after 20 seconds by default.
- **Error handling:** failed requests throw an `ApiError` carrying the HTTP status and the server's `message` (translated to the selected language). Network failures and timeouts get their own friendly messages.
- **Real-time:** the current Socket.io id is sent as the `X-Socket-Id` header so the server does not notify the tab that made the change.
- **State:** Redux Toolkit slices (projects / tasks / members) call `request()` and hold the data; AI calls show a loading state.

## 6. Real-time (Socket.io)

```js
const socket = io(API_URL, { auth: { token } });
socket.on("sync", ({ scope }) => {
  /* refetch the matching resource */
});
```

The server emits `sync` with `scope` of `tasks`, `projects`, `members` or `activity` after any successful write by a teammate on the same account. Send `X-Socket-Id: <socket.id>` on REST calls so you are not notified of your own changes. If the socket drops, the app falls back to polling.
