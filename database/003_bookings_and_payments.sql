-- Sandbox-ready SmartTransit bookings and payments.
-- This migration stores payment references and statuses, never card numbers or wallet PINs.

CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_user_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  origin TEXT NOT NULL CHECK (char_length(origin) BETWEEN 2 AND 80),
  destination TEXT NOT NULL CHECK (char_length(destination) BETWEEN 2 AND 80),
  fare_amount_rwf INTEGER NOT NULL CHECK (fare_amount_rwf > 0),
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment', 'confirmed', 'cancelled')),
  ticket_code TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  passenger_user_id UUID NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'sandbox',
  method TEXT NOT NULL CHECK (method IN ('mtn_momo', 'airtel_money', 'card')),
  amount_rwf INTEGER NOT NULL CHECK (amount_rwf > 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
  provider_reference TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS bookings_passenger_created_idx
  ON public.bookings(passenger_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payments_passenger_created_idx
  ON public.payments(passenger_user_id, created_at DESC);
