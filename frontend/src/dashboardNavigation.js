export const dashboardSections = ['overview', 'journeys', 'agencies', 'bookings', 'verify', 'account', 'operations'];

export function dashboardHash(section = 'overview') {
  return '#/dashboard/' + (dashboardSections.includes(section) ? section : 'overview');
}

export function readDashboardRoute(hash = '') {
  // Preserve old and newly printed ticket QR links.
  const ticket = new URLSearchParams(hash.replace(/^#/, '')).get('ticket');
  if (ticket) return { section: 'verify', ticket: ticket.slice(0, 40).toUpperCase() };
  const match = /^#\/?dashboard(?:\/([^/?#]+))?\/?$/.exec(hash);
  if (!match) return null;
  return { section: dashboardSections.includes(match[1]) ? match[1] : 'overview' };
}
