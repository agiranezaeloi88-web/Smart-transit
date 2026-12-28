import express from 'express';
import { pool } from '../db.js';
import { requireNeonAuth } from '../middleware/requireNeonAuth.js';
import { dayRange, locationScope, operatorNames, isUuid, integerBetween, validateDeparture, publicDeparture } from '../transport/liveData.js';

// Membership AND an application-assigned role are required. Do not trust browser
// roles, and do not treat a public directory listing as a verified agency.
const staffScope = (agency, userParam) => `
  EXISTS (SELECT 1 FROM public.transport_agencies verified_agency
    JOIN public.agency_memberships m ON m.agency_id = verified_agency.id
    JOIN public.user_roles r ON r.user_id = m.user_id
    WHERE verified_agency.id = ${agency} AND verified_agency.status = 'verified'
      AND m.user_id = ${userParam}::uuid
      AND m.membership_role IN ('owner', 'manager', 'ticket_agent')
      AND r.role IN ('agency_owner', 'agency_staff'))`;

const fields = 'id, agency_id, service_ref, origin, destination, departure_at, fare_amount_rwf, capacity, available_seats, status, version, updated_at';
const qualifiedFields = fields.split(', ').map(f => 'd.' + f).join(', ');
const busyMessage = 'Live transport data is temporarily unavailable. Check again shortly.';

export function makeTransportRouter({ db = pool, authenticate = requireNeonAuth, clock = Date.now, configured = () => !!process.env.DATABASE_URL } = {}) {
  const router = express.Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  function handle(fn) {
    return async (req, res) => {
      if (!configured()) return res.status(503).json({ error: busyMessage });
      try { return await fn(req, res); }
      catch (err) {
        if (err.code === '23505') return res.status(409).json({ error: 'A departure with this agency, service reference and time already exists.' });
        console.error('Live transport query failed:', err.code || err.name);
        return res.status(503).json({ error: busyMessage });
      }
    };
  }
  router.get('/departures', handle(async (req, res) => {
    const now = clock();
    const range = dayRange(req.query.date, now);
    const from = locationScope(req.query.from), to = locationScope(req.query.to);
    const names = operatorNames(req.query.operator);
    if (!range || !from || !to || req.query.from === req.query.to || !names) {
      return res.status(400).json({ error: 'Choose different valid locations, a date within the next 90 days, and a valid agency.' });
    }
    const { rows } = await db.query(`
      SELECT ${qualifiedFields}, a.display_name AS agency_name
      FROM public.live_departures d JOIN public.transport_agencies a ON a.id = d.agency_id
      WHERE a.status = 'verified' AND d.origin = ANY($1::text[]) AND d.destination = ANY($2::text[])
        AND d.departure_at >= $3::timestamptz AND d.departure_at < $4::timestamptz AND d.departure_at > NOW()
        AND (cardinality($5::text[]) = 0
          OR regexp_replace(lower(a.display_name), '[^a-z0-9]', '', 'g') = ANY($5::text[])
          OR regexp_replace(lower(a.legal_name), '[^a-z0-9]', '', 'g') = ANY($5::text[]))
      ORDER BY d.departure_at, d.id LIMIT 101`, [from, to, ...range, names]);
    const checkedAt = clock();
    return res.json({ departures: rows.slice(0, 100).map(row => publicDeparture(row, checkedAt)), checkedAt: new Date(checkedAt).toISOString(), truncated: rows.length > 100 });
  }));

  router.use('/manage', authenticate, (req, res, next) => {
    if (!isUuid(req.authUser?.id)) return res.status(401).json({ error: 'Invalid account.' });
    next();
  });

  router.get('/manage/agencies', handle(async (req, res) => {
    const { rows } = await db.query(`SELECT id, display_name FROM public.transport_agencies a
      WHERE ${staffScope('a.id', '$1')} ORDER BY display_name`, [req.authUser.id]);
    return res.json({ agencies: rows });
  }));

  router.get('/manage/departures', handle(async (req, res) => {
    const { agencyId, date } = req.query;
    const range = dayRange(date, clock());
    if (!isUuid(agencyId) || !range) return res.status(400).json({ error: 'Choose an agency and a valid date.' });
    const { rows: allowed } = await db.query(`SELECT id FROM public.transport_agencies a WHERE a.id = $1 AND ${staffScope('a.id', '$2')}`, [agencyId, req.authUser.id]);
    if (!allowed.length) return res.status(403).json({ error: 'You do not manage this verified agency.' });
    const { rows } = await db.query(`SELECT ${qualifiedFields} FROM public.live_departures d
      WHERE d.agency_id = $1 AND ${staffScope('d.agency_id', '$2')}
      AND departure_at >= $3 AND departure_at < $4 ORDER BY departure_at, id LIMIT 201`, [agencyId, req.authUser.id, ...range]);
    return res.json({ departures: rows.slice(0, 200), truncated: rows.length > 200 });
  }));

  router.post('/manage/departures', handle(async (req, res) => {
    const item = validateDeparture(req.body, clock());
    if (!item) return res.status(400).json({ error: 'Provide distinct boarding and destination locations, a future Rwanda-time departure, actual service reference, fare, capacity, remaining seats and confirmation.' });
    const { rows } = await db.query(`
      INSERT INTO public.live_departures (agency_id, service_ref, origin, destination, departure_at, fare_amount_rwf, capacity, available_seats)
      SELECT a.id, $2, $3, $4, $5, $6, $7, $8 FROM public.transport_agencies a
      WHERE a.id = $1 AND ${staffScope('a.id', '$9')} AND $5::timestamptz > NOW()
      RETURNING ${fields}`, [item.agencyId, item.serviceRef, item.from, item.to, item.departureAt, item.fareRwf, item.capacity, item.availableSeats, req.authUser.id]);
    if (!rows.length) return res.status(403).json({ error: 'You cannot publish this departure. Verify agency access and departure time.' });
    return res.status(201).json({ departure: rows[0] });
  }));

  router.patch('/manage/departures/:id', handle(async (req, res) => {
    const body = req.body || {};
    const { version, status, availableSeats, confirmed } = body;
    const cancel = status === 'cancelled';
    if (!isUuid(req.params.id) || !integerBetween(version, 1, 2147483646) || confirmed !== true ||
        !(cancel || status === 'scheduled') || (!cancel && !integerBetween(availableSeats, 0, 200))) {
      return res.status(400).json({ error: 'Confirm a valid seat-count or cancellation update.' });
    }
    const { rows } = await db.query(`
      UPDATE public.live_departures d SET status = $3,
        available_seats = CASE WHEN $3 = 'cancelled' THEN 0 ELSE $4::integer END,
        version = version + 1, updated_at = NOW()
      WHERE d.id = $1 AND d.version = $2 AND d.departure_at > NOW() AND d.status = 'scheduled'
        AND ($3 = 'cancelled' OR $4::integer <= d.capacity) AND ${staffScope('d.agency_id', '$5')}
      RETURNING ${qualifiedFields}`, [req.params.id, version, status, cancel ? 0 : availableSeats, req.authUser.id]);
    if (!rows.length) return res.status(409).json({ error: 'Update was not applied. Refresh the departures; check permissions, capacity, current version and departure status.' });
    return res.json({ departure: rows[0] });
  }));
  return router;
}

export default makeTransportRouter();
