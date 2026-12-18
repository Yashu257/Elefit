# EleFit Challenge Portal (`challenges.theelefit.com`)

Production React + TypeScript + Vite web portal and companion Node.js API service for **EleFit Thunder Challenge — Fall 2026**, architected for future EleFit challenges, Firebase Authentication, and Cloud Firestore Security Rules.

## Architecture

- **Frontend (`src/`)**: React 19, TypeScript, Tailwind CSS v4, React Router v7, Recharts, Firebase Auth SDK.
  - `/` — Challenge Overview (Hero, KPIs, Completion Ring, Community Achievements, Leaderboard Preview)
  - `/leaderboard` — Published Leaderboard (App Accumulated Points & Infographic Single Scoring)
  - `/scoring` — 50/30/20 Scoring Methodology + Interactive Calculator + Worked Records
  - `/login` — Unified Firebase Authentication Sign-In & Password Reset
  - `/my-results` — Private owner-only Participant Results
  - `/feedback` — Challenge & App Feedback submission
  - `/admin` — Admin-only Governance Console (Verification, Cohort Analytics, Feedback Analytics, Published Results)
- **Backend API (`server/`)**: Lightweight Node.js API serving public published endpoints (`/api/health`, `/api/challenge/overview`, `/api/challenge/published-leaderboard`, `/api/challenge/scoring`). Feedback is written directly to Firestore `challengeFeedback` (signed-in users create, admins read).
- **Security**: All personal emails, raw Firebase UIDs, and private Firebase Storage scan URLs are stripped from the repository dataset. Reference Firestore Security Rules are included in `firestore.rules`.

## Local Development

```bash
# 1. Install frontend dependencies and start Vite dev server
npm install
npm run dev

# 2. (Optional) Start backend API in a second terminal
cd server && npm start
```

## Deploy Frontend & Backend on Render

### Option A — One-Click Blueprint (`render.yaml`, Recommended)
1. Open [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
2. Connect your GitHub repository (`Yashu257/Elefit`).
3. Render automatically detects `render.yaml` and creates both services:
   - **`elefit-challenge-api`** (Node.js Web Service, `rootDir: server`, health check `/api/health`)
   - **`elefit-challenge-portal`** (Static Site, builds `dist/`, SPA rewrite `/* -> /index.html`)
4. In **`elefit-challenge-portal`** → **Environment**, add your Firebase Web SDK variables (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`) to activate live Firebase Authentication.

### Option B — Manual Render Setup
- **Backend Web Service**:
  - Root Directory: `server`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Health Check Path: `/api/health`
- **Frontend Static Site**:
  - Root Directory: *(leave blank / repo root)*
  - Build Command: `npm ci && npm run build`
  - Publish Directory: `dist`
  - Redirects/Rewrites: Source `/*` → Destination `/index.html` → Action `Rewrite`
  - Environment Variable: `VITE_API_BASE_URL=https://<your-api-service>.onrender.com`
