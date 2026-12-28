import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { dayRange, locationScope, validateDeparture, publicDeparture, operatorNames } from '../backend/src/transport/liveData.js';
import { makeTransportRouter } from '../backend/src/routes/transport.js';

const now = Date.parse('2026-12-28T21:30:00Z');
const agencyId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const recordId = '33333333-3333-4333-8333-333333333333';
const park = 'Nyabugogo Bus Park (Nyarugenge)';
const fixture = { agencyId, serviceRef:'TEST SERVICE', from:park, to:'Huye', date:'2026-12-29', time:'07:00', fareRwf:5000, capacity:40, availableSeats:8, confirmed:true };
const row = { id:recordId, agency_id:agencyId, agency_name:'Test only agency', origin:park, destination:'Huye', service_ref:'TEST SERVICE', departure_at:'2026-12-29T05:00:00Z', fare_amount_rwf:5000, capacity:40, available_seats:8, status:'scheduled', version:1, updated_at:new Date(now-60_000).toISOString() };

test('Rwanda dates validate real calendar days and convert to UTC, bounded to 90 days', () => {
  assert.deepEqual(dayRange('2026-12-28',now), ['2026-12-27T22:00:00.000Z','2026-12-28T22:00:00.000Z']);
  assert.equal(dayRange('2026-12-27',now), null);
  assert.equal(dayRange('2027-02-30',now), null);
  assert.equal(dayRange('2027-03-29',now), null);
  assert.equal(dayRange(['2026-12-28'],now), null);
});
test('district and Kigali-wide matches include stations, station is exact', () => {
  assert.deepEqual(locationScope(park), [park]);
  assert.ok(locationScope('Kigali').includes(park));
  assert.ok(locationScope('Nyarugenge').includes(park));
  assert.ok(!locationScope('Gasabo').includes(park));
  assert.ok(!locationScope('Huye').includes(park));
  assert.equal(locationScope('made up station'), null);
  assert.deepEqual(operatorNames('ritco'), ['ritco','ritcoltd','rwandainterlinktransportcompany']);
  assert.equal(operatorNames('fake'), null);
});
test('agency publications validate actual locations, time, fare, capacity, count and confirmation', () => {
  assert.equal(validateDeparture(fixture,now).departureAt, '2026-12-29T05:00:00.000Z');
  assert.equal(validateDeparture({...fixture,availableSeats:0},now).availableSeats, 0);
  for (const invalid of [{from:'Kigali'},{to:park},{time:'24:00'},{date:'2026-12-28',time:'20:00'},{availableSeats:-1},{availableSeats:41},{availableSeats:'8'},{fareRwf:0},{capacity:201},{confirmed:false},{agencyId:'not-an-id'},{serviceRef:'  '}]) {
    assert.equal(validateDeparture({...fixture,...invalid},now), null, JSON.stringify(invalid));
  }
});
test('fresh, sold-out, stale and cancelled states are distinct and private fields never returned', () => {
  assert.equal(publicDeparture(row,now).availability, 'available');
  assert.equal(publicDeparture(row,now).availableSeats,8);
  assert.equal(publicDeparture({...row,available_seats:0},now).availability,'full');
  const stale = publicDeparture({...row, updated_at:new Date(now-300_001).toISOString()},now);
  assert.equal(stale.availability,'unknown'); assert.equal(stale.availableSeats,null);
  const cancelled = publicDeparture({...row,status:'cancelled'},now);
  assert.equal(cancelled.availability,'cancelled'); assert.equal(cancelled.availableSeats,null);
  assert.equal('agency_id' in stale,false); assert.equal('version' in stale,false);
});

async function withApi(fn, { replies = [], configured = true } = {}) {
  const calls = [];
  const db = { async query(sql, params) {
    calls.push({sql,params});
    const result = replies.shift();
    if(result instanceof Error) throw result;
    return {rows: result || []};
  }};
  const authenticate = (req,res,next) => {
    if (req.get('Authorization') !== 'Bearer test-only') return res.status(401).json({error:'Unauthorized'});
    req.authUser = {id:userId}; next();
  };
  const app=express(); app.use(express.json()); app.use('/api/transport',makeTransportRouter({db,authenticate,clock:()=>now,configured:()=>configured}));
  const server=app.listen(0,'127.0.0.1');
  try {
    await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
    const request = async(path,options={}) => {
      const result = await fetch('http://127.0.0.1:'+server.address().port+'/api/transport'+path, options);
      return {status:result.status, body:await result.json(), cache:result.headers.get('cache-control')};
    };
    await fn(request,calls);
  } finally { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
}
const query = '/departures?' + new URLSearchParams({from:park,to:'Huye',date:'2026-12-29',operator:'ritco'});
const auth = {Authorization:'Bearer test-only','Content-Type':'application/json'};
test('public query returns fresh data, no cache, only verified agencies and exact park values', async () => {
  await withApi(async(request,calls)=>{
    const response=await request(query);
    assert.equal(response.status,200);assert.equal(response.cache,'no-store');
    assert.equal(response.body.departures[0].availableSeats,8);
    assert.match(calls[0].sql,/a\.status = 'verified'/);
    assert.match(calls[0].sql,/d\.departure_at > NOW\(\)/);
    assert.deepEqual(calls[0].params[0],[park]);
    assert.ok(calls[0].params[4].includes('ritco'));
  },{replies:[[row]]});
});
test('empty and unavailable feeds never return invented departures', async () => {
  await withApi(async(request)=>assert.deepEqual((await request(query)).body.departures,[]));
  await withApi(async(request,calls)=>{const r=await request(query);assert.equal(r.status,503);assert.equal(r.body.departures,undefined);assert.equal(calls.length,0);},{configured:false});
  await withApi(async(request)=>assert.equal((await request(query)).status,503),{replies:[new Error('table unavailable')]});
});
test('management endpoints require identity, and write derives authority from membership and assigned role', async () => {
  await withApi(async(request,calls)=>{
    assert.equal((await request('/manage/agencies')).status,401);
    assert.equal(calls.length,0);
    assert.equal((await request('/manage/departures',{method:'POST',headers:auth,body:JSON.stringify({...fixture,availableSeats:99})})).status,400);
    assert.equal(calls.length,0);
    assert.equal((await request('/manage/departures',{method:'POST',headers:auth,body:JSON.stringify({...fixture,userId:agencyId,role:'platform_admin'})})).status,403);
    assert.equal(calls[0].params.at(-1),userId);
    assert.match(calls[0].sql,/verified_agency\.id = a\.id/);
    assert.match(calls[0].sql,/verified_agency\.status = 'verified'/);
    assert.match(calls[0].sql,/public\.agency_memberships/);
    assert.match(calls[0].sql,/public\.user_roles/);
  });
});
test('staff publication and version-checked seat update, with conflict on stale write', async () => {
  await withApi(async(request,calls)=>{
    assert.equal((await request('/manage/departures',{method:'POST',headers:auth,body:JSON.stringify(fixture)})).status,201);
    const update={method:'PATCH',headers:auth,body:JSON.stringify({version:1,status:'scheduled',availableSeats:0,confirmed:true})};
    assert.equal((await request('/manage/departures/'+recordId,update)).status,200);
    assert.equal((await request('/manage/departures/'+recordId,update)).status,409);
    assert.match(calls[1].sql,/d\.version = \$2/);
    assert.match(calls[1].sql,/\$4::integer <= d\.capacity/);
    assert.match(calls[1].sql,/verified_agency\.id = d\.agency_id/);
    assert.equal(calls[1].params.at(-1),userId);
  },{replies:[[row],[{...row,available_seats:0,version:2}],[]]});
});
