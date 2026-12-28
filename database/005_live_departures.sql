-- Agency-reported departures; separate from sandbox bookings and payments.
-- Never populate these records from sample routes or published fare references.
CREATE TABLE IF NOT EXISTS public.live_departures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id UUID NOT NULL REFERENCES public.transport_agencies(id) ON DELETE RESTRICT,
  service_ref TEXT NOT NULL CHECK (char_length(service_ref) BETWEEN 1 AND 60),
  origin TEXT NOT NULL CHECK (char_length(origin) BETWEEN 2 AND 80),
  destination TEXT NOT NULL CHECK (char_length(destination) BETWEEN 2 AND 80 AND destination <> origin),
  departure_at TIMESTAMPTZ NOT NULL,
  fare_amount_rwf INTEGER NOT NULL CHECK (fare_amount_rwf BETWEEN 1 AND 1000000),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 200),
  available_seats INTEGER NOT NULL CHECK (available_seats BETWEEN 0 AND capacity),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agency_id, service_ref, departure_at)
);

CREATE INDEX IF NOT EXISTS live_departures_route_time_idx
  ON public.live_departures (origin, destination, departure_at);
CREATE INDEX IF NOT EXISTS live_departures_agency_time_idx
  ON public.live_departures (agency_id, departure_at);
