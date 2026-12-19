# DevTrack

DevTrack is a MERN stack application. The backend foundation uses Node.js, Express, and MongoDB; the frontend is a Vite React app.

## Backend setup

Prerequisites: Node.js and a MongoDB instance.

1. Install the backend dependencies:

   ```sh
   npm --prefix server install
   ```

2. Create `server/.env` from `server/.env.example` and set `MONGODB_URI` to your MongoDB connection string. The example uses a local MongoDB database at `mongodb://127.0.0.1:27017/devtrack`.
3. Start the backend in development mode:

   ```sh
   npm --prefix server run dev
   ```

   The API listens on port 5000 by default. `GET /api/health` returns the backend health status.

To start the backend without file watching, run `npm --prefix server start`.

## Frontend setup

Install client dependencies and start the Vite development server:

```sh
npm --prefix client install
npm --prefix client run dev
```

In development, Vite forwards `/api` requests to the backend on port 5000.
