import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashboardHash, dashboardSections, readDashboardRoute } from '../frontend/src/dashboardNavigation.js';

test('every dashboard section round trips and can be refreshed', () => {
  for (const section of dashboardSections) {
    assert.deepEqual(readDashboardRoute(dashboardHash(section)), { section });
  }
});

test('public page anchors are not dashboard routes', () => {
  for (const hash of ['', '#home', '#account', '#agencies', '#ticket-check', '#top', '#main-content', '#routes', '#how-it-works', '#partners', '#about']) {
    assert.equal(readDashboardRoute(hash), null);
  }
});

test('old ticket QR links resume the verification page', () => {
  const code = 'ST-TEST-' + 'a'.repeat(32);
  assert.deepEqual(readDashboardRoute('#ticket=' + encodeURIComponent(code)), {
    section: 'verify', ticket: code.toUpperCase()
  });
});

test('unknown dashboard sections fall back to overview', () => {
  assert.deepEqual(readDashboardRoute('#/dashboard/invalid'), { section: 'overview' });
  assert.equal(dashboardHash('invalid'), '#/dashboard/overview');
});
