import { findLocation, locations } from '../../../frontend/src/rwandaLocations.js';
import { findOperator } from '../../../frontend/src/operatorCatalog.js';

export const AVAILABILITY_TTL_MS = 5 * 60 * 1000;
const DAY_MS = 86400000;
export const isUuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function kigaliDate(now = Date.now()) {
  return new Date(now + 2 * 3600000).toISOString().slice(0, 10);
}

export function dayRange(date, now = Date.now()) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const start = Date.parse(date + 'T00:00:00+02:00');
  if (!Number.isFinite(start) || kigaliDate(start) !== date ||
      date < kigaliDate(now) || date > kigaliDate(now + 90 * DAY_MS)) return null;
  return [new Date(start).toISOString(), new Date(start + DAY_MS).toISOString()];
}

// A city or district search includes more-specific recorded stations.
// A park query never implies a departure from another park or an entire district.
export function locationScope(value) {
  const chosen = findLocation(value);
  if (!chosen) return null;
  return locations.filter(loc => loc.value === value ||
    (chosen.kind === 'city' && loc.region === chosen.region) ||
    (chosen.kind === 'district' && loc.district === chosen.district)).map(loc => loc.value);
}

export function operatorNames(id) {
  if (id === '' || id === undefined) return [];
  const operator = findOperator(id);
  return operator ? [operator.name, ...operator.aliases].map(n => n.toLowerCase().replace(/[^a-z0-9]/g, '')) : null;
}

export const integerBetween = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

export function validateDeparture(body = {}, now = Date.now()) {
  // A live record must identify actual boarding and arrival locations, not
  // citywide planning placeholders. Districts remain valid when no park exists.
  const { agencyId, serviceRef, from, to, date, time, fareRwf, capacity, availableSeats, confirmed } = body || {};
  const ref = typeof serviceRef === 'string' ? serviceRef.trim() : '';
  const range = dayRange(date, now);
  const validTime = typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  const departure = range && validTime ? Date.parse(date + 'T' + time + ':00+02:00') : NaN;
  const origin = findLocation(from), destination = findLocation(to);
  if (!isUuid(agencyId) || !ref || ref.length > 60 || !origin || !destination || from === to ||
      origin.kind === 'city' || destination.kind === 'city' || !Number.isFinite(departure) || departure <= now ||
      !integerBetween(fareRwf, 1, 1000000) || !integerBetween(capacity, 1, 200) ||
      !integerBetween(availableSeats, 0, capacity) || confirmed !== true) return null;
  return { agencyId, serviceRef: ref, from, to, departureAt: new Date(departure).toISOString(), fareRwf, capacity, availableSeats };
}

export function publicDeparture(row, now = Date.now()) {
  const age = now - new Date(row.updated_at).getTime();
  const fresh = row.status === 'scheduled' && Number.isFinite(age) && age >= -5000 && age <= AVAILABILITY_TTL_MS;
  return {
    id: row.id, agency: row.agency_name, serviceRef: row.service_ref, from: row.origin,
    to: row.destination, departureAt: row.departure_at, fareRwf: row.fare_amount_rwf,
    reservationsEnabled: row.reservations_enabled === true,
    canRequest: row.reservations_enabled === true && fresh && row.available_seats > 0,
    status: row.status, updatedAt: row.updated_at, availableSeats: fresh ? row.available_seats : null,
    availability: row.status === 'cancelled' ? 'cancelled' : !fresh ? 'unknown' : row.available_seats === 0 ? 'full' : 'available'
  };
}
