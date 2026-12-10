# Contact Management System

## Vercel deployment

The frontend and contact API are deployed from `api integration/frontend`. In the
Vercel project's Environment Variables, set `MONGODB_URI`,
`CONTACTS_APP_PASSWORD` (use a unique password with at least 16 characters), and
`SESSION_SECRET` (a random secret of at least 32 characters) for Production, then
redeploy. Do not prefix these with `VITE_` or commit their values.

The API uses a signed, HTTP-only session cookie and requires sign-in before
contact data can be read or changed. `api integration/backend/.env.example`
shows the local backend's database variable format.
