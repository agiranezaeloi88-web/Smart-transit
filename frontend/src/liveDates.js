// Rwanda observes UTC+02:00 year round.
export function kigaliDate(offsetDays = 0) {
  return new Date(Date.now() + 2 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}
export function kigaliTime(value) {
  return new Date(value).toLocaleTimeString('en-GB', { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' });
}
export function kigaliDateTime(value) {
  return new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });
}
