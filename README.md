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

### 1. Backend Setup
```bash
cd server
npm install

# Copy example environment variables
cp .env.example .env

# Configure your DATABASE_URL, JWT_SECRET, etc. in server/.env
# Run migrations & seed data
npm run migrate:dev
npm run db:push
npx prisma db seed

# Start API server (runs on http://localhost:3000)
npm run dev
```

### 2. Frontend Setup
```bash
# In the root project directory
npm install

# Start Vite dev server (runs on http://localhost:5173)
npm run dev
```

---

## 📂 Project Structure

```
Cove/
├── src/                    # Frontend React application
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
