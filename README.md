# SmartTransit Rwanda

SmartTransit Rwanda is a transport discovery and booking platform project focused initially on Rwanda.

## Technology

- Frontend: React, JavaScript, Vite
- Backend: Node.js, Express
- Database: PostgreSQL
- Version control: Git and GitHub

## Repository layout

- `frontend/` — customer-facing React application
- `backend/` — Node.js API and authentication
- `database/` — PostgreSQL schema and migrations
- `tests/` — automated tests
- `docs/` — product and technical documentation

## Run the full development project

Use Node.js 20.19 or newer. From the repository root:

```bash
npm install
npm run dev
```

This starts the React/Vite frontend on port 5173 and the Express API on port 4000. Open the forwarded **5173** port for the website; port 4000 is the API.

## Configure passenger accounts

Account registration, email OTP and login use Neon Managed Auth. The Express API verifies bearer JWTs using the configured JWKS endpoint, and PostgreSQL stores application profiles and roles separately.

1. Configure the Neon development branch as described in [database setup](database/README.md).
2. Copy `backend/.env.example` to `backend/.env` and supply the private database connection string and matching Neon Auth/JWKS URLs.
3. Set `VITE_NEON_AUTH_URL` in `frontend/.env.local` to the same development Auth endpoint.
4. Apply the migrations with `npm run db:migrate --workspace backend`.
5. Restart the development servers. Never commit real credentials.

## Passenger dashboard

Successful sign-in (or email verification with an authenticated session) opens a separate passenger dashboard at `#/dashboard/overview`. The dashboard restores the current section on refresh and directs unsigned users to login when opening protected links, including existing `#ticket=...` QR links.

- **Plan a journey:** choose from all 30 districts and 39 named bus parks/stations, check date-specific agency departures and reported seat counts, request a seat from an approved operator when available, compare published agency references, and separately run test checkout. See the [location catalogue and sources](docs/TRANSPORT-LOCATIONS.md).
- **Transport agencies:** browse verified database agency records alongside sourced public operator profiles, with route, price and schedule links.
- **Bookings & payments:** view agency reservation requests and real operator references, and separately retrieve the latest 25 demo bookings/payments.
- **Verify a ticket:** database-backed QR/code verification; ticket redemption stays administrator-only.
- **My account:** view the current profile and roles, and sign out.

The backend still authenticates every protected request. Sandbox checkout and demo verification remain disabled in production. See [dashboard tests](tests/README.md) for verification steps.

## Current preview status

The homepage and journey search use a shared [public-source transport service catalogue](docs/TRANSPORT-SERVICES.md) with 73 directional agency listings and selected April 2026 RURA tariff references. Schedules and fares are snapshots, not live quotes; uncovered routes remain labelled previews. Live departures and seat counts have a separate verified-agency publishing workflow with 30-second passenger refreshes. No external operator feed is authorized or connected; verified agencies must publish actual departures to populate it. The operator-managed reservation workflow is disabled by default until a verified agency has an approved integration agreement. A pending request is not a seat hold, payment or ticket. The agency must allocate its seat externally and supply its real reservation reference. SmartTransit online payments and digital tickets remain demo-only. See [live departures](docs/LIVE-DEPARTURES.md) and [agency onboarding and reservations](docs/AGENCY-RESERVATIONS.md). Do not treat demonstration data as real travel availability.

## Branch workflow

- `main` — stable release branch
- `develop` — active feature development
- `testing` — integration and acceptance testing

Changes should be developed in small commits, validated on `testing`, and merged into `main` only after review.

## Product principles

1. Make booking information clear and accurate.
2. Protect customer information.
3. Keep booking and payment actions auditable.
4. Never present demo data as live transport availability.
5. Test each development chunk before moving on.
