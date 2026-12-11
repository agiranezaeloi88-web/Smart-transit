# SmartTransit Rwanda — Development Guide

## Goal
Build a clear, reliable public-transport discovery and booking platform for Rwanda. Work in small chunks and test each chunk before moving on.

## Technology
- Frontend: React, JavaScript, and Vite
- Backend: Node.js and Express
- Database: PostgreSQL
- Version control: Git and GitHub

## Project structure
```text
smarttransit-rwanda/
├── frontend/
│   ├── public/                 # Static public assets
│   └── src/
│       ├── assets/             # Images, logos, and local fonts
│       ├── components/         # Reusable interface components
│       ├── layouts/            # Shared page layouts
│       ├── pages/              # Route-level screens
│       ├── services/           # API communication
│       ├── hooks/              # Reusable React hooks
│       ├── styles/             # Global and component styles
│       ├── App.jsx
│       └── main.jsx
├── backend/
│   └── src/
│       ├── config/             # Environment and database setup
│       ├── controllers/        # Request handlers
│       ├── middleware/         # Validation and error handling
│       ├── models/             # Data access
│       ├── routes/             # API route definitions
│       ├── app.js
│       └── server.js
├── database/                   # Migrations and safe sample data
├── docs/                       # Product and technical documentation
├── tests/                      # Automated tests
├── package.json
└── README.md
```

## Delivery sequence
1. **Foundation:** confirm folders, scripts, environment examples, and development instructions.
2. **Homepage:** build and test the responsive public landing page.
3. **Accounts:** registration and login using a phone number or email; verify contact details before enabling bookings.
4. **Journey search:** locations, dates, agencies, fares, and availability.
5. **Bookings and tickets:** booking records, clear ticket details, and QR-code validation.
6. **Backend and database:** validated API endpoints, PostgreSQL schema, and migrations.
7. **Administration:** agency, route, fare, and passenger-demand management.
8. **Quality and release:** accessibility, security checks, tests, and deployment preparation.

## Working rules
- Keep the existing `main` branch as the preserved baseline. Develop this clean version on `smarttransit-clean-start`.
- Make one focused change per commit and test it before continuing.
- Do not show booking actions as available until a user has signed in.
- Never commit real passwords, API keys, OTP secrets, database credentials, or customer data. Use `.env.example` for variable names and keep real values in an ignored `.env` file.
- Use accessible labels, keyboard navigation, responsive layouts, and clear error messages.
- Keep the interface clean: no bubble animations or unnecessary motion.
- Do not claim a feature is live until its backend and tests support it.

## Local setup
Use Node.js 20.19 or newer. From the repository root:

```bash
npm install
npm run dev:frontend
```

In a second terminal, start the API:

```bash
npm run dev:backend
```

The frontend runs on Vite's configured port and the API defaults to port 4000. PostgreSQL configuration will be added with the database implementation.
