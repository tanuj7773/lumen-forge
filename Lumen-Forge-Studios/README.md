# Lumen Forge Studios — Full-Stack Platform

**International Esports Broadcasting, Creative Production & Event Management Agency**

> Premium. Minimal. Cinematic. Professional.

---

## 🏗️ Project Structure

```
Lumen-Forge-Studios/
├── backend/                    # FastAPI Python backend
│   ├── main.py                 # App entry point & CORS config
│   ├── seed.py                 # Initial data seeder
│   ├── lumenforge.db           # SQLite database (auto-created)
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py       # Environment configuration
│   │   │   ├── database.py     # SQLAlchemy engine & session
│   │   │   └── security.py     # JWT auth, bcrypt, RBAC deps
│   │   ├── models/             # SQLAlchemy ORM models (10 models)
│   │   ├── schemas/            # Pydantic request/response schemas
│   │   ├── routes/
│   │   │   ├── public.py       # Public API endpoints
│   │   │   ├── auth.py         # JWT authentication
│   │   │   ├── admin.py        # Admin CRUD + media + stats
│   │   │   └── sessions.py     # Broadcast sessions + WS + overlay
│   │   ├── websockets/
│   │   │   └── hub.py          # Real-time WebSocket hub manager
│   │   ├── overlays/
│   │   │   └── renderer.py     # OBS Browser Source HTML renderer
│   │   └── services/
│   │       └── storage.py      # Local file upload service
│   └── uploads/                # Media upload storage directory
│
├── frontend/                   # React + TypeScript + Vite frontend
│   ├── src/
│   │   ├── App.tsx             # Router, layout orchestration
│   │   ├── api/
│   │   │   ├── client.ts       # Axios instance with JWT interceptor
│   │   │   └── endpoints.ts    # All typed API call functions
│   │   ├── types/index.ts      # TypeScript interfaces (all models)
│   │   ├── components/
│   │   │   ├── layout/         # Navbar, Footer
│   │   │   ├── animations/     # Marquee (infinite client logo loop)
│   │   │   └── ui/             # Button, Badge, Modal, VideoModal, etc.
│   │   ├── pages/
│   │   │   ├── public/         # HomePage, Templates, Portfolio, Pricing, Contact
│   │   │   ├── auth/           # AdminLoginPage
│   │   │   ├── admin/          # Full CMS: Dashboard, Templates, Portfolio,
│   │   │   │                   #   Pricing, Clients, Services, Enquiries,
│   │   │   │                   #   Media Library, Settings, Users
│   │   │   └── operator/       # SessionControlPage (live WS operator studio)
│   │   └── hooks/              # useApi, useAuth, useWebSocket, useScrollReveal
│   └── dist/                   # Production build output
│
├── start-dev.bat               # Windows one-click dev startup
├── start-dev.sh                # Unix/Mac one-click dev startup
└── README.md                   # This file
```

---

## 🚀 Quick Start

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Python | 3.11+ | Backend runtime |
| Node.js | 20+ | Frontend dev server |
| npm | 10+ | Package management |

### 1. Install Backend Dependencies

```bash
cd backend
pip install fastapi uvicorn sqlalchemy pydantic python-multipart python-jose[cryptography] passlib[bcrypt] aiofiles
```

### 2. Seed the Database

```bash
cd backend
python seed.py
```

This creates:
- Super admin account: `admin@lumenforge.studio` / `LumenAdmin2026!`
- Site settings with agency info
- 3 services (Broadcasting, Creative Studio, Event Management)
- 4 broadcast templates (BGMI, Free Fire, VALORANT, Custom)
- 4 portfolio case studies
- 4 pricing packages (Starter, Silver, Gold, Platinum)
- 5 client logos (BGMI, Free Fire MAX, VALORANT, KRAFTON, Riot Games)

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Start Development Servers

**Windows — one click:**
```
Double-click: start-dev.bat
```

**Manual:**
```bash
# Terminal 1 — Backend
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Frontend
cd frontend
npm run dev
```

---

## 🌐 URLs

| URL | Description |
|-----|-------------|
| `http://localhost:5173` | Public website homepage |
| `http://localhost:5173/templates` | Broadcast templates catalog |
| `http://localhost:5173/portfolio` | Portfolio & case studies |
| `http://localhost:5173/pricing` | Pricing packages |
| `http://localhost:5173/contact` | Project enquiry form |
| `http://localhost:5173/admin/login` | Admin staff login |
| `http://localhost:5173/admin` | Admin CMS dashboard |
| `http://localhost:5173/operator/{sessionId}` | Live broadcast operator studio |
| `http://localhost:8000/overlay/{sessionId}` | OBS Browser Source overlay |
| `http://localhost:8000/docs` | FastAPI interactive API docs |
| `ws://localhost:8000/ws/{sessionId}` | Real-time WebSocket channel |

---

## 🔐 Admin Credentials

| Field | Value |
|-------|-------|
| Email | `admin@lumenforge.studio` |
| Password | `LumenAdmin2026!` |
| Role | `super_admin` |

---

## 🎮 Broadcast WebSocket Overlay System

The core real-time product feature for esports productions:

### How It Works

```
Operator Studio (/operator/{sessionId})
        │
        │  WebSocket (operator role)
        │  Sends: team_data_update, state_update
        ▼
   WS Hub Manager (backend/app/websockets/hub.py)
        │
        │  Broadcasts to all overlay subscribers
        ▼
OBS Browser Source (/overlay/{sessionId})
        │  WebSocket (overlay role)
        │  Receives: team_data_update → updates DOM in real time
        └─ Auto-reconnects with exponential backoff
```

### Setting Up a Live Broadcast Session

1. Log in to Admin → **Templates**
2. Click **New Session** on any template card
3. Enter session name (e.g. "VALORANT Masters Finals")
4. Copy the generated **Session ID**
5. Open `/operator/{sessionId}` to control the live scoreboard
6. In **OBS Studio**: Add a **Browser Source** → paste `http://localhost:8000/overlay/{sessionId}` → Set 1920×1080

### WebSocket Protocol

**Operator → Hub:**
```json
// Subscribe as operator (first message after connection)
{"type": "subscribe", "role": "operator"}

// Push team data update (broadcasts to all OBS overlays)
{"type": "team_data_update", "payload": {
  "match_title": "VALORANT MASTERS — GRAND FINAL",
  "teams": [
    {"id": "1", "name": "SENTINELS", "kills": 13, "alive": 3, "score": 2},
    {"id": "2", "name": "FNATIC", "kills": 11, "alive": 1, "score": 1}
  ]
}}

// Control overlay visibility
{"type": "state_update", "payload": {"status": "paused"}}
{"type": "state_update", "payload": {"status": "active"}}
```

**Hub → Overlay (OBS):**
```json
// Initial state on connection
{"type": "init", "payload": {/* current team_data */}}

// Live update from operator
{"type": "team_data_update", "payload": {/* new team_data */}}

// Status change
{"type": "state_update", "payload": {"status": "active"}}
```

---

## 🗄️ Database Models

| Model | Description |
|-------|-------------|
| `User` | Staff accounts with role-based access (super_admin, admin, editor) |
| `SiteSettings` | All configurable site content (hero, showreel, contact, social links) |
| `Service` | Agency service offerings (Broadcasting, Creative, Event Management) |
| `Template` | Broadcast overlay templates with game metadata, gallery, pricing |
| `PortfolioProject` | Production case studies with images, video, and markdown body |
| `PricingPackage` | Tiered pricing with feature lists |
| `ClientLogo` | Client/partner logos for the infinite marquee |
| `Enquiry` | Project leads from the contact form with CRM status workflow |
| `MediaItem` | Uploaded media files (images, videos) with storage metadata |
| `BroadcastSession` | Active OBS overlay sessions with real-time team data |

---

## 🎨 Design System

**Colour Tokens:**

| Token | Hex | Usage |
|-------|-----|-------|
| Background | `#08080D` | Page background |
| Surface | `#101016` | Cards, panels |
| Surface 2 | `#181722` | Elevated cards |
| Border | `#24212D` | Subtle borders |
| Purple | `#7028E8` | Primary accent, CTAs |
| Violet | `#8B5CF6` | Secondary accent, hover states |
| Text Primary | `#F5F4F8` | Headlines, body |
| Text Secondary | `#96939F` | Subtitles, metadata |
| Text Muted | `#64616F` | Labels, captions |

**Typography:**
- Display / Headlines: **Syne** (Google Fonts) — extrabold
- Body / UI: **Inter** — regular/medium

---

## 📡 API Reference

### Public Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/settings` | Site configuration |
| GET | `/api/services` | Published services list |
| GET | `/api/templates` | Paginated templates (search, game filter) |
| GET | `/api/templates/{slug}` | Single template detail |
| GET | `/api/portfolio` | Paginated portfolio (category filter) |
| GET | `/api/portfolio/{slug}` | Single project case study |
| GET | `/api/pricing` | Published pricing packages |
| GET | `/api/clients` | Active client logos |
| POST | `/api/enquiries` | Submit project enquiry |

### Auth Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | JWT login → `{access_token, user}` |
| GET | `/api/auth/me` | Current user profile |

### Admin Endpoints (Bearer token required)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/PUT | `/api/admin/settings` | Site settings management |
| GET | `/api/admin/stats` | Dashboard metrics |
| CRUD | `/api/admin/templates` | Full template management |
| CRUD | `/api/admin/portfolio` | Portfolio project management |
| CRUD | `/api/admin/pricing` | Pricing package management |
| CRUD | `/api/admin/clients` | Client logo management |
| CRUD | `/api/admin/services` | Service management |
| GET/PATCH/DELETE | `/api/admin/enquiries` | CRM enquiry management |
| GET/POST/DELETE | `/api/admin/media` | Media library |
| CRUD | `/api/admin/users` | User & role management |

### Broadcast Session Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/sessions` | Create new broadcast session |
| GET | `/api/sessions` | List all sessions (admin) |
| GET | `/api/sessions/{id}` | Get session details |
| PUT | `/api/sessions/{id}/team-data` | Update team data (triggers WS broadcast) |
| PATCH | `/api/sessions/{id}/status` | Change session status |
| GET | `/overlay/{id}` | Serve OBS Browser Source HTML |
| WS | `/ws/{id}?role=overlay\|operator` | Real-time WebSocket channel |

---

## 🛠️ Production Deployment Notes

1. **Environment Variables** — Set in `backend/app/core/config.py` or as env vars:
   - `SECRET_KEY` — Change from default for production
   - `DATABASE_URL` — Switch to PostgreSQL: `postgresql://user:pass@host/db`
   - `STORAGE_LOCAL_DIR` — Or configure S3/cloud storage

2. **Frontend Build:**
   ```bash
   cd frontend && npm run build
   # Outputs to frontend/dist/ — serve via nginx or CDN
   ```

3. **CORS** — Update `allow_origins` in `main.py` to your production domain

4. **HTTPS + WSS** — Overlay WebSocket auto-detects protocol; use a reverse proxy (nginx/Caddy) with SSL

---

## 📋 Admin CMS Features

| Module | Capabilities |
|--------|-------------|
| **Dashboard** | Live stats: enquiries, templates, portfolio, pricing packages |
| **Templates** | Create/edit/delete OBS templates; set game, pricing, gallery; create broadcast sessions |
| **Portfolio** | Full case study management with images, video, markdown body |
| **Pricing** | Tier packages with feature lists; mark recommended |
| **Clients** | Logo marquee management; reorder, enable/disable |
| **Services** | Agency service offerings; deliverables, icons, ordering |
| **Enquiries CRM** | Pipeline view; status workflow; internal producer notes |
| **Media Library** | Drag-and-drop upload; file management; direct URL copy |
| **Site Settings** | Hero content, showreel URL, contact info, social links |
| **Users** | Staff accounts; roles (super_admin/admin/editor); password reset |

