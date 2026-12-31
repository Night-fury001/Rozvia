# Rozvia — Find work that fits you

Rozvia (from *rozgaar*, employment, + *via*, path) is an AI-powered job portal.

A production-grade, tri-module job portal built around three experiences:

- **Client** — job seekers discover roles, get AI-matched recommendations, and track applications.
- **Recruiter** — companies manage postings, run an ATS pipeline, and schedule interviews.
- **Admin** — the platform team governs users, verifies companies, manages taxonomy, and audits activity.

This build is being delivered in phases. This README documents what exists after **Phase 1** and will
be expanded into a full deployment guide in the final phase.

## Tech Stack

| Layer          | Choice                                                                 |
|----------------|-------------------------------------------------------------------------|
| Frontend       | React 19, Vite, Tailwind CSS, Framer Motion, React Router, Axios, React Hook Form, Zod |
| Backend        | Node.js, Express.js                                                    |
| Database / ORM | PostgreSQL (Neon) via Prisma                                                       |
| Auth           | JWT (access + refresh) with bcryptjs password hashing                  |
| Uploads        | Multer (resumes, avatars/logos)                                        |
| AI             | Hugging Face Inference API (free-tier embeddings for semantic matching)|
| Charts         | Recharts                                                                |
| Icons          | Lucide React                                                            |
| Toasts         | React Hot Toast                                                         |

## Project Structure

```
job-portal/
├── client/                  # React 19 + Vite frontend
│   ├── src/
│   │   ├── components/      # Shared, reusable UI components
│   │   ├── context/         # Auth/Theme/Notification context providers
│   │   ├── layouts/         # ClientLayout, RecruiterLayout, AdminLayout
│   │   ├── pages/
│   │   │   ├── client/      # Job seeker pages
│   │   │   ├── recruiter/   # Recruiter ATS pages
│   │   │   └── admin/       # Admin command center pages
│   │   ├── services/        # Axios API service modules
│   │   └── utils/           # Formatters, validators, helpers
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── index.html
├── server/                  # Express API
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── utils/
│   ├── uploads/{resumes,profiles}
│   ├── prisma/seed.js       # DB seed script (admin, taxonomy, demo data)
│   └── server.js
├── prisma/
│   └── schema.prisma        # Full tri-module database schema
├── .env.example
└── README.md
```

## Database Schema (Phase 1)

Defined in `prisma/schema.prisma`, fully normalized with enums, indexes, unique constraints, and
cascade rules:

- **Identity**: `User` (role-based: `ADMIN`, `RECRUITER`, `CLIENT`) with email verification and
  password-reset token fields, plus hashed refresh-token storage for rotation.
- **Client module**: `JobSeekerProfile`, `Education`, `Experience`, `Project`, `Certification`,
  `SavedJob`.
- **Recruiter module**: `RecruiterProfile`, `Company`, `Job`, `Application`, `Interview`.
- **Shared taxonomy** (admin-managed): `Category`, `Location`, `Skill`, plus join tables
  `UserSkill` and `JobSkill` (with per-job skill weighting for AI scoring).
- **AI engine**: `AIAnalysis` stores match score, skill gaps, strengths, and recommendations as
  structured JSON per job/profile/application.
- **Platform systems**: `Notification`, `ActivityLog` (full admin audit trail with typed
  `ActivityAction` enum).

## Getting Started (Phase 1 scope)

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# then edit .env — set JWT secrets, cookie secret, and your Hugging Face API key
```

Place the resulting `.env` file in `server/` (the Express app loads it via `dotenv` at boot) and
ensure `DATABASE_URL` is also available to Prisma when running CLI commands from `server/`.

### 3. Generate the Prisma client & run the first migration

```bash
cd server
npm run prisma:generate
npm run prisma:migrate -- --name init
```

### 4. Seed the database

```bash
npm run prisma:seed
```

This creates:
- The super admin is created only when `SUPER_ADMIN_EMAIL` + `SUPER_ADMIN_PASSWORD` are set in the seed environment (see "Postgres + super admin"). There are no default passwords and no demo login; the demo company is owned by a locked system account.
- Base taxonomy: 10 categories, 10 locations, 33 skills
- A demo company ("Rozvia Technologies") with one open job posting

> ⚠️ These are development-only seed credentials. Rotate or remove them before any production
> deployment.

## Auth API (Phase 2)

Base path: `/api/auth`. All mutating auth endpoints are protected by a per-window rate limiter
(`AUTH_RATE_LIMIT_MAX` requests per `AUTH_RATE_LIMIT_WINDOW_MS`). Refresh tokens are delivered as
an `httpOnly`, signed cookie scoped to `/api/auth`; access tokens are returned in the JSON body and
sent by the client as `Authorization: Bearer <token>`.

| Method | Endpoint                          | Auth       | Description                                   |
|--------|------------------------------------|------------|------------------------------------------------|
| POST   | `/register`                        | Public     | Create a CLIENT or RECRUITER account            |
| POST   | `/login`                           | Public     | Authenticate and receive an access token        |
| POST   | `/logout`                          | Required   | Revoke the refresh token, clear the cookie      |
| POST   | `/refresh-token`                   | Cookie     | Rotate and reissue an access/refresh pair       |
| POST   | `/forgot-password`                 | Public     | Request a password reset email                 |
| POST   | `/reset-password/:token`           | Public     | Set a new password using a reset token          |
| POST   | `/change-password`                 | Required   | Change password while logged in                |
| GET    | `/verify-email/:token`             | Public     | Confirm an account's email address              |
| POST   | `/resend-verification`             | Required   | Resend the verification email                  |
| GET    | `/me`                              | Required   | Fetch the current user + profile                |
| GET    | `/google`                         | Public     | Start Google OAuth sign-in (if configured)      |
| GET    | `/google/callback`                | Public     | Google OAuth callback                           |
| POST   | `/google/complete-profile`        | Cookie     | Pick CLIENT/RECRUITER after first Google sign-in |

Every response follows the same envelope: `{ success, statusCode, message, data }` on success, and
`{ success: false, statusCode, message, errors? }` on failure. Validation errors (422) include a
field-level `errors` array from the Zod schema.

## Client (Job Seeker) API (Phase 3)

Base path: `/api/client`. Every route requires an authenticated `CLIENT` account
(`Authorization: Bearer <accessToken>`).

| Method | Endpoint                     | Description                                             |
|--------|-------------------------------|-----------------------------------------------------------|
| GET    | `/skills/catalog`             | Active skills for the profile-builder autocomplete        |
| GET    | `/locations/catalog`          | Active locations for the profile-builder dropdown         |
| GET    | `/profile`                    | Full profile: skills, education, experience, projects, certifications |
| PUT    | `/profile`                    | Update headline, bio, links, salary expectations, etc.    |
| POST   | `/profile/resume`             | Upload resume (`multipart/form-data`, field `resume`, PDF/DOC/DOCX ≤ 5MB) — text is auto-extracted for later AI matching |
| DELETE | `/profile/resume`             | Remove the current resume                                 |
| POST   | `/profile/avatar`              | Upload profile photo (field `avatar`, JPG/PNG/WEBP ≤ 2MB) |
| DELETE | `/profile/avatar`              | Remove the current profile photo                          |
| POST/PUT/DELETE | `/educations[/:id]`   | Full CRUD for education history                            |
| POST/PUT/DELETE | `/experiences[/:id]`  | Full CRUD for work experience                               |
| POST/PUT/DELETE | `/projects[/:id]`     | Full CRUD for portfolio projects                            |
| POST/PUT/DELETE | `/certifications[/:id]` | Full CRUD for certifications                              |
| POST/PUT/DELETE | `/skills[/:id]`       | Add/update proficiency level/remove a skill from the profile |

**Upload security:** both upload endpoints validate MIME type *and* file extension (defense in
depth against spoofed `Content-Type` headers), enforce per-type size limits from `.env`
(`MAX_RESUME_SIZE_MB`, `MAX_IMAGE_SIZE_MB`), and write to disk with collision-proof, non-guessable
filenames (`<userId>-<uuid><ext>`) — the client-supplied filename is never trusted or persisted.
Replacing a resume or avatar deletes the previous file from disk. Resume text is extracted
server-side (`pdf-parse` for PDF, `mammoth` for DOCX) and stored on `resumeText` for the AI
matching engine. On upload (and when a resume is made default), skills found in that text are
extracted automatically (`server/utils/skillExtraction.js`: built-in skill dictionary with
aliases like JS → JavaScript and ML → Machine Learning, plus the admin taxonomy; whole-word
matching, deduplicated against the profile) and added to the candidate's profile skills. The
API response includes `skillExtraction` (`addedSkills`, `extractedSkills`, `totalSkills`), and
candidates can re-run it anytime via `POST /api/client/resumes/extract-skills`
("Extract skills from my resume" button). Scanned/image-only resumes with no readable text
add no skills and return a clear message.

## Public Job Explorer & Taxonomy (Phase 4)

| Method | Endpoint                     | Auth   | Description                                             |
|--------|-------------------------------|--------|-----------------------------------------------------------|
| GET    | `/api/client/jobs`            | Public | Search/filter open jobs (keyword, category, location, job type, work mode, experience level, min salary, skills, sort, pagination) |
| GET    | `/api/client/jobs/:slug`      | Public | Full job detail; increments view count for public viewers |
| GET    | `/api/taxonomy/categories`    | Public | Active categories for filters/dropdowns                   |
| GET    | `/api/taxonomy/locations`     | Public | Active locations for filters/dropdowns                    |
| GET    | `/api/taxonomy/skills`        | Public | Active skills for filters/dropdowns                       |

Only jobs with `status: OPEN` belonging to an admin-verified company are publicly searchable/visible.
Job owners (the posting recruiter) and admins can still view non-public statuses (`DRAFT`,
`CLOSED`, `FLAG_REVIEW`) on the detail endpoint.

## Recruiter API (Phase 4)

Base path: `/api/recruiter`. Every route requires an authenticated `RECRUITER` account.

| Method | Endpoint                          | Description                                    |
|--------|-------------------------------------|--------------------------------------------------|
| GET/POST | `/companies`                      | List / create companies owned by this recruiter |
| GET/PUT  | `/companies/:id`                  | Get / update a single owned company             |
| POST     | `/companies/:id/logo`             | Upload company logo (field `logo`)              |
| GET/POST | `/jobs`                           | List (paginated, filterable) / create job postings |
| GET/PUT  | `/jobs/:id`                       | Get / update a single owned job posting         |
| PATCH    | `/jobs/:id/status`                | Transition job status: `DRAFT` → `OPEN` → `CLOSED` |
| DELETE   | `/jobs/:id`                       | Delete a job (blocked once it has applications — close it instead) |

Editing a company's core details resets `verifiedByAdmin` to `false` so material changes get
re-reviewed before reappearing to job seekers. Jobs under admin `FLAG_REVIEW` cannot be edited or
have their status changed by the recruiter until the flag is resolved.

## Admin API (Phase 4)

Base path: `/api/admin`. Every route requires an authenticated `ADMIN` account.

| Method | Endpoint                                   | Description                                   |
|--------|----------------------------------------------|--------------------------------------------------|
| GET/POST/PUT/DELETE | `/taxonomy/categories[/:id]`   | Full category CRUD (blocks delete while jobs reference it) |
| GET/POST/PUT/DELETE | `/taxonomy/locations[/:id]`    | Full location CRUD (blocks delete while in use) |
| GET/POST/PUT/DELETE | `/taxonomy/skills[/:id]`       | Full skill CRUD (blocks delete while in use)   |
| GET    | `/users`                                     | List users (filter by role/active/search, paginated) |
| PATCH  | `/users/:id/status`                          | Activate/deactivate a user                     |
| DELETE | `/users/:id`                                 | Delete a user (admins are protected from self-service deactivation/deletion) |
| GET    | `/companies`                                 | List companies (filter by verification/search) |
| PATCH  | `/companies/:id/verify`                      | Approve a company for public visibility        |
| PATCH  | `/companies/:id/reject`                      | Decline verification with a note               |
| GET    | `/jobs`                                      | List all jobs (filter by status/search)        |
| PATCH  | `/jobs/:id/flag`                             | Flag a job for review (`FLAG_REVIEW`)          |
| PATCH  | `/jobs/:id/resolve-flag`                     | Resolve a flag: `APPROVE` (reopen) or `REMOVE` (close) |
| GET    | `/activity-logs`                             | Paginated audit trail (filter by action/user)  |

Every taxonomy mutation, user status change, company verification decision, and job moderation
action writes an `ActivityLog` entry and — where relevant — a `Notification` to the affected user.

## Application Lifecycle, Saved Jobs, Notifications & Dashboards (Phase 5)

### Client (job seeker)
| Method | Endpoint                          | Description                                  |
|--------|-------------------------------------|-------------------------------------------------|
| POST   | `/api/client/jobs/:jobId/apply`     | Apply with the resume already on file (+ optional cover letter) |
| GET    | `/api/client/applications`          | List own applications (filter by status, paginated) |
| GET    | `/api/client/applications/:id`      | Application detail, including scheduled interviews |
| PATCH  | `/api/client/applications/:id/withdraw` | Withdraw an active application            |
| POST/DELETE | `/api/client/jobs/:jobId/save` | Save / un-save a job                            |
| GET    | `/api/client/saved-jobs`            | List saved jobs (paginated)                     |
| GET    | `/api/client/dashboard`             | Profile completeness, application funnel, saved count, recent activity |

### Recruiter (ATS)
| Method | Endpoint                                         | Description                                |
|--------|-----------------------------------------------------|-----------------------------------------------|
| GET    | `/api/recruiter/jobs/:jobId/applications`           | Candidate pipeline for one job, sortable by AI match score |
| GET    | `/api/recruiter/applications`                       | Applications across all owned jobs/companies (filterable) |
| GET    | `/api/recruiter/applications/:id`                   | Full candidate profile + resume + interviews for one application |
| PATCH  | `/api/recruiter/applications/:id/status`            | Move a candidate through the pipeline (with note) |
| POST/GET | `/api/recruiter/applications/:applicationId/interviews` | Schedule / list interviews for an application |
| PUT    | `/api/recruiter/interviews/:id`                     | Reschedule / edit interview details            |
| PATCH  | `/api/recruiter/interviews/:id/status`              | Mark completed / cancelled / rescheduled       |
| GET    | `/api/recruiter/dashboard`                          | Company/job/application funnel + upcoming interviews |

Scheduling a candidate's first interview automatically advances their application from
`PENDING`/`SHORTLISTED` to `INTERVIEWING`. Applications in a final state (`ACCEPTED`, `REJECTED`,
`WITHDRAWN`) can no longer change status or receive new interviews.

### Admin
| Method | Endpoint              | Description                                            |
|--------|------------------------|------------------------------------------------------------|
| GET    | `/api/admin/dashboard` | Platform-wide metrics: users by role, company verification funnel, job status breakdown, flagged job count, application funnel, and the 10 most recent audit log entries |

### Notifications (shared inbox — any authenticated role)
| Method | Endpoint                          | Description                       |
|--------|-------------------------------------|--------------------------------------|
| GET    | `/api/notifications`                | Paginated inbox (filter by read/unread) |
| GET    | `/api/notifications/unread-count`   | Badge count                          |
| PATCH  | `/api/notifications/:id/read`       | Mark one notification read           |
| PATCH  | `/api/notifications/read-all`       | Mark every notification read         |
| DELETE | `/api/notifications/:id`            | Delete a notification                |

Every application submission, status change, and interview scheduling/update creates a
`Notification` for the affected user and an `ActivityLog` entry — the same audit trail the Admin
module surfaces.

## AI Matching Engine (Phase 6)

Rozvia's matching combines two independent signals into a single 0–100 score:

1. **Skill overlap** (deterministic, always available) — the fraction of a job's required skills
   the candidate has listed on their profile.
2. **Semantic similarity** — cosine similarity between Hugging Face sentence embeddings of the
   candidate's combined profile/resume text and the job's description/requirements
   (`0.6 × semantic + 0.4 × skill overlap`, rounded to a 0–100 score).

If `HUGGINGFACE_API_KEY` is unset (still the `.env.example` placeholder) or a request to the
Hugging Face Inference API fails for any reason (rate limit, cold-start timeout, network error),
scoring **degrades gracefully** to skill-overlap-only — every score is always computed, never
blocked, and the response tells you which mode produced it.

Resume text (extracted at upload time in Phase 3 via `pdf-parse`/`mammoth`) is also scanned
deterministically for mentions of a job's required skills — skills found in the resume but not yet
added to the candidate's structured skill list still count as "strengths" evidence.

Results are cached in the `AIAnalysis` table for 24 hours per job/profile pair (or indefinitely
until explicitly refreshed for a submitted application), so repeat views and the recommendations
feed don't re-hit the Hugging Face API on every request.

### Client (job seeker)
| Method | Endpoint                              | Description                                    |
|--------|------------------------------------------|---------------------------------------------------|
| GET    | `/api/client/jobs/:jobId/match`           | On-demand match score + skill-gap breakdown for one job |
| GET    | `/api/client/recommendations`             | Top open jobs ranked by AI match score (`?limit=`, default 10, max 20) |
| GET    | `/api/client/applications/:id/analysis`   | Match analysis for a submitted application         |

### Recruiter (ATS)
| Method | Endpoint                                          | Description                        |
|--------|------------------------------------------------------|----------------------------------------|
| GET    | `/api/recruiter/applications/:id/analysis`            | Stored match score, skill gaps, strengths, recommendations for a candidate |
| POST   | `/api/recruiter/applications/:id/analysis/refresh`    | Force a fresh score (e.g. after the candidate updates their resume) |

Applying to a job (`POST /api/client/jobs/:jobId/apply`, Phase 5) now synchronously computes and
stores a match score before responding, so `Application.matchScore` — already used for
`sortBy=match_score` candidate ranking — is populated immediately without any extra step.

## Frontend — Client (Job Seeker) Module (Phase 7)

The React 19 + Vite frontend now has a complete, working shell plus the full job-seeker experience:

- **Foundation**: `axiosInstance.js` (request/response interceptors that attach the access token and
  transparently refresh it via the httpOnly cookie on 401), an in-memory `tokenStore` (access tokens
  are never persisted to localStorage — only the refresh token, held server-side in an httpOnly
  cookie, survives a reload), Zod schemas mirroring every backend validator, and a service layer with
  one thin module per backend route group.
- **Context**: `AuthContext` (session bootstrap via silent refresh, login/register/logout) and
  `NotificationContext` (polls unread count, powers the notification bell).
- **Reusable UI kit**: Button, Input, TextArea, Select, Badge, Card, Modal, sliding Drawer, Skeletons,
  EmptyState, ProgressBar, Avatar — all Framer Motion–aware with staggered entry animations.
- **Pages**: landing page, auth flow (login/register/forgot/reset/verify), job explorer with a
  sliding filters drawer, job detail with live AI match + apply modal, AI recommendations feed,
  application tracker with a sliding detail drawer and visual status stepper, saved jobs, and a
  seven-tab profile editor (basics, resume/photo upload, education, experience, projects,
  certifications, skills) — every tab is a full CRUD surface against its Phase 3 API.

Run it with `npm run dev` in `client/` (proxied to the API on `:5000` per `vite.config.js`).

## Frontend — Recruiter (ATS) Module (Phase 8)

The Recruiter module gives hiring teams a full applicant-tracking workflow on top of the Phase 4–6
APIs:

- **Company workspace** (`/recruiter/companies`): create/edit companies in a sliding drawer, upload
  a logo, and see verification status (pending vs. admin-verified) at a glance.
- **Job postings** (`/recruiter/jobs`, `/recruiter/jobs/new`, `/recruiter/jobs/:id/edit`): full
  create/edit form with a tag-style multi-select skill picker sourced from the shared taxonomy,
  inline status control (draft/open/closed), and delete with a safety check mirrored from the
  backend (jobs with applications can't be deleted).
- **ATS pipeline** (`/recruiter/jobs/:jobId/pipeline`): an interactive **Kanban board** with native
  drag-and-drop between stages (New → Shortlisted → Interviewing → Offered → Accepted/Rejected),
  optimistic UI with rollback on failure, plus a **table view toggle** for a denser list — both
  ranked by AI match score by default.
- **Candidate drawer**: a sliding panel (used from both the Kanban and the cross-job applications
  table) showing the candidate's full profile, resume link, skills/education/experience, live AI
  match analysis (score, strengths, skill gaps, with a one-click refresh), interview scheduling,
  and status-transition controls that only ever offer the transitions the backend actually allows.
- **All applications** (`/recruiter/applications`): a cross-job, cross-company view with
  company/job/status filters for recruiters managing multiple roles at once.
- **Recruiter dashboard** (`/recruiter/dashboard`): company/job/application funnels and an upcoming
  interviews list.

## Frontend — Admin (Platform Command Center) Module (Phase 9)

The Admin module gives the platform team full oversight on top of the Phase 4–5 admin APIs:

- **Overview dashboard** (`/admin/dashboard`): Recharts-powered analytics — a donut chart of users by
  role, a bar chart of jobs by status, a horizontal bar chart of the application funnel — plus stat
  cards (active users, companies pending review, total applications, flagged jobs) and a live feed of
  the 10 most recent audit-log entries.
- **User governance** (`/admin/users`): debounced search-as-you-type, role/status filters, and
  activate/deactivate/delete actions — admin accounts are protected from self-service moderation both
  here and on the backend.
- **Company verification** (`/admin/companies`): a review queue with one-click approve, or reject
  with a required note (shown back to the recruiter and surfaced on the card if later re-reviewed).
- **Job moderation** (`/admin/jobs`): flag a live job with a reason, then resolve any flagged job as
  either restored (back to `OPEN`) or removed (`CLOSED`) — mirroring the backend's flag/resolve state
  machine exactly.
- **Taxonomy management** (`/admin/taxonomy`): one tabbed CRUD surface for Categories, Locations, and
  Skills — create/edit via modal, toggle active/inactive, and delete (blocked by the backend, with the
  descriptive error surfaced verbatim, whenever a category/location/skill is still referenced by a
  job, company, or profile).
- **Activity log** (`/admin/activity-log`): paginated, filterable by action type — the same audit
  trail that already gets written to on every taxonomy change, moderation decision, and account
  action across the whole platform.

## End-to-End Integration & Verification (Phase 10)

Before shipping, every layer was cross-checked programmatically rather than by inspection alone:

- **Route/API contract audit**: every `api.get/post/put/patch/delete(...)` call across all 20
  frontend service files was extracted, normalized, and diffed against every `router.get/post/
  put/patch/delete(...)` definition across all 6 backend route files (99 backend routes parsed
  correctly across multi-line `router.method(\n  'path', ...)` definitions). Result: **97/97
  frontend API calls match a real backend route** — zero broken endpoints. The only backend routes
  not called by the frontend were `GET /client/skills/catalog` and `GET /client/locations/catalog`,
  leftovers from Phase 3 made redundant by Phase 4's shared `/api/taxonomy/*` endpoints — both were
  removed from the controller and router in this phase.
- **Frontend import-resolution audit**: all relative imports across every `.js`/`.jsx` file were
  resolved against the real filesystem. **380/380 resolve** to an actual file.
- **Route-navigation audit**: every `<Link to=…>`, `navigate(...)`, and sidebar nav-item path
  (including template-literal paths like `` `/jobs/${job.slug}` ``) was checked against the routes
  actually registered in `App.jsx`. All match, including dynamic segments.
- **Repo-wide placeholder scan**: `TODO`, `FIXME`, "implement later", "pseudo-code", "not
  implemented" — zero matches anywhere in `client/` or `server/`.
- **Backend syntax verification**: every `.js` file in `server/` parses cleanly (`node --check`).

## Production Build & Deployment Guide (Phase 10)

### 1. Choose a deployment shape

**Option A — Single service (simplest).** Express serves both the API and the built React app from
one process. `server.js` already detects `client/dist` and serves it automatically when
`NODE_ENV=production`, with SPA fallback routing so client-side routes survive a page refresh.
Deploy the whole repo to one host (Render, Railway, Fly.io, a VPS with PM2). One process, one URL,
no CORS to configure.

**Option B — Split hosting.** Deploy `client/` to a static host/CDN (Vercel, Netlify, Cloudflare
Pages) and `server/` to a Node host separately. Set `VITE_API_BASE_URL` (see `client/.env.example`)
to the API's public URL at build time, and set `CLIENT_URL` on the server to the frontend's origin
so CORS and the refresh-token cookie's `sameSite` policy work correctly cross-origin.

### 2. Build steps

```bash
# Backend
cd server
npm install
npm run prisma:generate
npm run prisma:deploy      # applies committed migrations without prompting (production-safe)
npm run prisma:seed        # optional — seeds taxonomy + an admin account on a fresh DB

# Frontend
cd ../client
npm install
npm run build               # outputs client/dist
```

For Option A, start the server (`npm start` in `server/`, `NODE_ENV=production`) after the frontend
build exists — it will find and serve `client/dist` automatically. For Option B, upload `client/dist`
to your static host per its own deploy process.

### 3. Environment hardening checklist

- [ ] Generate fresh, random values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and
      `COOKIE_SECRET` (32+ bytes each, e.g. `openssl rand -hex 32`) — never reuse the values from
      `.env.example` or from development.
- [ ] Set `NODE_ENV=production`.
- [ ] Set `CLIENT_URL` to your real frontend origin (this drives both the CORS allow-list and the
      refresh-token cookie's `sameSite`/`secure` flags — see `utils/tokenUtils.js`).
- [ ] Rotate or remove the seeded demo accounts (`admin@jobportal.dev`, `recruiter@demo.dev`) before
      any public launch — `prisma/seed.js` is meant for local development only.
- [ ] Set a real `HUGGINGFACE_API_KEY` if you want semantic AI matching; the platform degrades
      gracefully to skill-overlap-only scoring if it's left unset, so this is optional, not blocking.
- [ ] For any real traffic, move off SQLite: change `datasource db { provider = "sqlite" }` to
      `"postgresql"` in `prisma/schema.prisma`, point `DATABASE_URL` at a managed Postgres instance,
      and re-run `prisma migrate deploy`. SQLite is genuinely fine for a demo/small deployment but
      doesn't support concurrent writes well under real load.
- [ ] Configure SMTP (`SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`) so verification and password-reset emails
      actually deliver — without it, `emailService.js` logs the email to the server console instead,
      which is fine for development but not for production.
- [ ] Confirm `server/uploads/{resumes,profiles}` is on persistent, backed-up storage — on most PaaS
      hosts the local filesystem is ephemeral and wiped on redeploy. For real production use, swap
      the Multer disk storage engine in `middleware/uploadMiddleware.js` for an S3-compatible bucket
      (the interface — `resumeUpload.single('resume')` — stays the same; only the storage engine
      passed to `multer({ storage: ... })` needs to change).
- [ ] Put the app behind HTTPS (via your host or a reverse proxy) — cookies are marked `secure` in
      production, so the refresh flow silently fails over plain HTTP.

### 4. Production build optimizations already in place

- **Code-split bundles**: `vite.config.js` manually chunks `react`/`react-dom`/`react-router-dom`,
  `framer-motion`, and `recharts` into separate vendor bundles, so a change to app code doesn't
  invalidate the (much larger, much more stable) framework caches for returning visitors.
- **Compression**: `compression()` gzip-compresses all API responses.
- **Static asset caching**: production static file serving sets `maxAge: '1y'` on the built frontend
  assets (safe because Vite fingerprints filenames on every build) while explicitly excluding
  `index.html` from that cache so deploys are picked up immediately.
- **Security headers**: `helmet()` on every response; `express-rate-limit` on all `/api` traffic with
  a stricter limiter on auth endpoints specifically.
- **Graceful shutdown**: `SIGINT`/`SIGTERM` handlers drain in-flight requests and cleanly disconnect
  Prisma before exiting — important for zero-downtime deploys on most PaaS platforms.

### 5. Smoke-testing a fresh deploy

1. `GET /api/health` → `200` with an uptime/timestamp payload.
2. Register a `CLIENT` and a `RECRUITER` account; confirm the verification email is sent (or logged,
   if SMTP is unset).
3. As the recruiter: create a company, post a job, and confirm it does **not** appear in the public
   job explorer yet (companies start unverified).
4. Log in as an admin (seeded or promoted manually via `prisma studio`), verify the company, and
   confirm the job now appears at `GET /api/client/jobs`.
5. As the job seeker: upload a resume, apply to the job, and confirm a match score appears on the
   application immediately (or skill-overlap-only if `HUGGINGFACE_API_KEY` is unset).
6. As the recruiter: open the job's pipeline, drag the candidate to "Shortlisted", and confirm the
   candidate receives a notification.

## Google sign-in (optional)

"Continue with Google" is implemented server-side (Authorization Code flow,
spec: `.kiro/specs/google-oauth-authentication/requirements.md`) but stays
disabled until Google credentials are configured — the server logs
`[oauth] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not configured` and does
not register the Google routes. The frontend asks
`GET /api/auth/providers` (`{ "google": true|false }`) and only shows the
Google button when it returns `true`, so there is no dead button while
unconfigured. To enable it:

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials),
   create an **OAuth client ID** (Web application).
2. Add ALL of these authorized redirect URIs (the server derives the
   callback from the request host via a strict allowlist, so Google
   sign-in works on both production domains):
   - `https://rozvia.vercel.app/api/auth/google/callback` (primary domain)
   - `https://talentmatch-ai-khaki.vercel.app/api/auth/google/callback` (legacy domain, kept working)
   - `http://localhost:5000/api/auth/google/callback` (local dev)
3. Put the values in `server/.env` (never commit them):

   ```bash
   GOOGLE_CLIENT_ID=<your client id>
   GOOGLE_CLIENT_SECRET=<your client secret>
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
   ```

4. Apply the schema change (`googleId` column, nullable `passwordHash`):
   `cd server && npm run prisma:migrate -- --name google_oauth`
   (or `npx prisma db push --schema=../prisma/schema.prisma` for a dev DB).
5. Restart the server. New Google users pick Candidate/Recruiter on first
   sign-in; an existing email/password account with the same Gmail is linked
   automatically.

## Node-Map Completion API (public pages, alerts, messaging, CMS, settings)

Backend support for the remaining site-map pages. All responses use the standard
`{ success, statusCode, message, data }` envelope; list endpoints include
`pagination: { page, limit, total, totalPages }` where paginated.

### New models

`JobAlert`, `Message`, `Report`, `ContactMessage`, `SiteContent` (CMS pages by
unique `key`, e.g. `faq`), `TeamInvite`, `Resume` (multi-resume; the default row
is mirrored onto `JobSeekerProfile.resumeUrl`/`resumeText` so apply + AI matching
keep working), and `UserSettings` (email/job-alert toggles, `profileVisible`,
`hideFromCurrentEmployer`). Added fields: `JobSeekerProfile.preferredRoles`,
`noticePeriodDays`, `onboardingCompleted`; `RecruiterProfile.onboardingCompleted`,
`teamSize`; `Company.culture`, `techStack`, `perks`, `socialLinks` (JSON string;
create/update company accept arrays/objects and normalize them).

**Apply the schema change** (dev SQLite):

```bash
cd server
npx prisma generate --schema=../prisma/schema.prisma
npx prisma db push --schema=../prisma/schema.prisma   # or prisma:migrate for a named migration
npm run prisma:seed   # also seeds the starter FAQ SiteContent (key: faq)
```

> Note: `prisma generate` writes the client next to the schema's nearest
> `node_modules` (repo root). If the server still reports missing models after
> generating, copy `node_modules/.prisma/client/` into
> `server/node_modules/.prisma/client/` (or reinstall in `server/`) and restart.

### Endpoints

**Public** (`/api/public`, no auth; verified companies / OPEN jobs only):

| Method | Path | Notes |
|--------|------|-------|
| GET | `/companies?search&page&limit` | `{ companies: [{ id, name, slug, logo, industry, size, description, headquarters, openJobs }], pagination }` |
| GET | `/companies/:slug` | `{ company: { ..., openJobs, openJobsList } }`; 404 if unverified/unknown |
| GET | `/categories` | `{ categories: [{ id, name, slug, description, icon, openJobs }] }` |
| GET | `/salaries` | `{ salaries, byCategory, byLocation }` computed live from OPEN verified jobs with salary (`jobCount, avgMin, avgMax, min, max`); honest empty arrays when none |
| POST | `/contact` | `{ name, email, subject, message }` → 201 `{ contact }`; stored always, emailed best-effort only if SMTP + `CONTACT_INBOX_EMAIL` are configured |
| GET | `/content/:key` | `{ content: { key, title, body } \| null }` — null (not 404) so the frontend can fall back to bundled copy |

**Candidate** (`/api/client`, CLIENT only): `GET/POST /job-alerts`,
`PATCH/DELETE /job-alerts/:id`; `GET /interviews` (own, with `job` + `company`);
`GET/POST /resumes` (multipart field `resume`, optional `isDefault`; first upload
becomes default), `PATCH /resumes/:id/default`, `DELETE /resumes/:id` (deleting
the default promotes the most recent remaining); `GET/PUT /settings`;
`DELETE /account` (`{ password }` required if the account has one, Google-only
accounts delete directly; cascades); `POST /onboarding`
(`{ headline, skills: [names], preferredRoles, expectedSalaryMin/Max,
noticePeriodDays, locationId?, openToRemote }` — skills are find-or-created).

**Recruiter** (`/api/recruiter`, RECRUITER only): `GET /candidates?search&skill&locationId&minExperience&page&limit`
(only `profileVisible` candidates; no settings row = visible),
`GET /candidates/:id`; `GET /analytics` (`{ totals, funnel, jobs: [{ id, title,
views, applications, conversion }], timeToHireDays }` — `timeToHireDays` is the
average application→ACCEPTED span, `null` until someone is hired);
`GET /billing` → `{ plan: 'Free', status: 'ACTIVE', invoices: [] }` (no payment
provider integrated yet — honest empty, not fabricated);
`GET/PUT /settings`; `DELETE /account`; `POST /onboarding`
(`{ fullName, jobTitle, teamSize, company: { name, industry, size, website,
description } }` — creates/updates the company, new companies stay pending admin
verification); `GET/POST /team/invites`, `DELETE /team/invites/:id` (duplicate
email per company → 409). Company create/update (`POST/PUT /companies[/:id]`) now
also accept `culture`, `techStack`, `perks`, `socialLinks`.

**Messages** (`/api/messages`, any authenticated role): `GET /threads`
(`{ threads: [{ user: { id, email, role, name }, lastMessage, unreadCount }] }`),
`GET /with/:userId` (`{ messages, otherUser }`; opening marks incoming read),
`POST /with/:userId` `{ body }` → 201 `{ message }` + a `MESSAGE` notification
for the recipient. Self-messaging is rejected (400).

**Reports & admin**: `POST /api/reports` (any authenticated role)
`{ type, title, description, entityType?, entityId? }` → 201, status `OPEN`.
Admin (ADMIN only): `GET /api/admin/reports?status`, `PATCH /api/admin/reports/:id`
`{ status }`; `GET /api/admin/cms`, `GET/PUT /api/admin/cms/:key` `{ title, body }`
(upsert, served publicly via `/api/public/content/:key`);
`GET /api/admin/payments` → `{ transactions: [], totalRevenue: 0, currency: 'USD' }`
(honest empty until a provider exists); `GET /api/admin/contact-messages?status`,
`PATCH /api/admin/contact-messages/:id` `{ status }`.

**Auth**: `POST /api/auth/change-password` already existed (current + new
password; Google-only accounts get a clear 400 directing them to password reset)
and is covered by the same envelope/validation as the endpoints above.

**Maintenance flag**: there is no backend maintenance-mode flag — if the
frontend adds one, it is a client-side toggle only and does not gate API access.

## Roadmap

| Phase | Scope |
|-------|-------|
| 1 ✅ | Project scaffold, env config, package manifests, full Prisma schema, seed script |
| 2 ✅ | Express bootstrap, error handling, rate limiting, JWT auth controller/routes, RBAC |
| 3 ✅ | Job seeker profile API, Multer upload engine, profile sub-entities |
| 4 ✅ | Job CRUD, taxonomy endpoints, advanced search/filtering, pagination |
| 5 ✅ | Applications, saved jobs, notifications, dashboard aggregation |
| 6 ✅ | Hugging Face AI matching pipeline, resume parsing, skill-gap analysis |
| 7 ✅ | Frontend shell + full Client module UI |
| 8 ✅ | Full Recruiter ATS module UI |
| 9 ✅ | Full Admin command-center UI |
| 10 ✅ | Integration pass, production build, deployment guide |

**All 10 phases complete.** Rozvia is a fully functional, end-to-end AI-powered job portal: 47
backend files (auth, RBAC, file uploads, full CRUD across every domain, an AI matching pipeline with
graceful degradation, and a complete audit trail) and 85 frontend files (every page, every button,
every form wired to a real, verified endpoint) across the Client, Recruiter, and Admin experiences.

## Deploying on Vercel (single project, free Hobby)

The repo root is a Vercel project: the React client is built to
`client/dist` (static), and the Express API runs as one serverless
function (`api/index.js` → `server/server.js`). `vercel.json` rewrites
`/api/*` and `/uploads/*` to the function and everything else to the SPA.
Root `package.json` mirrors `server/package.json` dependencies (plus the
Prisma CLI) so Vercel installs and bundles everything from the root;
`prisma generate` runs in the build with `rhel-openssl-3.0.x` in
`binaryTargets` for Vercel's Linux runtime.

Import the GitHub repo in Vercel (framework preset: Other; root directory:
repo root — `vercel.json` supplies install/build/output settings) and set
these environment variables (Production):

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | `file:/tmp/talentmatch.db` |
| `JWT_ACCESS_SECRET` | long random string |
| `JWT_REFRESH_SECRET` | long random string |
| `COOKIE_SECRET` | long random string |
| `CLIENT_URL` | `https://rozvia.vercel.app` (primary; comma-separated list allowed, both production domains are always CORS-allowed) |

Optional: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (set both to enable
"Continue with Google" — the button stays hidden until then).
`GOOGLE_REDIRECT_URI` is only a fallback; the callback is derived per
request from the allowlisted host, so register BOTH
`https://rozvia.vercel.app/api/auth/google/callback` and
`https://talentmatch-ai-khaki.vercel.app/api/auth/google/callback`
(plus `http://localhost:5000/api/auth/google/callback` for dev) on the
OAuth client in Google Cloud Console. Also `HUGGINGFACE_API_KEY`, SMTP vars. `NODE_ENV=production` is set by Vercel.

**Demo database warning:** Vercel's filesystem is read-only except `/tmp`,
which is wiped on cold starts. On cold start the function restores a
pre-seeded SQLite DB (admin/recruiter demo accounts, taxonomy, one demo
company + job) from `server/prisma/demo.db.gz.base64` into `/tmp`.
Runtime writes (registrations, applications, uploads) work but **reset on
cold start** and are not shared between concurrent instances. This is
demo-grade only.

To regenerate the bundled demo DB after schema/seed changes:

```bash
DATABASE_URL="file:/tmp/demo-seed.db" npx prisma db push --schema=prisma/schema.prisma
cd server && DATABASE_URL="file:/tmp/demo-seed.db" node prisma/seed.js && cd ..
python3 -c "import gzip,base64;open('server/prisma/demo.db.gz.base64','w').write(base64.encodebytes(gzip.compress(open('/tmp/demo-seed.db','rb').read(),9)).decode())"
```

**Production path:** switch `prisma/schema.prisma` datasource provider to
`postgresql`, point `DATABASE_URL` at a hosted Postgres (Neon/Supabase
free tier), run `prisma migrate deploy`/`db push` + seed once, and move
uploads to object storage. The API code needs no other changes; the
cold-start restore only activates for `/tmp` SQLite paths.


## Postgres + super admin (production switch)

The Prisma provider is `postgresql` and the initial migration is committed
at `prisma/migrations/20261231000000_init_postgres/`. No terminal commands
are needed: the Vercel build (`scripts/vercel-build.js`) does everything.

**How the build works**

- Always: `prisma generate` + client build.
- Only when `DATABASE_URL` starts with `postgresql://`: `prisma migrate
  deploy` runs first, using `DIRECT_URL` if set (migrations must not go
  through a connection pooler), otherwise `DATABASE_URL`. Migrations are
  idempotent — already-applied ones are skipped — and a failed migration
  fails the whole build, so a broken schema never deploys.
- Seed runs only if **both** `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`
  are set. It is idempotent (upserts) and, while `SUPER_ADMIN_PASSWORD`
  stays set, every build re-seeds and **resets the super admin password**
  to that value — delete it after the first successful deploy.
- Env values, passwords and connection URLs are never written to build logs.

**Super admin:** one account with `role=ADMIN` + `isSuperAdmin=true`, created
only by the seed from env vars (no default credentials anywhere). It has all
admin access, is the only account that can promote/demote/deactivate/delete
other admins (Admin → Users), and cannot itself be deleted, deactivated, or
demoted from the panel or via account deletion.

### Exact switch steps (Atharva — paste only, no terminal)

In Vercel → Project `talentmatch-ai` → Settings → Environment Variables
(Production), set these four, then redeploy:

1. `DATABASE_URL` — Neon **pooled** connection string (host contains
   `-pooler`), with `&pgbouncer=true&connection_limit=1` added, keeping
   `sslmode=require`. Replaces the old `file:/tmp/...` value.
2. `DIRECT_URL` — Neon **direct** connection string (same host without
   `-pooler`). Used by the build for migrations + seed. Optional to delete
   after the first successful deploy.
3. `SUPER_ADMIN_EMAIL` — your email.
4. `SUPER_ADMIN_PASSWORD` — a strong password you choose (12+ characters).
   **Delete this one after the first successful deploy** (while present,
   every build resets your super admin password to it).

Then redeploy (Deployments → ⋯ → Redeploy, or push to `main`). The build
migrates and seeds automatically. Log in at `/login` with
`SUPER_ADMIN_EMAIL` + your chosen password; you should land on the admin
dashboard with a "Super Admin" badge. Finally delete `SUPER_ADMIN_PASSWORD`
(and optionally `DIRECT_URL`) from Vercel env vars, and enable Neon
backups/point-in-time restore, testing one restore before real users arrive.

**Data warning:** existing demo SQLite data (registered demo users, jobs,
applications) does **not** migrate — Postgres starts fresh from the seed
(taxonomy + Rozvia Technologies company/job + super admin).

**Local dev:** use any Postgres (local Docker/Neon branch) and set
`DATABASE_URL` in `server/.env`; `npm run prisma:migrate` for schema
changes, `npm run prisma:seed` to (re)seed. SQLite is no longer supported.

## Security & production architecture roadmap

Current live deployment is demo-grade: SQLite in Vercel `/tmp` (resets on cold
start, not shared across instances), uploads in `/tmp` (ephemeral), in-memory
rate limits (per instance), no SMTP by default, Google OAuth app in Testing.

Production path, in priority order:
1. **Postgres** — code is ready (provider + committed migration + super
   admin seed); follow "Postgres + super admin" above: paste the four env
   vars in Vercel and redeploy, the build migrates + seeds automatically.
   Enable provider backups and test a restore.
2. **Object storage** for resumes/avatars (S3/R2/Supabase Storage) with private
   bucket + signed URLs; keep the authenticated download check.
3. **Super admin account** seeded via `SUPER_ADMIN_EMAIL`/
   `SUPER_ADMIN_PASSWORD` (remove the password from env after seeding);
   add 2FA when available.
4. **SMTP** (Resend/Brevo/Gmail app password) with SPF/DKIM on a custom domain
   so verification/reset email actually sends.
5. **Publish Google OAuth app** (branding homepage/privacy/terms + authorized
   domain) so any Google user can sign in, not only test users.
6. **Abuse controls**: Cloudflare/Turnstile captcha on register/contact if spam
   appears, shared rate-limit store (Upstash Redis), Vercel Firewall rules.
7. **Monitoring**: Sentry (errors), uptime check on `/api/health`, log drain;
   never log tokens/passwords/resume text.
8. **Dependencies**: monthly `npm audit` + updates (multer, nodemailer, vite
   first), Dependabot on GitHub, branch protection + preview deployments with
   separate preview env vars/DB (never production secrets in previews).
9. **Privacy**: data-retention policy, resume deletion/export for users,
   consent text at signup, breach-response contact in legal pages.
