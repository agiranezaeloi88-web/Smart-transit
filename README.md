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

Account registration and login now use backend endpoints. To enable persistent accounts:

1. Create a PostgreSQL database.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `DATABASE_URL` to your PostgreSQL connection string.
4. Set `JWT_SECRET` to a long, random secret. Never commit this file or share its values.
5. Apply the schema with `npm run db:migrate --workspace backend`.
6. Restart the development servers.

See [database setup](database/README.md) for details. Passwords are stored as bcrypt hashes. Login sessions use an HTTP-only cookie.

## Current preview status

The homepage and journey search still use clearly labelled sample routes. Live operator schedules, verified fares, seat inventory, real booking confirmation, payments and ticket issuance are not connected yet. Do not treat demonstration data as real travel availability.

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
