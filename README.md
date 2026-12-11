# SmartTransit Rwanda

SmartTransit Rwanda is a multi-page transport discovery and booking platform project focused initially on Rwanda.

## Project status

The repository is at the foundation stage. Development is organized into small, reviewable chunks. Features are not considered complete until they have been tested.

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

## Branch workflow

- `main` — preserved original baseline; do not use for day-to-day development.
- `smarttransit-clean-start` — clean rebuild and active development branch.
- Feature branches can be created from `smarttransit-clean-start` when a task needs separate review.

Make small commits, test each chunk, and merge into `main` only after review and explicit approval.

## Local development

See [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md) for the project structure, delivery sequence, and local setup instructions. Never commit real credentials, API keys, OTP secrets, database passwords, or personal customer data. Use environment files based on the provided `.env.example` templates.

## Product principles

1. Make booking information clear and accurate.
2. Protect customer information.
3. Keep booking and payment actions auditable.
4. Never present demo data as live transport availability.
5. Test each development chunk before moving on.
