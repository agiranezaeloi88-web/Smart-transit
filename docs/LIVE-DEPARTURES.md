# Live departures and seat availability

SmartTransit now supports an operator-reported live data workflow, separate from
the public-source timetable and tariff catalogue. Agencies can publish specific
departures and confirm remaining seats; passengers see these updates through
the same journey planner on the homepage and dashboard.

**External provider status:** no authorized third-party feed is connected.
[Centrika describes real-time seat availability for RITCO](https://www.centrika.rw/news/ritco-transport-digital-payments/).
[Ecofleet Bisi](https://bisi.ecofleet.rw/) provides Kigali real-time bus tracking,
not a documented SmartTransit seat-inventory feed. Work with the operator or
its ticketing partner to obtain an integration agreement, API documentation
and scoped credentials through secure environment configuration. Do not
scrape consumer booking pages, infer seats from listed times, or seed invented
departures into the live table.

## Activate in the existing development environment

1. Check that backend/.env points to the existing Neon **smarttransit-auth-dev**
   branch (neondb), not production. Use a direct (non-pooler) connection to run migrations
   and keep database credentials private.
2. From the root, run `npm run db:migrate --workspace backend` to apply the
   numbered migrations, including `005_live_departures.sql`. This migration
   only adds a departure table and indexes. It leaves existing data unchanged.
3. Restart `npm run dev`. The live availability panel is on the homepage
   search results and Passenger dashboard → Plan a journey.
4. A trusted platform administrator must verify the real agency's identity,
   create its `transport_agencies` record with status `verified`, assign an
   existing authenticated user the `agency_owner` or `agency_staff` application
   role and an `agency_memberships` record for that agency. Never give these
   roles to an unverified operator or a regular passenger.
5. That user signs in and opens **Agency departures**, selects the verified
   agency and date, then enters the actual service reference, boarding
   location, destination, departure time, fare, capacity and remaining seats.
   Confirm the values and publish. A service reference identifies a real
   operator trip/vehicle; it is not a passenger identifier.
6. When tickets sell or cancellations occur in the agency's real reservation
   system, staff must update and confirm remaining seats promptly. Staff can
   cancel a departure; to correct the schedule or fare, cancel the incorrect
   record and publish a corrected departure with a unique service reference
   or time. The published record remains as a cancellation.

## Data and safety guarantees

- Dates are interpreted in Rwanda (UTC+02:00), from today through 90 days
  ahead. The live search excludes past departures. District and Kigali-wide
  queries include named stations in that area; specific stations match
  exactly. An input that is only a citywide placeholder cannot be published.
- Only agencies with verified database records appear in public results.
  Public searches are bounded to 100 results and include the agency's name,
  route, date/time, service reference, fare, status, current remaining seats
  when recently confirmed, and the update timestamp. No account details or
  credentials are exposed.
- Staff updates require both the Neon-verified identity and server-side
  agency membership plus agency role. Authorized owner, manager and ticket
  agent memberships can publish and update; agency users cannot change
  another agency's records. Version checking prevents lost concurrent updates.
- Passengers query a no-store API every 30 seconds while their page is
  visible. Failed requests clear counts; an empty result means no matching
  verified agency has published a future departure, not a sold-out route.
- Seat counts expire five minutes after confirmation; cancelled, full,
  unknown and available are distinct states. Counts are agency-reported,
  **not live reservations or guaranteed inventory**. They can change between
  refreshes. Fare is operator-reported and must be checked against applicable
  regulation by the operator.
- Sandbox checkout and demo tickets do not change seat inventory, reserve
  places or move real money. The [agency-managed reservation workflow](AGENCY-RESERVATIONS.md) is default-disabled until an operator agreement is approved. The operator remains responsible for authoritative seat allocation, ticket issue and payment. A future automatic paid booking integration needs atomic seat holds, payment confirmation, expiry/release and reconciliation.

## API

All routes are relative to the existing Express API.
- GET /api/transport/departures?from=Kigali&to=Huye&date=YYYY-MM-DD&operator=ritco
  — public search; optional operator is a catalogue ID. With no operator,
  searches all verified agencies. No credentials are sent.
- GET /api/transport/manage/agencies — authenticated verified memberships.
- GET /api/transport/manage/departures?agencyId=UUID&date=YYYY-MM-DD — staff list.
- POST /api/transport/manage/departures — staff publish; JSON body uses
  agencyId, serviceRef, from, to, date, time (HH:mm Rwanda time), fareRwf,
  capacity, availableSeats, confirmed (true).
- PATCH /api/transport/manage/departures/:id — staff update; JSON contains
  version, status (scheduled or cancelled), availableSeats for scheduled
  status, confirmed (true). A stale version, exceeded capacity, departed or
  cancelled record, or inaccessible agency prevents the mutation.

The public catalogue remains useful for planning when no agency updates have
been published, but cannot become a live schedule without an actual source.
