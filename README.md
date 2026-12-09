# MeetMind – AI Meeting Assistant (MERN)

Production-minded full-stack meeting assistant adapted to the **MERN** stack (MongoDB, Express, React, Node.js).

## Core capabilities

- Audio upload → mock / real speech-to-text
- Automatic meeting summary, decisions, risks
- Action-item extraction with **needs review** flags (never silently invents owners/dates)
- Dashboard, meeting library, status tracking
- Demo mode works **without** paid API keys or external MongoDB

## Stack

| Layer        | Choice                                      |
|-------------|---------------------------------------------|
| Frontend    | React 19 + TypeScript + Vite + Tailwind CSS |
| Backend     | Node.js + Express                           |
| Database    | MongoDB (in-memory via `mongodb-memory-server` in demo mode) |
| Auth        | JWT + bcrypt                                |
| File upload | Multer (local disk for demo)                |
| AI          | Provider adapters (mock by default)         |

## Quick start

Prerequisites: **Node.js 18+** and npm. Internet access is needed once, so `npm install` and the in-memory MongoDB can download what they need.

### Option A – one command (from the `meetmind/` folder)

```bash
npm run install:all     # installs root + backend + frontend dependencies
npm run dev             # starts API on :5000 and web app on :5173
```

### Option B – two terminals

```bash
# Terminal 1 – backend
cd backend
cp .env.example .env     # skip if .env already exists
npm install
npm run dev              # http://localhost:5000

# Terminal 2 – frontend
cd frontend
npm install
npm run dev              # http://localhost:5173
```

Open http://localhost:5173 → **Register** → **New meeting** → upload any audio file (or none).
Demo mode injects a sample transcript, summary and action items after a few seconds.

### How frontend and backend are linked

- The frontend calls `/api/...` (see `frontend/src/services/api.ts`).
- In development Vite proxies `/api` to `http://localhost:5000` (`frontend/vite.config.ts`), so there are no CORS problems.
- The JWT returned by login/register is stored in `localStorage` and sent as `Authorization: Bearer <token>`.
- For a separate production deployment, set `VITE_API_URL` in the frontend and add the site URL to `CORS_ORIGINS` in `backend/.env`.

### Database

- `MONGODB_URI` empty → in-memory MongoDB (data is lost when the backend stops).
- `MONGODB_URI=mongodb://127.0.0.1:27017/meetmind` (or an Atlas string) → persistent data.

### Health check

```bash
curl http://localhost:5000/api/health
```

## Demo vs production

- **Demo (`DEMO_MODE=true`)**: mock speech + mock LLM (and in-memory MongoDB when `MONGODB_URI` is empty). No keys required.
- **Production**: set `MONGODB_URI`, `SPEECH_PROVIDER` / `LLM_PROVIDER` and corresponding API keys. Implement the real provider adapters in `src/providers/`.

## Project layout

```
meetmind/
├── backend/
│   ├── src/
│   │   ├── config/         # env + DB
│   │   ├── models/         # User, Workspace, Meeting
│   │   ├── routes/         # auth, meetings
│   │   ├── middleware/     # JWT protect
│   │   ├── services/       # processing pipeline
│   │   ├── providers/      # speech + LLM adapters
│   │   └── server.js
│   ├── uploads/
│   └── .env.example
├── frontend/
│   └── src/
│       ├── pages/          # Login, Dashboard, NewMeeting, MeetingDetail
│       ├── components/     # Layout
│       └── services/api.ts
├── docs/                   # HTML documentation (to be expanded)
└── README.md
```

## Important behaviours (from original spec)

1. Uncertain owners / relative dates are marked **Needs review**.
2. Processing states are visible: draft → queued → transcribing → summarizing → extracting → completed / failed.
3. Workspace membership is enforced on every meeting route.
4. No secrets in source; use `.env`.

## Known limitations (MVP)

- Reminders / email integrations are scaffolded but not fully wired to a scheduler.
- Real speech/LLM providers need API keys and adapter code.
- In-memory DB is wiped when the backend process exits.
- No Playwright e2e suite yet (manual test path is documented above).

## Next steps

1. Add Bull/Redis (or similar) for durable background jobs.
2. Implement OpenAI / Deepgram / AssemblyAI providers behind the existing interfaces.
3. Expand the standalone HTML documentation site under `docs/`.
4. Add automated tests (Jest + Supertest, Vitest + Playwright).

---

Built as a faithful MERN adaptation of the MeetMind Claude Project Master Prompt (v1.0).
