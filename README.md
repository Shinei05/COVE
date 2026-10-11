# Cove — Personal Productivity & Workspace Suite

**Cove** is an all-in-one personal workspace and productivity application designed to seamlessly unify task management, scheduling, note-taking, bookmarks, and document organization into a single, cohesive dashboard.

---

## ✨ Features

### 📅 Calendar & Event Scheduling
- **Multi-Source Calendars:** Create, color-code, and toggle multiple calendar sources (e.g., Work, Personal, Side Projects).
- **Flexible Views:** Switch between Day, Week, Month, and Agenda views with timezone awareness.
- **Bi-directional Sync:** Link Kanban cards directly to calendar events with automated two-way updates for titles and due dates.

### 📋 Kanban Boards & Task Management
- **Custom Workflow Columns:** Create, reorder, and customize board columns.
- **Card Sorting & Midpoint Positioning:** Smooth drag-and-drop ordering with precision position calculations.
- **Labels & Priority:** Organize tasks with color-coded labels, checklists, and due dates.

### 📝 Notes & Checklists
- **Dual Note Types:** Rich document notes (`doc`) and interactive checklist notes (`checklist`).
- **Folders & Pinning:** Organize notes into custom folders and pin high-priority notes for instant access.
- **Privacy & Security:** Lock sensitive notes with individual passcodes (bcrypt-hashed with zero plaintext exposure).

### 🔖 Bookmarks & Quick Links
- **Grouped Web Links:** Save and categorize links into custom bookmark groups with title and URL metadata.
- **Quick Launch:** Access frequently used resources directly from your workspace and dashboard.

### 📚 Library & Shelves
- **Organized Document Shelves:** Categorize reading materials, references, and documents with shelf-based filing and tags.

### 🔐 Authentication & User Preferences
- **Secure JWT Auth:** Full token-based authentication with bcrypt password encryption.
- **Personalized Settings:** Customize time zones, week-start preferences (Sunday/Monday), profile details, and security settings.

---

## 🛠️ Architecture & Tech Stack

### Frontend
- **Framework:** [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Language:** TypeScript
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **UI & Motion:** [Lucide Icons](https://lucide.dev/), [Framer Motion](https://www.framer.com/motion/)
- **Date Utilities:** `date-fns`

### Mobile
- **Framework:** Expo SDK 57 + React Native + TypeScript
- **First workflow:** account access, task dashboard, and board cards
- **Setup:** see [mobile/README.md](mobile/README.md) for phone testing and the API address

### Backend
- **Runtime & Server:** [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
- **ORM:** [Prisma](https://www.prisma.io/)
- **Database:** PostgreSQL ([Supabase](https://supabase.com/))
- **Validation & Security:** [Zod](https://zod.dev/), [bcryptjs](https://github.com/dcodeIO/bcrypt.js), `jsonwebtoken`, `express-rate-limit`
- **Logging:** `pino`

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- npm or yarn
- Supabase PostgreSQL instance (or local PostgreSQL)

### 1. Install dependencies
```bash
npm install
cd server
npm install
cd ..
```

### 2. Configure the backend
Copy `server/.env.example` to `server/.env` and set `DATABASE_URL`, `JWT_SECRET`, and the other required values.

Run database setup explicitly when needed:
```bash
cd server
npm run migrate:dev
npx prisma db seed
cd ..
```

### 3. Start both services
```bash
# From the project root
npm run dev
```

The frontend runs on http://localhost:5173 and the API defaults to http://localhost:4000. Press Ctrl+C to stop both. To start either service alone, use `npm run dev:frontend` or `npm run dev:server` from the root; `npm run dev` still works inside `server/` for the API alone. Starting the services does not run database migrations or seed data.

---

## Validation

Run `npm run typecheck`, `npm test`, and `npm run build` from the project root. Workspace regression tests need no database. From `server/`, run `npm run typecheck` and `npm run test:safety`. The isolated API suite, `npm run test:integration`, requires a dedicated local test database; see [server/TESTING.md](server/TESTING.md) for setup, cleanup, and CI details.

CI runs type checks, a production frontend build, and isolated API tests. The main-branch follow-up applies database migrations; application hosting deployment is not configured yet.

For production setup, environment variables, release commands, and current feature limits, see [DEPLOYMENT.md](DEPLOYMENT.md).

## 📂 Project Structure

```
Cove/
├── src/                    # Frontend React application
├── mobile/                 # Expo / React Native app
│   ├── components/         # Reusable UI components (Calendar, Kanban, Notes, etc.)
│   ├── contexts/           # WorkspaceContext & SessionContext
│   ├── lib/                # API client (`api.ts`) and helper utilities
│   ├── pages/              # App pages (Dashboard, Calendar, Boards, Notes, etc.)
│   └── types/              # Frontend TypeScript definitions
├── server/                 # Express backend
│   ├── prisma/             # Prisma schema, migrations, and seed script
│   ├── src/
│   │   ├── middleware/     # Auth (JWT), rate-limiting, CORS, error handling
│   │   ├── routes/         # REST API endpoints (auth, boards, cards, events, etc.)
│   │   └── types/          # Backend types & schemas
│   └── MIGRATIONS.md       # Migration reference and rollback guide
└── .github/workflows/      # CI/CD pipelines
```

---

## 📄 License
Private project. All rights reserved.
