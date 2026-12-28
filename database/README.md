# SmartTransit database

SmartTransit uses Neon PostgreSQL for application data and Neon Managed Auth (Better Auth) for user identity, passwords, email verification, and sessions.

## Development database

Use the Neon branch named `smarttransit-auth-dev` while developing. Do not point local development code at the production branch.

1. In Neon Console, open the `smarttransit-auth-dev` branch.
2. Select **Connect** and copy the connection string for the `neondb` database.
3. Put that value in `backend/.env` as `DATABASE_URL`. Keep the file private and never commit it.
4. Copy the Auth base URL and JWKS URL from the branch's Neon Auth settings into the matching variables in `backend/.env`.
5. The frontend uses `VITE_NEON_AUTH_URL` from `frontend/.env.local`, or the development branch URL configured in `frontend/src/authClient.js`.

## Migrations

From the repository root:

```bash
npm install
npm run db:migrate --workspace backend
```

The migration runner applies numbered SQL files in order. Migration `001_create_users.sql` is retained for compatibility with the earlier prototype. New account identities are stored by Neon Auth in the `neon_auth` schema. Migration `002_smarttransit_accounts.sql` creates the SmartTransit profile, role, agency, and agency-membership tables.

## Account API

- `POST /api/account/bootstrap` — verifies a Neon Auth JWT, creates a passenger profile if needed, and returns the user's application roles.
- `GET /api/account/me` — verifies the current Neon Auth JWT and returns the profile.
- `GET /api/account/agencies` — returns only verified transport agencies and their directory contact fields to authenticated users. The dashboard keeps planned/unverified listings separate.

The API verifies tokens against the branch's JWKS endpoint and validates the JWT issuer against the Auth URL's origin (the scheme and host). It never accepts a role from the browser. New self-registered accounts receive only the `passenger` role; agency and platform-admin permissions must be assigned through trusted administrative workflows.

## Important

- Passwords and login sessions are managed by Neon Auth; SmartTransit does not store user passwords.
- Never commit `backend/.env`, `frontend/.env.local`, connection strings, or secret keys.
- Use HTTPS for deployed applications.
- Migration `005_live_departures.sql` creates a separate agency-reported departure and seat-inventory table. No automatic seed or write to existing bookings is performed. [Live departure setup](../docs/LIVE-DEPARTURES.md) describes verification, publishing and limitations. Published route references are separate from live departures.

- Migration `006_agency_reservations.sql` adds default-disabled agency booking connections and passenger reservation requests. Only a trusted administrator may enable an actual approved agreement. Operator confirmations use the real agency reservation reference and reconcile its published seat count. No payment or demo-ticket rows are created. See [agency reservations](../docs/AGENCY-RESERVATIONS.md).
