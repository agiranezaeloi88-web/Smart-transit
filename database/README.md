# SmartTransit database

PostgreSQL is used for persistent passenger accounts and future transport/booking data.

## Configure

1. Create a PostgreSQL database named `smarttransit`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `DATABASE_URL` to your database connection string.
4. Generate a long random `JWT_SECRET` and set it in `backend/.env`.
5. Never commit `backend/.env` or share its values.

## Apply migrations

From the repository root:

```bash
npm install
npm run db:migrate --workspace backend
```

The first migration creates the passenger `users` table. It stores a bcrypt password hash, never a plain-text password.

## Account API

- `POST /api/auth/register` — create a passenger account.
- `POST /api/auth/login` — sign in.
- `GET /api/auth/me` — read the signed-in passenger.
- `POST /api/auth/logout` — clear the session cookie.

Sessions use a signed, HTTP-only cookie. The API does not return the session token to frontend JavaScript. Configure HTTPS in production.
