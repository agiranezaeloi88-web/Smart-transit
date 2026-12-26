-- Development-only test redemption fields. No existing booking data is replaced.
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS demo_used_at TIMESTAMPTZ;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS demo_used_by UUID REFERENCES neon_auth."user"(id) ON DELETE SET NULL;
