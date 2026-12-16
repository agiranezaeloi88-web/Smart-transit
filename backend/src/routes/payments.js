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

    const ticketCode = `ST-TEST-${randomBytes(5).toString('hex').toUpperCase()}`;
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

export default router;
