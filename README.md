# Nivaran — National Civic Issue Reporting & Resolution Platform

> "निवारण" (Nivaran) means **resolution/remedy** — because every complaint deserves to be resolved, not just recorded.

> A MERN stack, **multi-tenant** platform that lets citizens report local civic issues (potholes, garbage, streetlights, water leaks, etc.) with photo + location, automatically detects duplicate reports, prioritizes them intelligently, and gives municipal staff and administrators the tools to track, assign, and resolve them transparently — architected so any Urban Local Body (ULB) in India can onboard independently, rather than being built for a single city.

**Tagline:** _Report it. Track it. Nivaran — Resolved._

Based on **SIH25031** — _Crowdsourced Civic Issue Reporting and Resolution System_ (Government of Jharkhand, Clean & Green Technology theme), since generalized beyond a single-municipality scope. Modeled on real-world deployed systems like **SeeClickFix**, **FixMyStreet**, and India's own **CPGRAMS** (Centralized Public Grievance Redress and Monitoring System).

---

## 🎯 Problem Statement

Citizens face broken infrastructure daily — potholes, overflowing garbage, faulty streetlights, water leaks — but reporting is scattered, duplicate complaints flood municipal systems, and there's no transparent tracking of resolution. This problem isn't specific to one city — every Urban Local Body in India faces it independently, with no shared platform. Nivaran centralizes reporting per municipality, eliminates duplicate noise through geolocation-based clustering, prioritizes issues by real urgency signals, and gives full transparency back to citizens and the public — while being architected so any municipality can onboard onto the same platform without being hardcoded to one.

---

## 🏛️ Administrative Model

Nivaran's data model follows India's real municipal governance structure, from the **74th Constitutional Amendment**:

```
State
 └── Urban Local Body (Municipal Corporation / Municipal Council / Nagar Panchayat)
       └── cities
             └── Citizens, Departments, Staff, Reports (all scoped here)
```

Each Urban Local Body (referred to as a **Municipality** in the platform) operates as an independent tenant — its own citizens, staff, departments, and reports are isolated from every other municipality on the platform, while all municipalities share the same core application and national issue taxonomy.

### National taxonomy vs. local implementation

A key design decision: the same civic function (e.g., water supply) is handled by a **different real agency in every city** — BWSSB in Bengaluru, Delhi Jal Board in Delhi, BMC's Water Dept in Mumbai. Hardcoding department names nationally would be inaccurate. So the model separates two layers:

- **Sector** — a fixed, _national_ taxonomy of **11 sectors**: Roads & Footpaths, Water Supply, Sewerage & Drainage, Solid Waste & Sanitation, Street Lighting, Electricity, Traffic Enforcement, Public Health, Parks & Horticulture, Animal Control, Municipal Enforcement — never changes city to city
- **Department** — the real local implementing agency (e.g., "BWSSB", "Delhi Jal Board"), created and managed **by that municipality's own admin**, mapped to one Sector, tagged with an `agencyType` (`municipal` vs. `state_agency` / `central_agency`, since agencies like BWSSB/BESCOM are separate state boards, not part of the municipal corporation itself)
- **Category** (Pothole, Streetlight, etc.) stays fixed and national for consistent cross-municipality analytics, mapped to a Sector — individual municipalities can enable/disable categories and override severity weight / SLA hours to fit their local context, but can't fragment the taxonomy itself

This mirrors the "standardize the service, localize the provider" pattern used by real platforms like India's Sakala and CPGRAMS systems.

---

## 👥 Roles & Hierarchy

```
Super Admin (Platform Level) — provisions & monitors cities, invites city admins, manages national taxonomy & waitlist
 └── Municipality Admin (City Level) — manages local wings & external agencies, sets primary depts, approves staff
       └── Municipal Staff (Department Level) — approval-gated, handles assigned tickets, uploads resolution proof
 └── Citizen (Public) — self-registers, files reports, tracks progress, confirms merges, disputes resolutions
```

| Role | Responsibilities | Access Scope |
| :--- | :--- | :--- |
| **Super Admin** | Platform-wide oversight, provisions municipalities, invites initial city administrators, monitors computed city live readiness, manages national category taxonomy, views citizen city waitlist demands, audits all sensitive actions across ULBs, can suspend/reinstate city admins | Global (Cross-Tenant Platform Administration) |
| **Municipality Admin** | Manages municipal departments and state external agencies, configures sector primary departments, configures category overrides (severity/SLA/routing), reviews and approves/rejects/revokes staff, assigns/reassigns/forwards tickets, reviews "Set up your city" checklist, resolves disputes | Tenant-Scoped (Restricted to their Municipality) |
| **Municipal Staff** | Self-registers (pending admin approval), views department ticket queue, updates status with mandatory resolution proof (photo EXIF-validated: ≤ 12 h old, ≤ 75 m from report), records field notes | Tenant & Department-Scoped (Municipal Wings only) |
| **Citizen** | Self-registers in live cities, reports geo-tagged issues with photo (EXIF-validated: ≤ 48 h old, ≤ 75 m from pin), tracks ticket lifecycle, confirms duplicate merges, joins existing issues, rates resolutions, disputes unsatisfactory closures, messages staff | Tenant-Scoped (Their Registered Municipality) |

---

## ✨ Key Features

- 📍 **Geo-tagged issue reporting** with photo upload, GPS auto-detect, and map coordinate picking (Leaflet + OpenStreetMap)
- 🔁 **Smart duplicate detection** — MongoDB 2dsphere geoPoint index (75 m radius) scoped within municipality; citizens confirm duplicate merges
- ⚖️ **Explainable priority scoring engine** — weighted ranking by report volume, category severity, days open, and upvotes; SLA breach adds +50 flat boost
- 🎫 **Public ticket tracking** — human-readable ticket IDs with lifecycle timelines (reported → acknowledged → in_progress → resolved / disputed)
- 🏙️ **Multi-tenant isolation & catalog** — 9 Punjab municipal corporations with strict tenant data and WebSocket room isolation
- 🟢 **Computed Live status** — cities are live only when active, assigned an active admin (password set), and have ≥ 1 verified department; public registration and report filing are gated by live status (403 for catalog/non-live cities)
- 📋 **Privacy-first city waitlist** — citizens in unserved cities request onboarding; Super Admin views demand counts and manages rollout
- 🏛️ **11 Standardized sectors & 4-step routing engine** — automated ticket routing via category force override → sector primary department → sector fallback → triage queue
- 🏢 **Municipal wings vs. External state agencies** — support for corporations' internal wings (Roads, Water, Sanitation) and external state agencies (PSPCL, PWD, Traffic Police); external agencies receive forwarded tickets but cannot receive staff accounts
- 🔄 **Ticket operations** — internal department reassignment, external agency forwarding with agency reference IDs, and external status update logging with citizen-friendly timeline masking
- 🛡️ **Approval-gated staff onboarding** — municipal staff register with employee ID and designation, require admin approval, and support instant session invalidation via `tokenVersion` revocation
- 📸 **Photo EXIF validation** — citizen upload: ≤ 48 h / ≤ 75 m from pin; staff resolution proof: ≤ 12 h / ≤ 75 m from report location
- 💬 **Staff-citizen messaging** — threaded conversations per ticket with rate limits and email digest fallback for unread messages
- ⏱️ **SLA escalation cron** — hourly job detects SLA breaches, adds +50 priority, emits real-time socket event to admins, and sends escalation email
- 🔒 **Admin suspension** — superadmin can suspend/reinstate city admins with mandatory reason; tokenVersion invalidation for instant JWT logout; email notification
- ✅ **"Set up your city" readiness checklist** — dynamic admin view assessing sector coverage, primary department mapping, agency verification, and triage queues
- 🔒 **Immutable audit logging** — tamper-evident audit trail for admin actions with zero secret exposure
- 🌐 **Public transparency dashboard** — anonymous, live department-level resolution metrics, SLAs, and public issue maps

---

## 🛠️ Tech Stack

| Layer | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 5, React Router 6 | Modular component architecture |
| **Styling** | **Tailwind CSS** | Utility-first CSS; responsive layout across all four role portals |
| **Backend** | Node.js (ESM), Express 4.19 | RESTful API with tenant scoping & validation middleware |
| **Database** | MongoDB (Atlas) + Mongoose 8.5 | 14 models; compound indexes; 2dsphere geoPoint index for duplicate detection |
| **Real-time** | Socket.io 4.8 | Rooms: `user:<id>`, `muni:<id>:admins`, `superadmins`; tokenVersion check on connect |
| **Authentication** | JWT + Bcryptjs + OTP | Role-based authorization, one-time invite tokens, tokenVersion invalidation |
| **Maps & GIS** | Leaflet.js, OpenStreetMap | GeoJSON coordinates, interactive pin placement, municipality map picker |
| **Media Storage** | **ImageKit** (via `@imagekit/nodejs`) + Multer | Photo uploads with EXIF validation before CDN storage |
| **Background Jobs** | node-cron 4 | SLA escalation cron (`0 * * * *`); message email digest job |
| **Email** | Nodemailer + Ethereal (dev) | OTP, welcome, escalation, suspension/reinstatement, message digest |
| **Testing** | Custom Node.js test suites | 10 suites, ~201 assertions, isolated test database guard |

---

## 🧠 Core Algorithms

### 1. Duplicate Detection (MongoDB 2dsphere)

Detects if a newly reported issue is likely the same as an existing open report — scoped to the **same municipality, same category, status ≠ resolved** — within a **75 m radius** using MongoDB's `$near` operator on a 2dsphere-indexed `geoPoint` field. Citizens are shown the possible match and asked to confirm ("is this the same issue?") rather than being silently auto-merged, mirroring how real systems like FixMyStreet handle this.

> Previously the detection used an in-memory Haversine loop with a 50 m threshold and 30-day time window. The current implementation uses the indexed geoPoint query for performance, with 75 m radius and status-based exclusion instead of a time window.

### 2. Priority Scoring

```
priorityScore = (reportCount × 8) + (categorySeverityWeight × 5) + (daysOpen × 2) + (upvotes × 1)
```

A fully explainable, self-designed weighted formula — no black-box AI involved in core prioritization logic. SLA breach (detected hourly by `slaCron.js`) adds a flat **+50** to `priorityScore` and sets `isEscalated = true`, immediately surfacing the ticket to the top of admin and staff queues.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph PublicCitizen["Public & Citizen Layer"]
        A1[Citizen Web App]
        A4[Public Transparency Page]
    end

    subgraph StaffAdmin["Staff & Admin Layer"]
        A2[Staff Dashboard]
        A3[City Admin Dashboard]
        A5[Super Admin Portal]
    end

    subgraph Server["Application Server — Node.js/Express"]
        B0[Multi-Tenancy Scoping Layer]
        B1["Auth Service — JWT + OTP + Invite Tokens + tokenVersion"]
        B1b["Live Status Engine — cityStatus.js"]
        B2[Report Service]
        B3["Duplicate Detection — 2dsphere 75m"]
        B4[Priority Scoring Engine]
        B5["SLA Cron — hourly escalation +50"]
        B6["Notification — Socket.io + Email"]
        B7[Analytics Service]
        B8["Routing Engine — 4-step sector resolution"]
        B9["City Waitlist & Requests"]
        B10[Audit Logger]
        B11["Messaging — Conversations + Rate Limits"]
    end

    subgraph External["External Services"]
        C1[("MongoDB Atlas — Production")]
        C2[ImageKit CDN]
        C3[Nodemailer — Email]
        C4[Leaflet + OpenStreetMap]
    end

    A1 --> B1
    A2 --> B1
    A3 --> B1
    A5 --> B1
    A4 --> B7

    B1 --> B1b
    B1b --> B0
    B2 --> B0
    B5 --> B0
    B7 --> B0
    B9 --> B0
    B10 --> B0
    B0 --> C1

    B2 --> B3
    B3 --> B4
    B2 --> B8
    B8 --> B5
    B2 --> C2
    B6 --> C3
    B6 -.->|realtime| A1
    B6 -.->|realtime| A2
    B6 -.->|realtime| A3
    A1 --> C4
    A3 --> C4
```

Every request that touches Reports, Staff, or Departments passes through the **Multi-Tenancy Scoping Layer**, which filters by the requesting user's `municipality` — enforced server-side, not just hidden in the UI. Registration and report submission are additionally gated by the **Live Status Engine** — a city must be active, have an active admin (password set), and have ≥ 1 verified department before citizens can interact with it.


---

## 📊 Data Flow Diagrams (DFD)

### DFD Level 0 — Context Diagram

```mermaid
flowchart LR
    Citizen((Citizen)) -- Report issue / view status --> SYS[["Nivaran Platform"]]
    Staff((Municipal Staff)) -- Update ticket status --> SYS
    Admin((Municipality Admin)) -- Assign / monitor / resolve disputes / approve staff --> SYS
    SuperAdmin((Super Admin)) -- Provision cities / manage admins --> SYS
    Public((General Public)) -- View transparency data --> SYS
    SYS -- Status updates / notifications --> Citizen
    SYS -- Assigned tickets --> Staff
    SYS -- Reports / analytics --> Admin
    SYS -- Public stats --> Public
```

### DFD Level 1 — Major Processes

```mermaid
flowchart TB
    Citizen((Citizen)) --> P1[1.0 Manage Auth & Profile]
    Citizen --> P2[2.0 Report Issue]
    Citizen --> P11[11.0 Message Staff]
    Staff((Staff)) --> P0[0.0 Staff Registration & Approval]
    Staff --> P4[4.0 Resolve Assigned Ticket]
    Staff --> P11
    Admin((Admin)) --> P0
    Admin --> P5[5.0 Assign & Escalate]
    Admin --> P6[6.0 View Analytics]
    Admin --> P8[8.0 Configure Departments/Categories]
    Public((Public)) --> P6

    P0 <--> D1[(D1: Users)]
    P1 <--> D1
    P2 --> P3[3.0 Duplicate Detection & Priority Scoring]
    P3 <--> D2[(D2: Reports)]
    P5 <--> D2
    P5 <--> D3[(D3: Departments/Staff)]
    P8 <--> D3
    P4 <--> D2
    P4 --> P7[7.0 Notify Citizen]
    P5 --> P7
    P5 --> P10[10.0 SLA Escalation Cron]
    P10 <--> D2
    P10 --> P7
    P7 -.-> Citizen
    P6 <--> D2
    P6 <--> D3
    P11 <--> D4[(D4: Conversations/Messages)]
```

### DFD Level 2 — Expansion of "2.0 Report Issue"

```mermaid
flowchart TB
    Citizen((Citizen)) --> S1[2.1 Capture Location - Geolocation API]
    Citizen --> S2["2.2 Upload Photo - ImageKit (EXIF: ≤48h, ≤75m)"]
    Citizen --> S3[2.3 Enter Category & Description]
    S1 --> S4["2.4 Check for Nearby Duplicates - 2dsphere 75m, same category, status≠resolved"]
    S2 --> S4
    S3 --> S4
    S4 -- Similar report found --> S5[2.5 Confirm Merge with Citizen]
    S4 -- No match --> S6[2.6 Generate Ticket ID]
    S5 -- Confirmed --> D2[(D2: Reports)]
    S6 --> S7[2.7 Auto-route to Department via 4-step Sector mapping]
    S7 --> D2
    S7 --> D3[(D3: Departments/Staff)]
    S6 --> S8[2.8 Compute Initial Priority Score]
    S8 --> D2
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18+)
- MongoDB Atlas account (or local MongoDB)
- ImageKit account (for photo uploads — free tier available at imagekit.io)
- Ethereal email account (for dev email — free at ethereal.email)
- Docker Desktop _(optional — for one-command local dev setup)_

### Setup

```bash
# Clone the repo
git clone https://github.com/<your-org>/nivaran.git
cd nivaran

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### Environment Variables

Create a `.env` file in `/server` (copy from `server/.env.example`):

```env
# Core
MONGO_URI=your_mongodb_atlas_uri
MONGO_URI_TEST=mongodb://localhost:27017/nivaran_test
JWT_SECRET=your_jwt_secret_at_least_32_chars
PORT=5000
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Email (use Ethereal for dev — https://ethereal.email)
EMAIL_USER=your_ethereal_user@ethereal.email
EMAIL_PASS=your_ethereal_password

# ImageKit (file/photo storage)
IMAGEKIT_PUBLIC_KEY=public_your_key
IMAGEKIT_PRIVATE_KEY=private_your_key
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_id

# Super Admin bootstrap
SUPERADMIN_EMAIL=superadmin@yourdomain.com
SUPERADMIN_NAME=Super Admin
SUPERADMIN_PASS=your_strong_password

# Optional tuning (defaults shown)
RATE_LIMIT_GENERAL_MAX=200
MESSAGE_EMAIL_ENABLED=true
CITIZEN_NEW_THREADS_PER_DAY=5
CROSS_CITY_DAILY_LIMIT=5
DEMO_PASSWORD=Demo@123
```

Create a `.env` file in `/client`:

```env
VITE_API_URL=http://localhost:5000
```

> ⚠️ `MONGO_URI_TEST` **must** point to a separate database ending in `_test`. The test suite clears all collections before each run and should never touch your development or production data.

### Seed the Database

The platform ships with a seeder that provisions the full Punjab city catalog, national categories, per-city departments and state agencies, and realistic demo data.

```bash
cd server

# Seed production / development database
npm run db:fresh          # resets and re-seeds MONGO_URI

# Create the superadmin account
node scripts/createSuperAdmin.js

# Seed the isolated test database (used by all test suites)
npm run db:fresh:test     # resets and re-seeds MONGO_URI_TEST
```

**Demo accounts seeded** (password: `Demo@123`):

| City | Admin | Citizens |
| :--- | :--- | :--- |
| Jalandhar | `admin.jalandhar@nivaran.gov` | `citizen1.jalandhar@example.com` |
| Phagwara | `admin.phagwara@nivaran.gov` | `citizen1.phagwara@example.com` |
| Ludhiana | `admin.ludhiana@nivaran.gov` | `citizen1.ludhiana@example.com` |

Each city also has 3 staff accounts (`staff.roads.*`, `staff.water.*`, `staff.sanitation.*`) and 20+ realistic reports spread across national categories.

### Run Locally

```bash
# Terminal 1 — backend (runs on http://localhost:5000)
cd server && npm run dev

# Terminal 2 — frontend (runs on http://localhost:5173)
cd client && npm run dev
```

Or run the whole stack from the published Docker Hub images: `cp .env.example .env`, then `docker compose up -d --wait`, and open http://localhost. The same `docker-compose.yml` runs on AWS, set up with Terraform and Ansible and updated by GitHub Actions on every push to `main`; see `infra/README.md`. For local development with `npm run dev`, `docker compose up -d mongo` (after creating `.env`) gives you a MongoDB on `127.0.0.1:27017`.

### Run Tests

All tests run exclusively against `MONGO_URI_TEST` (the `_test` database). They never touch development or production data.

```bash
cd server

# Run all suites end-to-end (seeds first, then runs all 10 suites)
npm run test:all

# Run individual suites
npm run test:isolation    # Multi-tenant data & WebSocket room isolation (~5 assertions)
npm run test:superadmin   # Super Admin portal — cities, admins, audit logs, suspension (~35)
npm run test:staff        # Staff approval, revocation, session invalidation (~33)
npm run test:sectors      # Sector taxonomy, routing order, primary index (~18)
npm run test:routing      # Ticket actions, forwarding, citizen masking (~25)
npm run test:deptadmin    # Department admin, checklist, category 403s (~16)
npm run test:cities       # City catalog, live status, waitlist, demo data (~27)
npm run test:crosscity    # Cross-city map pin reporting, boundary & routing rules (~24)
npm run test:messaging    # Staff-citizen messaging, rate limits (~2)
npm run test:scale        # Rate limiters, compound index performance (~16)
```

**10 suites, ~201 assertions. All suites pass.** Suites are ordered and stop on first failure to prevent cascade noise.

---

## 🌍 Real-World Design References

- **SeeClickFix, FixMyStreet, 311 systems** — general civic-issue-reporting UX and workflow patterns
- **CPGRAMS** (India's Centralized Public Grievance Redress and Monitoring System) — the routing/multi-jurisdiction model Nivaran's multi-tenancy architecture mirrors
- **74th Constitutional Amendment** — the State → Urban Local Body → cities administrative hierarchy this data model follows
- Real Indian municipal agency structures (e.g., BWSSB, BESCOM, Delhi Jal Board) — informing the Sector/Department separation, since the same civic function is handled by differently-named agencies across cities

---

## 📄 License

This project is developed as an academic capstone project.
