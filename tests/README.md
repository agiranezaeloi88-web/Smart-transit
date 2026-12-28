# Tests

Automated frontend, backend, integration, and acceptance tests will be added as the corresponding features are implemented.

Each chunk should include clear manual verification steps until automated coverage is available.

## Passenger dashboard

Run `node --test tests/*.test.mjs` to check section URLs, existing ticket QR links, district and station coverage, operator route identities, fare and schedule references, agency filters and preview behavior.
For end-to-end testing in the development environment:

1. Open the public homepage while signed out; navigate directly to `#/dashboard/bookings` and confirm that only the login form is available.
2. Sign in with a verified Neon Auth development account. Confirm the requested dashboard section opens; ordinary sign-in opens Overview.
3. Refresh the dashboard. Verify that the session and active section are restored.
4. Open Transport agencies: verified records come from the database, and planned names are marked as unverified.
5. In both public and signed-in planners, select a district or named bus park as departure and a different destination. Confirm that selecting the same endpoint is prevented, changing either location clears stale results/checkout, and unverified pairs are labelled as previews. Select a journey and simulate payment. Confirm the demo ticket, QR, print preview and booking history. No payment provider is contacted.
6. Open a ticket QR while signed out, sign in, and verify the prefilled code. A passenger can check only their own ticket; redemption remains administrator-only.
7. Sign out; verify that private views disappear and direct dashboard links require sign-in again. Test a different account to ensure previous bookings and receipts are not retained.

## Transport service catalogue

1. Search Kigali to Musanze on the public page; compare multiple agencies.
2. Filter to Virunga Express; verify the 3,821 RWF fare reference, booking time
   choices and source link. Filter to an agency without a matching service;
   verify the empty state (not invented data).
3. Search Kigali to Nyamagabe; Horizon's fare/reference discrepancy must be
   labelled. Search Kigali to Rwamagana for the RURA-only reference.
4. Select a listed service, sign in, and confirm the dashboard preserves the
   selected service and prefills the sandbox test amount. Change either place
   or the agency filter; the previous test selection/receipt must clear.
5. Open Transport agencies and view an operator's route in the planner.
   Confirm verified database identities remain distinct from public listings.
6. Verify the exact station caveat on a town-level match, and no match/fallback
   for an uncovered route. Source links must not collect Passenger credentials.

## Agency-reported live departures

`node --test tests/live-departures.test.mjs` checks route/date filtering, freshness,
seat validation, authorization query scope and conflict handling through a
mocked database and local Express API. It never writes to Neon.
For a database-backed end-to-end test, use an isolated development branch
and a verified test agency (never publish test rows on a publicly used
database). Apply migration 005, sign in as authorized staff, publish a
departure, and check the passenger planner. Confirm 0 seats is full, stale
counts are unknown, cancellation is visible, and changing agency membership
blocks access. A sandbox checkout must not affect live counts.

## Operator-managed reservation requests

`node --test tests/agency-reservations.test.mjs` uses a mocked database and
local Express API to validate the default-denied connection gate, fresh seat
counts, request ownership, duplicate prevention and atomic confirmation /
inventory rollback. No real reservations are created. In an isolated
test branch, exercise the agency's actual approved test integration and verify
that an external operator reservation is made before confirmation, staff
cannot see another agency's queue, changing the departure version causes
a conflict, withdrawal is pending-only, and the separate demo checkout
never changes actual seats. Never populate a passenger-used database with
test agencies, references or live schedules.
