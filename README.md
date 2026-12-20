# DevTrack

DevTrack is a MERN stack application. The backend foundation uses Node.js, Express, and MongoDB; the frontend is a Vite React app.

## Backend setup

Prerequisites: Node.js and a MongoDB instance.

1. Install the backend dependencies:

   ```sh
   npm --prefix server install
   ```

2. Create `server/.env` from `server/.env.example`. Set `MONGODB_URI` to your application database and replace the `JWT_SECRET` placeholder with a random value of at least 32 bytes. You can generate one with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Keep `server/.env` private and never commit real credentials. `JWT_EXPIRES_IN` is the token lifetime in seconds and must be between 60 and 3600; it defaults to 900 seconds. `CLIENT_ORIGIN` must exactly match the browser-facing frontend origin (the Vite default is `http://localhost:5173`).

3. Start the backend in development mode:

   ```sh
   npm --prefix server run dev
   ```

   The API listens on port 5000 by default. `GET /api/health` returns the backend health status.

To start the backend without file watching, run `npm --prefix server start`.

## Authentication API

Authentication uses bcrypt-hashed passwords and short-lived HS256 JWTs in the `devtrack_token` HttpOnly cookie. The cookie uses `SameSite=Lax`; it is marked `Secure` in production. The token is not returned in JSON or stored in browser local storage. Logout increments the user's token version, revoking previously issued tokens as well as clearing the current cookie. For cookie-authenticated state-changing requests, send an `Origin` (or `Referer`) matching `CLIENT_ORIGIN`; requests with missing or different origins are rejected. This CSRF check is applied to auth `POST` routes and issue mutations.

All request bodies are JSON. Successful registration and login return a public user object without its password hash:

```json
{
  "user": {
    "_id": "user-id",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

| Method and path | Request body | Result |
| --- | --- | --- |
| `POST /api/auth/register` | `{"name":"Ada Lovelace","email":"ada@example.com","password":"at-least-8-characters"}` | `201`, sets the auth cookie and returns `{ "user": ... }`; duplicate email returns `409`. |
| `POST /api/auth/login` | `{"email":"ada@example.com","password":"at-least-8-characters"}` | `200`, sets the auth cookie and returns `{ "user": ... }`; invalid credentials return a generic `401`. |
| `POST /api/auth/logout` | none | `204`, expires the auth cookie. |
| `GET /api/auth/me` | none | `200`, returns the authenticated `{ "user": ... }`; absent, invalid, or expired cookie returns `401`. |

Invalid bodies return `400` with field-level validation details. Mutating auth requests with a missing or untrusted origin return `403`. Unexpected server failures return a generic `500` message.

Authentication requests are rate limited in memory per direct socket IP (the server does not trust `X-Forwarded-For` or enable Express proxy trust): login and registration each allow 10 requests per 15-minute window. Excess requests return `429` with `Retry-After`. Expired entries are removed during limiter requests, and each limiter is capped at 5,000 active IP entries; while full, new IPs are temporarily rejected until an entry expires. This is a per-process safeguard, not a distributed limit, and production deployments should also configure rate limiting at a trusted edge. JSON request bodies are capped at 100 KB; larger JSON payloads receive `413` with `{"message":"Request body too large"}`.

## Database models

- `User`: trimmed name, lowercase unique email, hidden `passwordHash`, and Mongoose timestamps.
- `Issue`: title, description, status (`open`, `in-progress`, `resolved`, `closed`), priority (`low`, `medium`, `high`, `critical`), required reporter and optional assignee references to `User`, and timestamps.

The authentication and issue endpoints are connected to the client frontend described below.

## Issue API

Every `/api/issues` endpoint requires a valid `devtrack_token` cookie. All authenticated users work in one shared issue workspace; issues are not restricted to their reporter or assignee. `POST`, `PATCH`, and `DELETE` also require an `Origin` (or `Referer`) that matches `CLIENT_ORIGIN`, otherwise the existing CSRF protection returns `403`.

Create an issue with `POST /api/issues`:

```json
{
  "title": "Login form fails on Safari",
  "description": "Submitting valid credentials leaves the form loading.",
  "status": "open",
  "priority": "high",
  "assignee": "65a000000000000000000001"
}
```

Only `title` is required. `description`, `status`, `priority`, and `assignee` are optional; defaults are an empty description, `open`, and `medium`. Set `assignee` to `null` to leave the issue unassigned. The API always sets `reporter` from the authenticated user; reporter and other unknown fields supplied by clients are rejected.

| Method and path | Behavior | Successful response |
| --- | --- | --- |
| `POST /api/issues` | Create an issue; optional assignee must identify an existing user. | `201` with `{ "data": issue }` |
| `GET /api/issues` | List shared issues with search, filters, sorting, and pagination. | `200` with `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }` |
| `GET /api/issues/:id` | Retrieve one issue. | `200` with `{ "data": issue }` |
| `PATCH /api/issues/:id` | Update one or more supplied allowlisted fields; empty updates are rejected. Set `assignee` to `null` to clear it. | `200` with `{ "data": issue }` |
| `DELETE /api/issues/:id` | Delete one issue. | `204` with no response body |

Issue responses populate reporter and assignee with only `_id`, `name`, and `email`. They never include password hashes or token version values. Status values are `open`, `in-progress`, `resolved`, and `closed`; priority values are `low`, `medium`, `high`, and `critical`.

### List query parameters

All parameters are optional and unknown parameters are rejected. Defaults are `page=1`, `limit=10`, `sortBy=createdAt`, and `sortOrder=desc`. `limit` must be between 1 and 100. Page and limit must be positive integers within the safe integer range.

| Parameter | Meaning |
| --- | --- |
| `q` | Search terms against the MongoDB text index on title and description. Search is token-based, not arbitrary substring or regex search. |
| `status` | Exact status filter: `open`, `in-progress`, `resolved`, or `closed`. |
| `priority` | Exact priority filter: `low`, `medium`, `high`, or `critical`. |
| `assignee` | Filter by a MongoDB user ObjectId. |
| `page` | One-based page number. |
| `limit` | Page size, default 10, maximum 100. |
| `sortBy` | One of `createdAt`, `updatedAt`, `title`, `status`, or `priority`. |
| `sortOrder` | `asc` or `desc`; default `desc`. |

Sorting always adds `_id` in the same direction as a deterministic tie-breaker. Invalid ObjectIds, filters, sort fields, directions, pagination values, body fields, and enum values return `400`; missing issues or assignee users return `404`; missing/invalid authentication returns `401`; and a CSRF origin mismatch returns `403`.

Example list request:

```text
GET /api/issues?q=login&status=open&priority=high&page=1&limit=10&sortBy=updatedAt&sortOrder=desc
```

Example update body:

```json
{
  "status": "in-progress",
  "assignee": null
}
```

### Manual API verification

1. Register or log in using the authentication endpoints above and retain the `devtrack_token` cookie. Send `Origin: http://localhost:5173` for mutation requests when using the default Vite origin.
2. `POST /api/issues` with a title; verify it returns `201`, has the signed-in user as reporter, and contains only safe populated user fields. Try a bogus assignee ID and confirm `404`.
3. Use `GET /api/issues` and `GET /api/issues/:id`; try `q`, each filter, sorting in both directions, and multiple page/limit combinations. Confirm response metadata and stable ordering. Search checks MongoDB text matching, not substrings.
4. `PATCH /api/issues/:id` to change status/priority and set/clear an assignee; try empty, unknown-field, invalid-enum, and client-supplied reporter bodies and confirm `400`.
5. `DELETE /api/issues/:id` and confirm `204`, then confirm a second read returns `404`. Retry an issue mutation without a login cookie (`401`) and with a missing or untrusted Origin (`403`).

## Frontend setup

The React 19/Vite client uses React Router, Tailwind CSS, Lucide icons, and Vitest/Testing Library. Install dependencies and start the Vite development server:

```sh
npm --prefix client install
npm --prefix client run dev
```

In development, Vite forwards `/api` requests to the backend on port 5000. Set `CLIENT_ORIGIN=http://localhost:5173` in the backend environment for the default Vite origin so the existing CSRF origin check accepts issue mutations.

The frontend provides `/login`, `/register`, and protected `/issues`, `/issues/new`, `/issues/:id`, and `/issues/:id/edit` routes. Protected page components are lazy-loaded and display an accessible loading status while their chunks load. It restores sessions through `GET /api/auth/me`, sends API requests with `credentials: include`, and never reads or writes JWTs in browser storage. A `401` from a protected API request clears the in-memory user and returns the visitor to login; invalid login credentials remain on the form as a normal credential error. Logout clears local auth only after server success or a `401` indicating the session is already invalid. Network/server failures remain visible in the header and the user can retry. Issue forms mirror backend title/description/status/priority validation and show request, loading, empty, success, and error states.

The centralized API client supports `AbortSignal`; changing issue-list queries, unmounting a page, or refreshing analytics cancels the outdated request. Intentional cancellation is not displayed as a network error and cannot trigger the global expired-session event. Issue search waits briefly after typing before fetching. If a page becomes unavailable after issues are removed, the list retries at the last available page (or page 1 for an empty result). There is no user-directory endpoint, so the assignee control accepts a known user ID instead of offering a user picker; leave it blank for an unassigned issue. Search follows the API's MongoDB text-search behavior (token-based rather than substring matching). The dashboard uses actual API analytics and does not display fabricated metrics.

## Analytics API and dashboard

The authenticated `GET /api/analytics/summary` endpoint returns current counts for all issues in the shared workspace. It uses the same JWT cookie authentication as the issue API; unauthenticated requests return `401`. It does not expose user credentials or full issue records.

Example response:

```json
{
  "data": {
    "totalIssues": 12,
    "statusCounts": {
      "open": 4,
      "in-progress": 3,
      "resolved": 2,
      "closed": 3
    },
    "priorityCounts": {
      "low": 2,
      "medium": 5,
      "high": 4,
      "critical": 1
    },
    "completionRate": 41.7,
    "recentlyUpdated": [
      {
        "_id": "65a000000000000000000010",
        "title": "Login form fails on Safari",
        "status": "in-progress",
        "priority": "high",
        "updatedAt": "2026-01-02T10:00:00.000Z"
      }
    ]
  }
}
```

Status and priority maps include every supported category and return zero when a category has no issues. `completionRate` is `(resolved + closed) / totalIssues * 100`, and is `0` when the workspace is empty. `recentlyUpdated` contains up to five issues sorted by `updatedAt` descending and `_id` descending, and includes only `_id`, `title`, `status`, `priority`, and `updatedAt`; this is a recent-issues snapshot, not a full activity history.

The protected `/dashboard` page shows the current total, open count, high/critical count, completion rate, status and priority charts, and links to the five recently updated issues. The status chart has a visible label/count legend outside the chart area; both charts display explicit no-issues messages when the workspace is empty. It fetches live data through the credentialed API client and offers loading, retry, and error states. The sidebar links to Dashboard; the page redirects to login when the session is absent or expires.

For manual verification, start the backend and client as described above, sign in, open `/dashboard`, and compare the displayed totals and categories with the issues in the shared workspace. Verify a newly created or updated issue appears in the recent list, open its detail link, then test the empty state with an empty test workspace. Sign out and revisit `/dashboard` to confirm protected navigation. The API integration tests use an isolated in-memory test database.

## Backend tests

Run the backend suite with:

```sh
npm --prefix server test
```

Authentication integration tests use a dedicated `mongodb-memory-server` database and do not read `MONGODB_URI` or connect to the application database. The suite also checks the existing health endpoint.

## Frontend verification

```sh
npm --prefix client run test -- --run
npm --prefix client run lint
npm --prefix client run build
npm --prefix client audit
npm --prefix server audit
```

The production build lazy-loads protected pages and keeps the analytics/Recharts code in a separate dashboard chunk. Before Phase 6, the initial JavaScript bundle was 821.67 kB minified / 240.69 kB gzip. After Phase 6 corrective changes, the initial JavaScript bundle is 360.12 kB / 112.12 kB gzip, and the separately loaded dashboard/Recharts chunk is 444.41 kB / 125.24 kB gzip. Vite's normal 500 kB chunk warning threshold is unchanged; the production build emitted no oversized-chunk warning.

For manual UI verification, start the backend and client, register an account, sign out and sign back in, refresh to check session restoration, then create, search, filter, sort, edit, and delete an issue. Visit `/dashboard` to check live analytics and recent-issue links. Check validation and API failure messages, a `401` session expiry redirect, keyboard focus and the mobile navigation at narrow viewport widths. If assigning an issue, enter the ID of an existing user; there is no user picker.

To exercise the additional hardening, submit more than 100 KB of JSON and verify the `413` response; repeat login/registration attempts from one client and verify `429` plus `Retry-After` after the configured threshold; simulate a network failure during logout and retry; and test logout after an expired session. Integration tests use isolated MongoMemoryServer instances and never target the configured application database or Atlas demonstration data.
