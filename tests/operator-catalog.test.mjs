import test from 'node:test';
import assert from 'node:assert/strict';
import { operators, transportServices, regulatedTariffs, findServices, findTariffs, findOperator, matchOperator, servicesForOperator, scheduleLabel, demoFareFor } from '../frontend/src/operatorCatalog.js';
import { journeyOptions, journeyKey } from '../frontend/src/transportData.js';
import { findLocation } from '../frontend/src/rwandaLocations.js';

const nyabugogo = 'Nyabugogo Bus Park (Nyarugenge)';

test('catalogue rows have unique identities, valid endpoints, agencies and provenance', () => {
  assert.equal(transportServices.length, 73);
  assert.equal(new Set(transportServices.map(s => s.id)).size, transportServices.length);
  assert.equal(new Set(operators.map(o => o.id)).size, operators.length);
  for (const service of transportServices) {
    assert.ok(findOperator(service.operatorId));
    assert.ok(findLocation(service.from) && findLocation(service.to));
    assert.notEqual(service.from,service.to);
    assert.match(service.routeSource, /^https:\/\//);
    if (service.fareRwf !== null) {
      assert.ok(Number.isSafeInteger(service.fareRwf) && service.fareRwf > 0);
      assert.match(service.fareSource, /^https:\/\//);
    } else assert.equal(service.fareSource, null);
    if (service.schedule) {
      assert.match(service.schedule.source, /^https:\/\//);
      assert.ok(['slots','hours','days'].includes(service.schedule.kind));
    }
    if (service.tariff) {
      assert.equal(service.tariff.from, service.from);
      assert.equal(service.tariff.to, service.to);
      assert.equal(service.tariff.via, service.via);
    }
  }
  assert.equal(transportServices.filter(s => s.fareRwf !== null).length, 61);
  assert.equal(transportServices.filter(s => s.schedule).length, 14);
  assert.equal(operators.filter(o => servicesForOperator(o.id).length).length, 18);
});

test('agency filter and direction distinguish different operators and corridors', () => {
  const all = findServices('Kigali','Musanze');
  assert.ok(all.length > 2);
  assert.equal(new Set(all.map(journeyKey)).size, all.length);
  const virunga = findServices(nyabugogo,'Musanze','virunga');
  assert.equal(virunga.length,1);
  assert.equal(virunga[0].fareRwf,3821);
  assert.equal(virunga[0].schedule.kind,'slots');
  assert.match(scheduleLabel(virunga[0].schedule), /Booking options 05:00–21:00, every 30 min/);
  assert.equal(virunga[0].schedule.serviceFeeRwf,500);
  const corridor = findServices(nyabugogo,'Nyagatare','ritco');
  assert.equal(corridor.length,2);
  assert.ok(corridor.some(s => s.via === 'Kayonza' && s.tariff?.amountRwf === 6712));
  assert.ok(corridor.some(s => s.via === '' && s.tariff === null));
  assert.deepEqual(findServices('Musanze',nyabugogo,'virunga'),[]);
  assert.deepEqual(findServices('Kigali','Musanze','horizon'),[]);
});

test('location matching includes general districts but flags a specific unconfirmed park', () => {
  assert.ok(findServices('Kigali','Huye').some(s => s.operatorId === 'horizon'));
  const park = findServices(nyabugogo,'Huye Bus Station (Butare) (Huye)','horizon');
  assert.equal(park.length,1);
  assert.equal(park[0].to,'Huye');
  assert.equal(park[0].stationUnconfirmed,true);
  assert.deepEqual(findServices('Remera Bus Park (Gasabo)','Huye','horizon'),[]);
  assert.ok(findServices('Kimironko Bus Park (Gasabo)',nyabugogo,'jali').some(s => s.schedule.kind === 'days'));
  assert.deepEqual(findServices('Kigali','Kigali'),[]);
});

test('RURA reference is separate from operator fare and flags a discrepancy without changing operator data', () => {
  assert.equal(regulatedTariffs.length,33);
  assert.equal(new Set(regulatedTariffs.map(t=>t.id)).size,regulatedTariffs.length);
  for (const tariff of regulatedTariffs) {
    assert.ok(findLocation(tariff.from) && findLocation(tariff.to));
    assert.ok(Number.isSafeInteger(tariff.amountRwf) && tariff.amountRwf > 0);
    assert.match(tariff.source, /rura\.rw.*#page=\d+$/);
    assert.equal(tariff.effectiveOn,'2026-04-06');
  }
  const horizon = findServices(nyabugogo,'Nyamagabe','horizon')[0];
  assert.equal(horizon.fareRwf,4912);
  assert.equal(horizon.tariff.amountRwf,6653);
  assert.match(scheduleLabel(horizon.schedule), /Published work hours/);
  assert.equal(demoFareFor(horizon),6653);
  const ngoma = findServices(nyabugogo,'Ngoma','ritco')[0];
  assert.equal(ngoma.fareRwf,null);
  assert.equal(ngoma.tariff.amountRwf,4574);
  const reference = journeyOptions('Kigali','Rwamagana')[0];
  assert.equal(reference.tariffOnly,true);
  assert.equal(reference.tariff.amountRwf,2495);
  assert.equal(reference.operatorId,undefined);
  assert.equal(demoFareFor(reference),2495);
  assert.deepEqual(findTariffs('Rwamagana',nyabugogo),[]);
});

test('missing operator data stays missing; no agency is invented for uncovered places', () => {
  const stella = findServices('Kigali','Kayonza','stella')[0];
  assert.equal(stella.fareRwf,null);
  assert.equal(stella.schedule,null);
  assert.equal(demoFareFor(stella),1000);
  assert.deepEqual(servicesForOperator('rtcf'),[]);
  assert.deepEqual(journeyOptions('Kigali','Huye','rtcf'),[]);
  const preview = journeyOptions('Burera','Rutsiro')[0];
  assert.equal(preview.previewOnly,true);
  assert.equal(preview.operatorId,undefined);
  assert.equal(preview.fareRwf,undefined);
  assert.deepEqual(journeyOptions('Bogus','Huye'),[]);
  assert.deepEqual(journeyOptions('Huye','Huye'),[]);
});

test('private agency identities are matched by explicit unambiguous names, not substring or role', () => {
  assert.equal(matchOperator({display_name:'Horizon',legal_name:'Horizon Express Ltd'}).id,'horizon');
  assert.equal(matchOperator({display_name:'RITCO Ltd'}).id,'ritco');
  assert.equal(matchOperator({display_name:'Jali Transport Limited'}).id,'jali');
  assert.equal(matchOperator({display_name:'RTCF'}).id,'rtcf');
  assert.equal(matchOperator({display_name:'RFTC'}),undefined);
  assert.equal(matchOperator({display_name:'Not Horizon Express'}),undefined);
  assert.equal(matchOperator({display_name:'Stella',legal_name:'Virunga Express'}),undefined);
});
