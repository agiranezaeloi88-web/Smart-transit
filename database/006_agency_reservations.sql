-- External agreement is required before any operator can receive reservations.
-- Only a trusted platform database administrator may create/enable a connection.
CREATE TABLE IF NOT EXISTS public.agency_booking_connections (
  agency_id UUID PRIMARY KEY REFERENCES public.transport_agencies(id) ON DELETE RESTRICT,
  agreement_reference TEXT NOT NULL CHECK (char_length(trim(agreement_reference)) BETWEEN 1 AND 200),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- One request per passenger and dated departure. A request never holds a seat.
-- Operator confirmation references a real reservation made in the agency system.
CREATE TABLE IF NOT EXISTS public.agency_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  departure_id UUID NOT NULL REFERENCES public.live_departures(id) ON DELETE RESTRICT,
  passenger_user_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  passenger_name TEXT NOT NULL CHECK (char_length(trim(passenger_name)) BETWEEN 2 AND 120),
  fare_amount_rwf INTEGER NOT NULL CHECK (fare_amount_rwf BETWEEN 1 AND 1000000),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'confirmed', 'declined', 'withdrawn')),
  operator_reference TEXT CHECK (char_length(trim(operator_reference)) BETWEEN 1 AND 100),
  collection_instructions TEXT CHECK (char_length(trim(collection_instructions)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'confirmed' AND operator_reference IS NOT NULL AND collection_instructions IS NOT NULL)
    OR (status <> 'confirmed' AND operator_reference IS NULL AND collection_instructions IS NULL)),
  UNIQUE (departure_id, passenger_user_id),
  UNIQUE (departure_id, operator_reference)
);
CREATE INDEX IF NOT EXISTS agency_reservations_passenger_created_idx
  ON public.agency_reservations (passenger_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agency_reservations_departure_status_idx
  ON public.agency_reservations (departure_id, status, created_at);
