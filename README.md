# SmartTransit Rwanda

SmartTransit Rwanda is a transport discovery and booking platform project focused initially on Rwanda.

## Technology

- Frontend: React, JavaScript, Vite
- Backend: Node.js, Express
- Database: PostgreSQL
- Version control: Git and GitHub

## Repository layout

- `frontend/` — customer-facing React application
- `backend/` — Node.js API
- `database/` — database migrations and seed data
- `tests/` — automated tests
- `docs/` — product and technical documentation

## Run the project

Use Node.js 20.19 or newer. From the repository root, run:

```bash
npm install
npm run dev
```

The root development command starts the frontend and backend together. The Vite frontend runs on its normal development URL, and the Express API listens on port 4000.

To build the frontend:

```bash
npm run build
```

## Current preview status

The customer-facing React experience includes the homepage, route search preview, sample journey cards, transport agency listings, account UI and booking summary preview. Sample routes and account actions are demonstration-only. Live operator schedules, seat inventory, secure server-side registration, payments and ticket issuance are not connected yet.

Never commit real credentials, API keys, OTP secrets, database passwords, or personal customer data. Use environment files based on the provided `.env.example` templates.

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
