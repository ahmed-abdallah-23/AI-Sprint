# AI Sprint — Agile Project Management & Task Automator

A collaborative tool for development teams. You describe a project goal and the AI turns it into user stories with acceptance criteria, then your team runs the sprint on a drag-and-drop board.

**Stack:** React + TypeScript · Bootstrap 5 (react-bootstrap) · Redux Toolkit · Node.js + Express · MongoDB · Google Gemini · Docker

## Prerequisites & Dependencies

- Node.js 18+ and npm
- MongoDB (local, Docker, or Atlas)
- Google Gemini API key
- Docker (optional)

**Main frontend libraries:** react, typescript, react-bootstrap, bootstrap, @reduxjs/toolkit, socket.io-client
**Main backend libraries:** express, mongoose, jsonwebtoken, socket.io, @google/generative-ai

## Initiative requirements → where they live

| Requirement                                                   | Where                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React + TypeScript, type-safe components                      | `frontend/src/**/*.tsx`, `types.ts`, `strict` mode                                                                                                                                                                                                                     |
| Bootstrap, mobile-first responsive grid                       | `main.tsx` imports Bootstrap; `row` / `col-*` grids on every page                                                                                                                                                                                                      |
| Advanced components: Modals, Navbar                           | `components/Modal.tsx` (react-bootstrap Modal), `components/Navbar.tsx` (collapsing Navbar), Dropdown menu                                                                                                                                                             |
| Prompt engineering: goal → user stories + acceptance criteria | `backend/routes/ai.js` → `/api/ai/generate-sprint` (context-aware: project, team roles, existing tasks)                                                                                                                                                                |
| Redux Toolkit, real-time task updates for the team            | `frontend/src/store/*` (projects / tasks / members slices) + **WebSockets (Socket.io)**: `backend/utils/realtime.js` pushes every change, `frontend/src/hooks/useRealtime.ts` refreshes the Redux store. `hooks/usePolling.ts` stays as a fallback if the socket drops |
| Node + Express REST API storing tasks in MongoDB              | `backend/routes/*`, `backend/models/*`                                                                                                                                                                                                                                 |
| Docker                                                        | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`                                                                                                                                                                                                      |

## Features

- **AI sprint generation**: you choose how many tasks (3–20, slider + presets), each with a user story, 3–4 acceptance criteria, priority, story points, labels and a suggested role. If Gemini is unavailable, template tasks are added so the app never blocks.
- **Auto-assign by role**: tasks go to the least-busy member whose role matches (also available as a button for unassigned tasks).
- **Kanban board**: drag and drop, filters (search / priority / assignee), due dates, subtasks, comments, activity feed.
- **AI helpers**: break a task into subtasks, rewrite a task's story, daily stand-up summary, floating Sprint Assistant chat that knows the open project.
- **Insights**: dashboard stats, burndown chart (needs sprint dates), status and workload charts.
- **Export**: CSV, or Print → Save as PDF.
- **Black / white / gold theme** with a dark/light toggle.
- **English and Arabic** with full RTL layout. The language button is in the navbar, on the landing page and on the login page (and in Profile). The choice is remembered, and the AI writes tasks, stories and summaries in the selected language.
- **Per-user data**: every project, member and task belongs to the signed-in account.

## Real-time updates (WebSockets)

- The server (`backend/utils/realtime.js`) runs Socket.io on the same port as the REST API. A client connects with the same JWT; everyone signed into the same account (the whole team) joins one room.
- A single Express middleware broadcasts after **every successful write** (tasks, projects, members, and the AI endpoints that create or change tasks), so no route can forget to notify.
- The tab that made the change is skipped (it already has the data); other tabs and teammates refresh the Redux store within ~0.3 s. Bursts (e.g. the AI creating 10 tasks) are merged into one refresh.
- The board shows a green **Live** badge while connected. If the socket drops, polling speeds back up (8 s) and the app catches up automatically when it reconnects.
- Other accounts never receive your events.
- Test: `cd backend && npm test` (real Express + Socket.io: auth, isolation, skip-origin, error responses).
- Optional: `CORS_ORIGIN=http://localhost:8080,https://your-domain` restricts allowed origins for REST and WebSocket (empty = allow all, fine for local dev).

## Languages (English / العربية)

- Translations live in `frontend/src/i18n/`: the English text itself is the key (`t('Save changes')`), and `ar.ts` holds the Arabic version. Plurals use `tn(one, other, n)` (Arabic has 6 plural forms).
- A missing translation falls back to English, and in dev mode the browser console logs `[i18n-missing]`.
- Arabic switches Bootstrap to its RTL build and flips icons, sliders and the date arrow. Numbers stay Latin (2026) so they match the rest of the UI.
- The backend receives `lang` with every AI request (sprint, subtasks, rewrite, stand-up, assistant) and returns Arabic text; activity-feed entries are stored with a code so each viewer sees them in their own language. Team roles can be written in either language (for example "مطور واجهات" is matched as a frontend role).

## Run locally

```bash
# 1) Backend
cd backend
cp .env.example .env      # fill MONGO_URI, JWT_SECRET, GEMINI_API_KEY
npm install
npm start                 # http://localhost:5000

# 2) Frontend (another terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173
```

## Run with Docker

```bash
cp .env.example .env      # set JWT_SECRET and GEMINI_API_KEY
docker compose up --build
```

- App: http://localhost:8080
- API health: http://localhost:5000/api/health
- Uses a local MongoDB container by default. To use Atlas, set `MONGO_URI` in `.env`.

## API (all routes except `/api/auth/*` and `/api/health` need `Authorization: Bearer <token>`)

| Area     | Routes                                                                                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth     | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`                                                                                                                                                       |
| Projects | `GET/POST /api/projects`, `GET/PUT/DELETE /api/projects/:id`                                                                                                                                                                |
| Tasks    | `GET /api/tasks` (all), `GET /api/tasks/:projectId`, `POST /api/tasks`, `PUT/DELETE /api/tasks/:id`, `POST /api/tasks/:id/comments`                                                                                         |
| Members  | `GET/POST /api/members`, `PUT/DELETE /api/members/:id`                                                                                                                                                                      |
| Activity | `GET /api/activity?projectId=`                                                                                                                                                                                              |
| AI       | `POST /api/ai/generate-sprint` (`{ projectId, goal, count }`, count 3–20), `/api/ai/tasks/:id/subtasks`, `/api/ai/tasks/:id/regenerate`, `/api/ai/projects/:id/auto-assign`, `/api/ai/projects/:id/standup`, `/api/ai/chat` |

## Suggested demo flow

1. Create an account, add 3–4 team members with roles on the **Team** page.
2. Create a project with a goal and sprint dates.
3. **Generate with AI**: show the stories and acceptance criteria, and how tasks were assigned by role.
4. Open a task: break it down with AI, add a comment, rewrite it.
5. Drag tasks across the board; open **Insights** for the burndown.
6. Ask the floating assistant "What is left in this sprint?", then export CSV.
7. Show `docker compose up`.

## Documentation

- [Project Documentation (PDF)](docs/AI-Sprint-Final-Documentation.pdf)
- [Presentation (PPTX)](docs/AI-Sprint-Presentation.pptx)
- [API Integration](docs/API-Integration.md)
- [System Analysis and Design](docs/AI-Sprint-System-Analysis-and-Design.docx)
- [Setup Guide (PDF)](docs/AI-Sprint-Setup-Guide.pdf)

**Live demo:** https://ai-sprint-nine.vercel.app

## UI/UX Design

The interface was designed directly in code (no Figma file) using Bootstrap 5 with a black / white / gold theme, a dark/light toggle, and full English/Arabic (RTL) support.

| Landing                                    | Projects                                  |
| ------------------------------------------ | ----------------------------------------- |
| ![Landing](design/screenshots/landing.png) | ![Projects](design/screenshots/board.png) |

| Dashboard                                      | Team                                     |
| ---------------------------------------------- | ---------------------------------------- |
| ![Dashboard](design/screenshots/dashboard.png) | ![Team](design/screenshots/insights.png) |
