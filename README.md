# DevTrack

**A shared-workspace bug and issue management system built with the MERN stack.**

DevTrack gives a small software team one place to report, prioritize, search, update, and review issues. The application combines cookie-based authentication, protected issue APIs, a responsive React client, and a live analytics dashboard.

> Assessment project: Frigga Cloud Software Developer Intern. The manually captured, visually reviewed application screenshots are included in [Screenshots](#screenshots).

## Problem and solution

Issue details often become scattered across messages and spreadsheets, making status and ownership difficult to track. DevTrack provides a single shared workspace with searchable, filterable issues, controlled status/priority values, and an analytics snapshot so collaborators can follow current work without introducing organization or role-management complexity.

## Features

- Register, sign in, restore session, and log out using HttpOnly cookie authentication.
- Create, browse, edit, and delete shared issues.
- Search issue titles/descriptions; filter by status and priority; sort and paginate.
- Show issue reporter and optional assignee using safe public user fields.
- Display actual workspace counts, status/priority charts, completion rate, and the five most recently updated issues.
- Responsive layouts, accessible loading/error/empty states, and protected page routes.
- Debounced issue search, cancellable list/dashboard requests, and lazy-loaded protected pages.

## Technology

| Area | Stack |
|---|---|
| Client | React 19, Vite, React Router, Tailwind CSS, Lucide React, Recharts |
| Server | Node.js, Express 5, Mongoose |
| Data | MongoDB |
| Validation and authentication | Zod, bcrypt, jsonwebtoken, HttpOnly cookies |
| Tests | Node.js test runner, Vitest, Testing Library, MongoMemoryServer |

## Architecture

```mermaid
flowchart LR
  Browser["React client<br/>Vite + Router + Tailwind"] -->|"credentialed /api requests"| API["Express API"]
  API --> Auth["Auth middleware<br/>JWT cookie + CSRF"]
  API --> Validate["Zod validation"]
  Auth --> Controllers["Controllers"]
  Validate --> Controllers
  Controllers --> Models["Mongoose models<br/>User / Issue"]
  Models --> DB[(MongoDB)]
  Controllers --> Analytics["Analytics aggregation"]
  Analytics --> DB
  Browser --> Charts["Dashboard charts<br/>lazy-loaded Recharts"]
```

The client uses a centralized fetch API module and an in-memory authentication context. The server separates routes, middleware, validators, controllers, models, and configuration. The Vite development server proxies `/api` requests to the local Express server.

### Repository structure

```text
DevTrack/
├── README.md
├── client/
│   ├── public/
│   └── src/
│       ├── components/       # Layout, navigation, form and state components
│       ├── features/
│       │   ├── analytics/    # Dashboard and analytics tests
│       │   ├── auth/         # Auth forms, provider and route protection
│       │   └── issues/       # Issue pages, forms and list state
│       ├── lib/              # Centralized API client and tests
│       └── test/             # Vitest setup
├── docs/
│   ├── CODEZERO_USAGE.md     # Commit-backed activity summary; missing evidence noted
│   ├── SUBMISSION_CHECKLIST.md
│   └── screenshots/
│       └── README.md         # Manual screenshot capture checklist
└── server/
    ├── config/               # Auth and database configuration
    ├── controllers/
    ├── middleware/
    ├── models/
    ├── routes/
    ├── validators/
    └── test/                 # Isolated backend integration tests
```

## Prerequisites

- Node.js `^22.12.0`, `^24.0.0`, or `>=26.0.0`. The installed Vite 8.4.4 accepts `^20.19.0 || >=22.12.0`, but installed Vitest 5.1.2 requires `^22.12.0 || ^24.0.0 || >=26.0.0`; therefore use a version in Vitest's supported range.
- npm.
- MongoDB Community Server locally or a MongoDB deployment you control.
- Git.

## Local setup

Clone the repository and enter its root directory:

```sh
git clone https://github.com/vinitdongare45/DevTrack.git
cd DevTrack
```

### 1. Configure the backend

```sh
npm --prefix server install
```

Copy `server/.env.example` to `server/.env` and set values for your local environment. The committed example contains safe placeholders:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/devtrack
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=900
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
```

Replace the JWT placeholder with a random secret of at least 32 bytes. For example:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the actual `.env` file private and out of version control. `JWT_EXPIRES_IN` is between 60 and 3600 seconds and defaults to 900 seconds. `CLIENT_ORIGIN` must match the browser origin exactly.

### 2. Configure and run the client

In another terminal:

```sh
npm --prefix client install
npm --prefix client run dev
```

The default Vite address is `http://localhost:5173`; its `/api` proxy targets `http://localhost:5000`.

### 3. Start the server

Ensure MongoDB is available at the configured URI, then run:

```sh
npm --prefix server run dev
```

The API listens on port 5000 by default. `npm --prefix server start` runs without the development file watcher. `GET /api/health` is the health endpoint.

## API reference

All routes are mounted under `/api`. Request/response bodies are JSON except for `204` responses.

| Method | Endpoint | Authentication | Description / success |
|---|---|---|---|
| `GET` | `/health` | None | Health status (`200`) |
| `POST` | `/auth/register` | CSRF origin check | Create account (`201`), set cookie |
| `POST` | `/auth/login` | CSRF origin check | Sign in (`200`), set cookie |
| `POST` | `/auth/logout` | CSRF origin check | Revoke current token and clear cookie (`204`) |
| `GET` | `/auth/me` | JWT cookie | Current public user (`200`) |
| `POST` | `/issues` | JWT cookie + CSRF | Create issue (`201`) |
| `GET` | `/issues` | JWT cookie | Search/list issues (`200`) |
| `GET` | `/issues/:id` | JWT cookie | Read issue (`200`) |
| `PATCH` | `/issues/:id` | JWT cookie + CSRF | Update issue (`200`) |
| `DELETE` | `/issues/:id` | JWT cookie + CSRF | Delete issue (`204`) |
| `GET` | `/analytics/summary` | JWT cookie | Workspace aggregate (`200`) |

Issue creation requires `title`; `description`, `status`, `priority`, and optional `assignee` are accepted. The API sets `reporter` from the authenticated user. Status is `open`, `in-progress`, `resolved`, or `closed`; priority is `low`, `medium`, `high`, or `critical`. Unknown fields and invalid values are rejected.

`GET /issues` accepts `q`, `status`, `priority`, `assignee`, `page`, `limit`, `sortBy`, and `sortOrder`. Defaults are page 1, limit 10, `createdAt`, descending; maximum limit is 100. Search is sanitized MongoDB text search, not arbitrary regex/substring matching. Sorting uses an `_id` tie-breaker. The response includes `{ data, meta: { page, limit, total, totalPages } }`.

The analytics response is `{ data: { totalIssues, statusCounts, priorityCounts, completionRate, recentlyUpdated } }`. Completion rate is `(resolved + closed) / totalIssues * 100`, with zero for an empty workspace. The `recentlyUpdated` list is a safe, deterministic list of up to five recent issues, not a full activity history.

All authenticated users share one workspace; there are no organizations or role-based permissions. Populated reporter/assignee objects expose only `_id`, `name`, and `email`.

## Security implementation and limitations

- Passwords are hashed with bcrypt; password hashes and token version are not included in public user responses.
- HS256 JWTs are short-lived and stored only in an HttpOnly cookie, with `SameSite=Lax` and `Secure` in production. Issuer/audience and expiry are checked; logout increments the user's token version, invalidating previously issued tokens for that user.
- Mutating cookie-authenticated requests require a matching `Origin` (or `Referer`) against `CLIENT_ORIGIN`.
- Zod schemas validate bodies, route parameters, and query parameters; strict object schemas reject unknown input.
- Authentication login and registration use separate in-memory per-process rate limits (10 requests per 15-minute window per direct socket IP), return `429` and `Retry-After`, expire old entries, and cap each map at 5,000 active entries. The app does not trust forwarded IP headers. This limiter is not distributed; production should use appropriate controls at a trusted edge and deliberately configure proxy trust if deployed behind a proxy.
- JSON bodies are limited to 100 KB with a consistent `413` response. Centralized error handling avoids returning internal 5xx details.
- Client API requests use credentials but never persist JWTs in local storage. Session-generation checks prevent stale protected 401 responses from clearing a newer session; AbortController cancels applicable out-of-date list/dashboard requests.

These are implementation safeguards, not a claim that the application is completely secure. The project has not undergone penetration testing or an independent formal security certification. Production deployment still requires secure secret management, HTTPS, database access controls/backups, monitored rate limiting, and operational review.

## Performance and verified checks

Phase 6 moved protected routes into lazy-loaded chunks, including a separate dashboard/Recharts chunk. **Bundle size is not a measurement of actual page-load speed.**

| Measurement | Before | After |
|---|---:|---:|
| Initial JavaScript, minified | 821.67 KB | 360.12 KB |
| Initial JavaScript, gzip | 240.69 KB | 112.12 KB |
| Initial bundle reduction | — | approximately 56.17% |
| Lazy dashboard chunk, minified | — | 444.41 KB |
| Lazy dashboard chunk, gzip | — | 125.24 KB |

Phase 7 verification on the documentation branch: backend **23/23** and frontend **23/23** tests passed (**46/46 total**); ESLint passed; production build passed without warnings; both dependency audits reported **0 vulnerabilities**; and `git diff --check` was clean. Bundle output matched the Phase 6 figures above: initial JS 360.12 kB minified / 112.12 kB gzip and dashboard chunk 444.41 kB / 125.24 kB gzip.

### Run tests and checks

```sh
npm --prefix server test
npm --prefix client run test -- --run
npm --prefix client run lint
npm --prefix client run build
npm --prefix client audit
npm --prefix server audit
git diff --check
```

Backend integration tests use MongoMemoryServer and must not be pointed at the application or Atlas demonstration database.

## Screenshots

All eight application screenshots were manually captured and visually reviewed. They are stored in [`docs/screenshots/`](docs/screenshots/README.md).

### Analytics dashboard

![Analytics dashboard showing issue summary cards, status and priority charts, and recently updated issues](docs/screenshots/analytics-dashboard.png)

### Issue management

![Issue management page showing the searchable and filterable shared issue list](docs/screenshots/issue-management.png)

### Authentication and issue workflows

![Login page with email and password fields](docs/screenshots/login.png)

![Registration page with account creation fields](docs/screenshots/registration.png)

![Issue creation form with title, description, status, and priority inputs](docs/screenshots/issue-creation.png)

![Issue detail page showing its description, status, priority, reporter, and assignee](docs/screenshots/issue-details.png)

![Issue management application displayed in a mobile-sized responsive layout](docs/screenshots/mobile-responsive.png)

![Login page displaying a safe invalid-credentials validation message](docs/screenshots/invalid-login.png)

## Known limitations

- One shared workspace; no organization/role model.
- No user-directory endpoint; assignment uses a known user ID rather than a user picker.
- The authentication rate limiter is process-local and cannot coordinate across instances.
- Search uses MongoDB text indexing and does not provide arbitrary substring matching.
- Analytics provides aggregate current counts and recent updates, not historical activity.
- Screenshots, public repository visibility, deployment URL, and a live manual UI walkthrough remain to be verified/captured for submission.

## Future improvements

- Add a user directory and assignee selector with explicit authorization design.
- Use a shared rate-limit store and trusted proxy configuration for multi-instance production.
- Add deployment automation, monitoring, backups, and operational health checks.
- Consider historical analytics/activity records and richer test/browser accessibility coverage.
- Capture and maintain real application screenshots as the UI evolves.

## Assessment documentation

- [CodeZero usage evidence](docs/CODEZERO_USAGE.md)
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md)
- [Screenshot capture checklist](docs/screenshots/README.md)
