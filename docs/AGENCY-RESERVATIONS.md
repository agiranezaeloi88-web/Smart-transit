# Connect an actual transport agency to SmartTransit

## Current status and prerequisites

The public operator catalogue is research/reference data, not a list of
contracted partners. Never mark an agency verified or enable real requests
only because the company appears on a public webpage. No third-party API
access or agency booking agreement is included in the repository.

An operator manages real inventory and reservations in its authoritative
ticketing system. SmartTransit can receive an authenticated, one-seat
reservation **request**, and verified agency staff can publish the resulting
operator reference after securing the seat. There is no automated seat hold,
payment collection, QR travel ticket, or external API integration.

### Trusted onboarding

1. Contact the actual operator through its verified business contact.
   Obtain its agreement to publish route/date/time/fare and remaining seat
   data; receive and fulfill passenger booking requests; use passenger travel
   names for reservations; and return real reservation references and
   collection instructions. Confirm their official contact, identity and
   relevant licence/registration, staff authorization, ticket collection and
   cancellation terms. If a provider offers an authorized API, obtain its
   documented contract and scoped credentials separately.
2. A trusted SmartTransit administrator records the operator in
   `public.transport_agencies` (start with status pending), verifies the
   evidence outside the app, then changes status to **verified** only after
   checking authenticity. Assign the actual authorized staff's existing Neon
   Auth account a platform application role `agency_owner` or `agency_staff`
   and the agency's owner, manager or ticket_agent membership. Do not assign
   these permissions just to an ordinary passenger.
3. Apply `database/006_agency_reservations.sql` in the development branch
   using the migration runner. An authorized database administrator may add
   a record to `public.agency_booking_connections` **only after the signed
   agreement is reviewed**. Columns: agency_id (the verified operator UUID),
   agreement_reference (non-secret internal approval record identifier),
   enabled (default false), approved_at. After verifying the operator and
   reviewing the agreement, set enabled to true. Do not add sample agreements
   to any database used by passengers. Do not store secret API keys, signed
   documents or raw credentials in this table. Agency staff have no HTTP API
   to approve their own connection.
4. Staff sign in, open **Agency departures**, publish real departures and
   refresh the seat count from the agency's actual ticketing system. Passengers
   will see a request button only for an upcoming trip with recent remaining
   seats, a verified operator and an enabled agreement. If the agreement is
   suspended, turn enabled off. Any pending/confirmed reservations must be
   reconciled with the operator; do not silently delete bookings.

### Passenger and agency workflow

- A passenger searches by departure, destination, travel date and agency.
  Sign in, select Request seat, enter the actual travel name, agree to share
  it with that operator, and submit. One request per passenger/departure is
  allowed; duplicate or changed fares/availability are rejected. No seat is
  held and the passenger pays nothing on SmartTransit.
- Agency staff use **Agency departures → Agency reservation requests** for
  the relevant departure date. The server checks both the app role and
  verified membership. Read only that agency's requests and travel names.
  Check the booking request and available seats in the operator's system.
- If accepted, reserve the seat in the authoritative system before confirming
  on SmartTransit. Record the real unique operator reservation reference,
  actual ticket-collection/payment instructions, and the true number of
  seats remaining after this reservation. Do not create fictitious references.
  Confirm the data. SmartTransit atomically records the confirmation and
  reconciles the published seat count using the current departure version.
  It does not subtract a seat on top of the operator's count. If the save
  conflicts (e.g., another staff member changed the inventory or a passenger
  withdrew), reconcile the external reservation before retrying or release it
  with the operator. Staff can decline a pending request if the agency
  cannot fulfill it.
- In **Bookings & payments → Agency reservations**, passengers see the
  requested/confirmed/declined/withdrawn statuses. A confirmed request shows
  the operator reference and agency instructions, not an invented travel
  ticket. Follow the agency's payment/collection process. Confirmed bookings
  must be cancelled with the agency; SmartTransit allows only pending
  requests to be withdrawn. If a departure is cancelled, the passenger sees
  the cancellation and should contact the agency about any ticket or refund.
- The separate sandbox checkout and QR demo tickets still cannot create
  actual reservations or reduce live inventory. There is no live payment
  gateway in this implementation.

### API and safeguards

All reservation routes require a Neon-verified account. Server-side
authorization uses JWT subject and database roles/memberships, never browser
role, agency or passenger identity claims.

- `POST /api/reservations`: departureId, fareRwf (must equal DB fare),
  passengerName, confirmed=true. Requires a verified enabled agency,
  scheduled future departure, available seats greater than zero and a
  seat count confirmed within five minutes. Returns a pending request.
- `GET /api/reservations/mine`: only signed-in passenger's 100 recent records.
- `PATCH /api/reservations/:id/withdraw`: confirmed=true; owner only, pending only.
- `GET /api/reservations/manage?agencyId=UUID&date=YYYY-MM-DD`: staff queue,
  verifies agency role and membership, shows up to 200 entries.
- `PATCH /api/reservations/manage/:id`: status=declined or confirmed, confirmed=true.
  Confirmation also requires operatorReference, instructions, availableSeats
  (actual count), departureVersion. A transaction locks the pending request,
  checks authorization and departure version, updates the departure count and
  then confirms the request. Failure rolls back both changes.

Only the passenger’s own reservation history and the authorized private staff queue expose passenger travel names and operator references. Public departure search exposes only the booking-enabled and
can-request flags alongside public schedule data. Cache-Control is no-store.
No passenger emails, passwords, card or payment credentials are collected
by this flow. An operator agreement is required for the operator's handling
of traveler data and confirmations.

For production, obtain written operator approval; test authenticated operation
and authoritative inventory reconciliation in a private test environment;
add a compliant payment flow only through an authorized provider. The existing
development system is not a guarantee of real-world agency participation.
