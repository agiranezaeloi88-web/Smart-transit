import test from 'node:test';
import assert from 'node:assert/strict';
import { locations, locationGroups, findLocation } from '../frontend/src/rwandaLocations.js';
import { journeys, journeyPreviews } from '../frontend/src/transportData.js';

const expectedDistricts = {
  'City of Kigali': ['Gasabo', 'Kicukiro', 'Nyarugenge'],
  'Eastern Province': ['Bugesera', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Nyagatare', 'Rwamagana'],
  'Northern Province': ['Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo'],
  'Southern Province': ['Gisagara', 'Huye', 'Kamonyi', 'Muhanga', 'Nyamagabe', 'Nyanza', 'Nyaruguru', 'Ruhango'],
  'Western Province': ['Karongi', 'Ngororero', 'Nyabihu', 'Nyamasheke', 'Rubavu', 'Rusizi', 'Rutsiro']
};

test('location catalogue covers all 30 districts in their correct provinces', () => {
  const districts = locations.filter(location => location.kind === 'district');
  assert.equal(districts.length, 30);
  for (const [region, names] of Object.entries(expectedDistricts)) {
    assert.deepEqual(districts.filter(location => location.region === region).map(location => location.value).sort(), [...names].sort());
  }
  assert.equal(findLocation('Kigali').kind, 'city');
});

test('39 named parks have valid district qualifiers and unique booking-compatible values', () => {
  const parks = locations.filter(location => location.kind === 'park');
  assert.equal(parks.length, 39);
  assert.equal(new Set(locations.map(location => location.value)).size, locations.length);
  for (const location of locations) {
    assert.ok(location.value.length >= 2 && location.value.length <= 80);
    assert.equal(findLocation(location.value), location);
  }
  for (const park of parks) {
    assert.equal(findLocation(park.district).region, park.region);
    assert.ok(park.label.endsWith(park.district));
  }
  assert.equal(findLocation('Nyanza Bus Park (Kicukiro)').region, 'City of Kigali');
  assert.equal(findLocation('Nyanza Bus Station (Nyanza)').region, 'Southern Province');
  assert.equal(locationGroups.length, 11);
});

test('sample routes remain available with their original information', () => {
  assert.deepEqual(journeyPreviews('Kigali'), journeys);
  for (const journey of journeys) assert.deepEqual(journeyPreviews(journey.from, journey.to), [journey]);
});

test('all different valid endpoints can be previewed without claiming a real service', () => {
  for (const from of locations) {
    for (const to of locations) {
      const result = journeyPreviews(from.value, to.value);
      if (from.value === to.value) {
        assert.deepEqual(result, []);
        continue;
      }
      assert.equal(result.length, 1);
      assert.equal(result[0].from, from.value);
      assert.equal(result[0].to, to.value);
      if (!journeys.some(journey => journey.from === from.value && journey.to === to.value)) {
        assert.equal(result[0].previewOnly, true);
        assert.equal(result[0].time, 'Schedule not verified');
        assert.equal(result[0].area, to.region);
        assert.equal(result[0].fare, undefined);
      }
    }
  }
});

test('unknown locations and a non-Kigali departure without a destination produce no result', () => {
  assert.deepEqual(journeyPreviews('Unknown', 'Huye'), []);
  assert.deepEqual(journeyPreviews('Huye', 'Unknown'), []);
  assert.deepEqual(journeyPreviews('Huye'), []);
});
