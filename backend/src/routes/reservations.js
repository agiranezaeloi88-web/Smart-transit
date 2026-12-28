import express from 'express';
import { pool } from '../db.js';
import { requireNeonAuth } from '../middleware/requireNeonAuth.js';
import { dayRange, isUuid, integerBetween } from '../transport/liveData.js';
import { staffScope } from '../transport/staffScope.js';

const requestFields = 'r.id, r.departure_id, r.passenger_name, r.fare_amount_rwf, r.status, r.operator_reference, r.collection_instructions, r.created_at, r.updated_at';
const tripFields = 'd.origin, d.destination, d.departure_at, d.status AS departure_status, d.service_ref, a.display_name AS agency_name, a.status AS agency_status';
const connected = 'EXISTS (SELECT 1 FROM public.agency_booking_connections c WHERE c.agency_id = d.agency_id AND c.enabled)';
const textValue = (v, min, max, multiline = false) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max && !(multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(v.trim()) ? v.trim() : null;
const error = (res, status, message) => res.status(status).json({error:message});

export function makeReservationsRouter({ db = pool, authenticate = requireNeonAuth, clock = Date.now, configured = () => !!process.env.DATABASE_URL } = {}) {
  const router = express.Router();
  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  router.use(authenticate, (req,res,next) => {
    if (!isUuid(req.authUser?.id)) return error(res,401,'Invalid account.');
    next();
  });
  const handle = fn => async (req,res) => {
    if (!configured()) return error(res,503,'Agency reservations are temporarily unavailable.');
    try { return await fn(req,res); }
    catch (e) {
      if (e.code === '23505') return error(res,409,'A request or operator reference already exists. Refresh your booking history or agency queue.');
      console.error('Agency reservation query failed:', e.code || e.name);
      return error(res,503,'Agency reservations are temporarily unavailable.');
    }
  };

  router.post('/', handle(async (req,res) => {
    const { departureId, fareRwf, passengerName, confirmed } = req.body || {};
    const name = textValue(passengerName,2,120);
    if (!isUuid(departureId) || !integerBetween(fareRwf,1,1000000) || !name || confirmed !== true)
      return error(res,400,'Confirm one seat request with your travel name and the listed fare.');
    // No seat debit: the agency's real ticketing system is the authority.
    // The server reads price and agency authorization; no client-supplied agency id or user id.
    const {rows} = await db.query(`
      INSERT INTO public.agency_reservations (departure_id, passenger_user_id, passenger_name, fare_amount_rwf)
      SELECT d.id, $2::uuid, $3, d.fare_amount_rwf
      FROM public.live_departures d JOIN public.transport_agencies a ON a.id = d.agency_id
      JOIN public.agency_booking_connections c ON c.agency_id = a.id AND c.enabled
      WHERE d.id = $1 AND a.status = 'verified' AND d.status = 'scheduled'
        AND d.departure_at > NOW() AND d.available_seats > 0
        AND d.updated_at >= NOW() - INTERVAL '5 minutes'
        AND d.fare_amount_rwf = $4
      RETURNING id, status, fare_amount_rwf, created_at`,
      [departureId,req.authUser.id,name,fareRwf]);
    if (!rows.length) return error(res,409,'This departure is not accepting requests or its fare/availability changed. Refresh the search.');
    return res.status(201).json({reservation:rows[0]});
  }));

  router.get('/mine', handle(async (req,res) => {
    const {rows} = await db.query(`
      SELECT ${requestFields}, ${tripFields}
      FROM public.agency_reservations r JOIN public.live_departures d ON d.id=r.departure_id
      JOIN public.transport_agencies a ON a.id=d.agency_id
      WHERE r.passenger_user_id=$1 ORDER BY r.created_at DESC LIMIT 101`,[req.authUser.id]);
    return res.json({reservations:rows.slice(0,100),truncated:rows.length>100});
  }));

  router.patch('/:id/withdraw', handle(async (req,res) => {
    if (!isUuid(req.params.id) || req.body?.confirmed !== true) return error(res,400,'Confirm withdrawal.');
    const {rows} = await db.query(`
      UPDATE public.agency_reservations SET status='withdrawn', updated_at=NOW()
      WHERE id=$1 AND passenger_user_id=$2 AND status='requested' RETURNING id,status`,
      [req.params.id,req.authUser.id]);
    if (!rows.length) return error(res,409,'Request is no longer pending or does not belong to this account.');
    return res.json({reservation:rows[0]});
  }));

  router.get('/manage', handle(async (req,res) => {
    const {agencyId,date} = req.query;
    const range = dayRange(date,clock());
    if (!isUuid(agencyId) || !range) return error(res,400,'Choose an agency and date.');
    const {rows:allowed}=await db.query(`SELECT a.id FROM public.transport_agencies a WHERE a.id=$1 AND ${staffScope('a.id','$2')}`,[agencyId,req.authUser.id]);
    if (!allowed.length) return error(res,403,'You do not manage this verified agency.');
    const {rows}=await db.query(`
      SELECT ${requestFields}, ${tripFields}, d.available_seats, d.capacity, d.version AS departure_version,
        ${connected} AS reservations_enabled
      FROM public.agency_reservations r JOIN public.live_departures d ON d.id=r.departure_id
      JOIN public.transport_agencies a ON a.id=d.agency_id
      WHERE d.agency_id=$1 AND ${staffScope('d.agency_id','$2')}
        AND d.departure_at >= $3::timestamptz AND d.departure_at < $4::timestamptz
      ORDER BY CASE WHEN r.status='requested' THEN 0 ELSE 1 END, r.created_at, r.id LIMIT 201`,
      [agencyId,req.authUser.id,...range]);
    return res.json({reservations:rows.slice(0,200),truncated:rows.length>200});
  }));

  router.patch('/manage/:id', handle(async (req,res) => {
    const { status, operatorReference, instructions, availableSeats, departureVersion, confirmed }=req.body || {};
    if (!isUuid(req.params.id) || confirmed !== true || !['declined','confirmed'].includes(status))
      return error(res,400,'Confirm a valid reservation decision.');
    const userId=req.authUser.id;
    if(status==='declined'){
      const {rows}=await db.query(`
        UPDATE public.agency_reservations r SET status='declined',updated_at=NOW()
        FROM public.live_departures d WHERE r.id=$1 AND r.departure_id=d.id AND r.status='requested'
          AND ${staffScope('d.agency_id','$2')} RETURNING r.id,r.status`,[req.params.id,userId]);
      if(!rows.length) return error(res,409,'Request is no longer pending, or you do not manage this agency.');
      return res.json({reservation:rows[0]});
    }
    const reference=textValue(operatorReference,1,100), detail=textValue(instructions,1,500,true);
    if(!reference||!detail||!integerBetween(availableSeats,0,200)||!integerBetween(departureVersion,1,2147483646))
      return error(res,400,'Enter the real operator reference, ticket collection instructions, current remaining seats and departure version.');
    // Lock the request, then reconcile the current agency-reported count and
    // confirm in one transaction. A withdrawn request, revoked access, stale
    // version, duplicate reference or cancelled trip must not partially update inventory.
    const client=await db.connect();
    let committed=false;
    try {
      await client.query('BEGIN');
      const {rows:requests}=await client.query(`
        SELECT r.departure_id FROM public.agency_reservations r
        JOIN public.live_departures d ON d.id=r.departure_id
        WHERE r.id=$1 AND r.status='requested' AND d.status='scheduled' AND d.departure_at>NOW()
          AND ${staffScope('d.agency_id','$2')} AND ${connected} FOR UPDATE OF r`,[req.params.id,userId]);
      if(!requests.length) { await client.query('ROLLBACK'); return error(res,409,'Request is no longer pending or authorized. Reconcile any external reservation with the agency.'); }
      const {rows:updated}=await client.query(`
        UPDATE public.live_departures d SET available_seats=$2, version=version+1, updated_at=NOW()
        WHERE d.id=$1 AND d.version=$3 AND d.status='scheduled' AND d.departure_at>NOW()
          AND $2::integer BETWEEN 0 AND d.capacity AND ${staffScope('d.agency_id','$4')} AND ${connected}
        RETURNING d.id`,[requests[0].departure_id,availableSeats,departureVersion,userId]);
      if(!updated.length) {await client.query('ROLLBACK');return error(res,409,'Departure inventory changed or access was revoked. Refresh and reconcile the actual remaining seats before confirming.');}
      const {rows}=await client.query(`
        UPDATE public.agency_reservations SET status='confirmed',operator_reference=$2,collection_instructions=$3,updated_at=NOW()
        WHERE id=$1 AND status='requested' RETURNING id,status,operator_reference`,[req.params.id,reference,detail]);
      if(!rows.length) throw new Error('Reservation changed while locked');
      await client.query('COMMIT');
      committed=true;
      return res.json({reservation:rows[0]});
    } catch (e) {
      if(!committed) await client.query('ROLLBACK').catch(()=>{});
      throw e;
    } finally {client.release();}
  }));
  return router;
}
export default makeReservationsRouter();
