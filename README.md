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

Authentication uses bcrypt-hashed passwords and short-lived HS256 JWTs in the `devtrack_token` HttpOnly cookie. The cookie uses `SameSite=Lax`; it is marked `Secure` in production. The token is not returned in JSON or stored in browser local storage. Logout increments the user's token version, revoking previously issued tokens as well as clearing the current cookie. For cookie-authenticated state-changing requests, send an `Origin` (or `Referer`) matching `CLIENT_ORIGIN`; requests with missing or different origins are rejected. This CSRF check is applied to auth `POST` routes.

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

## Database models

- `User`: trimmed name, lowercase unique email, hidden `passwordHash`, and Mongoose timestamps.
- `Issue`: title, description, status (`open`, `in-progress`, `resolved`, `closed`), priority (`low`, `medium`, `high`, `critical`), required reporter and optional assignee references to `User`, and timestamps.

Issue CRUD routes and frontend authentication screens are not part of this phase.

## Frontend setup

Install client dependencies and start the Vite development server:

```sh
npm --prefix client install
npm --prefix client run dev
```

In development, Vite forwards `/api` requests to the backend on port 5000.

## Backend tests

Run the backend suite with:

```sh
npm --prefix server test
```

Authentication integration tests use a dedicated `mongodb-memory-server` database and do not read `MONGODB_URI` or connect to the application database. The suite also checks the existing health endpoint.
