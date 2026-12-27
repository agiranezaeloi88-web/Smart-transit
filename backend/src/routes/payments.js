import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { pool } from '../db.js';
import { requireNeonAuth } from '../middleware/requireNeonAuth.js';

const router = Router();
const allowedMethods = new Set(['mtn_momo', 'airtel_money', 'card']);

function testPaymentsEnabled() {
  return process.env.PAYMENT_MODE === 'test' && process.env.NODE_ENV !== 'production';
}

// This endpoint deliberately simulates a payment. It never contacts a bank,
// mobile-money operator, or payment provider and must never be enabled in production.
router.post('/sandbox', requireNeonAuth, async (req, res, next) => {
  if (!testPaymentsEnabled()) {
    return res.status(503).json({
      error: 'Sandbox payments are disabled. A verified live payment provider is not connected.'
    });
  }

  const origin = typeof req.body.origin === 'string' ? req.body.origin.trim() : '';
  const destination = typeof req.body.destination === 'string' ? req.body.destination.trim() : '';
  const amountRwf = Number(req.body.amountRwf);
  const method = req.body.method;

  if (origin.length < 2 || origin.length > 80 || destination.length < 2 || destination.length > 80) {
    return res.status(400).json({ error: 'Please provide a valid departure and destination.' });
  }

  if (!Number.isSafeInteger(amountRwf) || amountRwf < 1 || amountRwf > 1000000) {
    return res.status(400).json({ error: 'Enter a whole-number test amount between 1 and 1,000,000 RWF.' });
  }

  if (!allowedMethods.has(method)) {
    return res.status(400).json({ error: 'Choose a supported sandbox payment method.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ticketCode = `ST-TEST-${randomBytes(16).toString('hex').toUpperCase()}`;
    const providerReference = `TEST-${randomBytes(8).toString('hex').toUpperCase()}`;

    const bookingResult = await client.query(
      `INSERT INTO public.bookings
         (passenger_user_id, origin, destination, fare_amount_rwf, status, ticket_code)
       VALUES ($1, $2, $3, $4, 'confirmed', $5)
       RETURNING id, origin, destination, fare_amount_rwf, status, ticket_code, created_at`,
      [req.authUser.id, origin, destination, amountRwf, ticketCode]
    );

    const booking = bookingResult.rows[0];

    const paymentResult = await client.query(
      `INSERT INTO public.payments
         (booking_id, passenger_user_id, provider, method, amount_rwf, status, provider_reference)
       VALUES ($1, $2, 'sandbox', $3, $4, 'succeeded', $5)
       RETURNING id, method, amount_rwf, status, provider_reference, created_at`,
      [booking.id, req.authUser.id, method, amountRwf, providerReference]
    );

    await client.query('COMMIT');
    return res.status(201).json({
      booking,
      payment: paymentResult.rows[0],
      notice: 'TEST MODE ONLY: this was a simulation. No money was moved and this is not a valid travel ticket.'
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
});

router.get('/mine', requireNeonAuth, async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  try {
    const result = await pool.query(
      `SELECT
         b.id AS booking_id,
         b.origin,
         b.destination,
         b.fare_amount_rwf,
         b.status AS booking_status,
         b.ticket_code,
         b.created_at,
         p.method,
         p.status AS payment_status,
         p.provider_reference
       FROM public.bookings b
       LEFT JOIN public.payments p ON p.booking_id = b.id
       WHERE b.passenger_user_id = $1
       ORDER BY b.created_at DESC
       LIMIT 25`,
      [req.authUser.id]
    );
    return res.json({ bookings: result.rows });
  } catch (error) {
    return next(error);
  }
});


const demoCodePattern = /^ST-TEST-(?:[A-F0-9]{10}|[A-F0-9]{32})$/;

function normalizeDemoCode(value) {
  const code = String(value || '').trim().toUpperCase();
  return demoCodePattern.test(code) ? code : null;
}

// Return only the signed-in passenger's own ticket, or allow a platform admin
// to check any demo ticket. Agency-wide permission needs agency-linked bookings.
router.get('/verify/:code', requireNeonAuth, async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!testPaymentsEnabled()) return res.status(503).json({ error: 'Demo verification is disabled.' });
  const code = normalizeDemoCode(req.params.code);
  if (!code) return res.status(400).json({ error: 'Enter a valid demo ticket code.' });
  try {
    const result = await pool.query(
      `SELECT b.ticket_code, b.origin, b.destination, b.fare_amount_rwf,
              b.status AS booking_status, b.demo_used_at, p.status AS payment_status,
              (p.provider = 'sandbox' AND p.amount_rwf = b.fare_amount_rwf
                AND p.passenger_user_id = b.passenger_user_id) AS payment_matches,
              EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = $1
                AND r.role = 'platform_admin') AS can_redeem
         FROM public.bookings b
         LEFT JOIN public.payments p ON p.booking_id = b.id
         WHERE b.ticket_code = $2
           AND (b.passenger_user_id = $1 OR EXISTS
             (SELECT 1 FROM public.user_roles r WHERE r.user_id = $1 AND r.role = 'platform_admin'))`,
      [req.authUser.id, code]
    );
    const ticket = result.rows[0];
    if (!ticket) return res.status(404).json({ error: 'Ticket not found or you do not have access.' });
    const valid = ticket.booking_status === 'confirmed' && ticket.payment_status === 'succeeded' && ticket.payment_matches === true;
    return res.json({
      ticket_code: ticket.ticket_code,
      origin: ticket.origin,
      destination: ticket.destination,
      fare_amount_rwf: ticket.fare_amount_rwf,
      status: !valid ? 'invalid' : ticket.demo_used_at ? 'already_used' : 'verified_unused',
      used_at: ticket.demo_used_at,
      can_redeem: ticket.can_redeem && valid && !ticket.demo_used_at,
      sandbox: true
    });
  } catch (error) {
    return next(error);
  }
});

// An atomic conditional update handles simultaneous scans without double redemption.
router.post('/verify/:code/redeem', requireNeonAuth, async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!testPaymentsEnabled()) return res.status(503).json({ error: 'Demo verification is disabled.' });
  const code = normalizeDemoCode(req.params.code);
  if (!code) return res.status(400).json({ error: 'Enter a valid demo ticket code.' });
  try {
    const role = await pool.query(
      "SELECT 1 FROM public.user_roles WHERE user_id = $1 AND role = 'platform_admin'",
      [req.authUser.id]
    );
    if (!role.rowCount) return res.status(403).json({ error: 'Only a platform administrator can mark a demo ticket as used.' });
    const result = await pool.query(
      `UPDATE public.bookings b SET demo_used_at = NOW(), demo_used_by = $1, updated_at = NOW()
        WHERE b.ticket_code = $2 AND b.demo_used_at IS NULL AND b.status = 'confirmed'
          AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = $1 AND r.role = 'platform_admin')
          AND EXISTS (SELECT 1 FROM public.payments p WHERE p.booking_id = b.id
            AND p.provider = 'sandbox' AND p.status = 'succeeded'
            AND p.amount_rwf = b.fare_amount_rwf AND p.passenger_user_id = b.passenger_user_id)
        RETURNING demo_used_at`,
      [req.authUser.id, code]
    );
    if (!result.rowCount) return res.status(409).json({ error: 'Ticket is already used, invalid or unavailable. Check it again.' });
    return res.json({ status: 'already_used', used_at: result.rows[0].demo_used_at, sandbox: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
