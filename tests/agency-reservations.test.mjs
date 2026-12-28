import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { makeReservationsRouter } from '../backend/src/routes/reservations.js';
import { publicDeparture } from '../backend/src/transport/liveData.js';

const passenger='11111111-1111-4111-8111-111111111111';
const departure='22222222-2222-4222-8222-222222222222';
const requestId='33333333-3333-4333-8333-333333333333';
const agency='44444444-4444-4444-8444-444444444444';
const clock=()=>Date.parse('2026-12-28T21:30:00Z');
const requestBody={departureId:departure,fareRwf:5000,passengerName:'Test Traveler',confirmed:true};
const decision={status:'confirmed',operatorReference:'TEST-REF',instructions:'Collect at the test agency',availableSeats:4,departureVersion:2,confirmed:true};
const auth={Authorization:'Bearer test-only','Content-Type':'application/json'};

async function withApi(fn,{replies=[],transaction=[],configured=true}={}){
  const calls=[],txCalls=[];let released=false;
  function next(list,call){list.push(call);return call;}
  const result=data=>{if(data instanceof Error)throw data;return {rows:data||[]};};
  const db={
    async query(sql,params){next(calls,{sql,params});return result(replies.shift());},
    async connect(){return {
      async query(sql,params){next(txCalls,{sql,params});return result(['BEGIN','COMMIT','ROLLBACK'].includes(sql)?[]:transaction.shift());},
      release(){released=true;}
    };}
  };
  const authenticate=(req,res,next)=>{if(req.get('authorization')!=='Bearer test-only')return res.status(401).json({error:'Unauthorized'});req.authUser={id:passenger};next();};
  const app=express();app.use(express.json());app.use('/api/reservations',makeReservationsRouter({db,authenticate,clock,configured:()=>configured}));
  const s=app.listen(0,'127.0.0.1');
  try{
    await new Promise((resolve,reject)=>{s.once('listening',resolve);s.once('error',reject);});
    const request=async(path='',method='GET',body,headers=auth)=>{
      const response=await fetch('http://127.0.0.1:'+s.address().port+'/api/reservations'+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});
      return {status:response.status,body:await response.json(),cache:response.headers.get('cache-control')};
    };
    await fn(request,calls,txCalls,()=>released);
  }finally{s.closeAllConnections();await new Promise(resolve=>s.close(resolve));}
}

test('booking flags are default denied and require verified published availability from enabled agency',()=>{
  const row={status:'scheduled',updated_at:new Date(clock()-1000).toISOString(),available_seats:5};
  assert.equal(publicDeparture(row,clock()).canRequest,false);
  assert.equal(publicDeparture({...row,reservations_enabled:true},clock()).canRequest,true);
  assert.equal(publicDeparture({...row,reservations_enabled:true,available_seats:0},clock()).canRequest,false);
  assert.equal(publicDeparture({...row,reservations_enabled:true,updated_at:new Date(clock()-300001).toISOString()},clock()).canRequest,false);
  assert.equal(publicDeparture({...row,reservations_enabled:true,status:'cancelled'},clock()).canRequest,false);
});

test('session, name, confirmed consent, fare and departure validation precede database writes',async()=>{
  await withApi(async(call,db)=>{
    assert.equal((await call('','POST',requestBody,{})).status,401);
    for(const change of [{confirmed:false},{passengerName:' '},{fareRwf:'5000'},{departureId:'abc'}]){
      assert.equal((await call('','POST',{...requestBody,...change})).status,400);
    }
    assert.equal(db.length,0);
  });
});

test('new request is disabled without an approved connection and current available seats',async()=>{
  await withApi(async(call,db)=>{
    assert.equal((await call('','POST',requestBody)).status,409);
    assert.match(db[0].sql,/agency_booking_connections c ON c\.agency_id = a\.id AND c\.enabled/);
    assert.match(db[0].sql,/a\.status = 'verified'/);
    assert.match(db[0].sql,/d\.status = 'scheduled'/);
    assert.match(db[0].sql,/d\.available_seats > 0/);
    assert.match(db[0].sql,/INTERVAL '5 minutes'/);
    assert.match(db[0].sql,/d\.fare_amount_rwf = \$4/);
  });
});

test('valid request is pending only, identity comes from token and no inventory debit/payment occurs',async()=>{
  await withApi(async(call,db)=>{
    const res=await call('','POST',{...requestBody,passengerId:agency,status:'confirmed'});
    assert.equal(res.status,201);assert.equal(res.body.reservation.status,'requested');
    assert.equal(res.cache,'no-store');assert.equal(db.length,1);
    assert.deepEqual(db[0].params,[departure,passenger,'Test Traveler',5000]);
    assert.match(db[0].sql,/INSERT INTO public\.agency_reservations/);
    assert.doesNotMatch(db[0].sql,/UPDATE public\.live_departures|INSERT INTO public\.payments/);
  },{replies:[[{id:requestId,status:'requested'}]]});
});

test('duplicate reservation request is a conflict, not a new seat',async()=>{
  await withApi(async(call)=>assert.equal((await call('','POST',requestBody)).status,409),{replies:[Object.assign(new Error('duplicate'),{code:'23505'})]});
});

test('passenger history and withdrawal scoped to verified identity, withdrawal pending only',async()=>{
  await withApi(async(call,db)=>{
    assert.equal((await call('/mine')).status,200);
    assert.match(db[0].sql,/WHERE r\.passenger_user_id=\$1/);
    assert.deepEqual(db[0].params,[passenger]);
    assert.equal((await call('/'+requestId+'/withdraw','PATCH',{confirmed:true})).status,409);
    assert.match(db[1].sql,/passenger_user_id=\$2 AND status='requested'/);
    assert.deepEqual(db[1].params,[requestId,passenger]);
  });
});

test('non-member cannot read or decline agency requests',async()=>{
  await withApi(async(call,db)=>{
    const r=await call('/manage?'+new URLSearchParams({agencyId:agency,date:'2026-12-29'}));
    assert.equal(r.status,403);
    assert.match(db[0].sql,/verified_agency\.id = a\.id/);
    assert.equal((await call('/manage/'+requestId,'PATCH',{status:'declined',confirmed:true})).status,409);
    assert.match(db[1].sql,/verified_agency\.id = d\.agency_id/);
    assert.match(db[1].sql,/r\.status='requested'/);
  });
});

test('operator confirmation requires real reference, instructions, count, version and explicit acknowledgement',async()=>{
  await withApi(async(call,db,tx)=>{
    for(const bad of [{operatorReference:''},{instructions:''},{availableSeats:-1},{availableSeats:'4'},{departureVersion:0},{confirmed:false}]){
      assert.equal((await call('/manage/'+requestId,'PATCH',{...decision,...bad})).status,400);
    }
    assert.equal(db.length+tx.length,0);
  });
});

test('staff confirms by atomically reconciling inventory with version and real operator reference',async()=>{
  await withApi(async(call,db,tx,released)=>{
    assert.equal((await call('/manage/'+requestId,'PATCH',decision)).status,200);
    assert.equal(tx[0].sql,'BEGIN');
    assert.match(tx[1].sql,/FOR UPDATE OF r/);
    assert.match(tx[1].sql,/c\.enabled/);
    assert.match(tx[1].sql,/public\.agency_memberships/);
    assert.match(tx[2].sql,/d\.version=\$3/);
    assert.match(tx[2].sql,/\$2::integer BETWEEN 0 AND d\.capacity/);
    assert.match(tx[2].sql,/c\.enabled/);
    assert.deepEqual(tx[2].params,[departure,4,2,passenger]);
    assert.match(tx[3].sql,/operator_reference=\$2/);
    assert.equal(tx[4].sql,'COMMIT');assert.equal(released(),true);
  },{transaction:[[{departure_id:departure}],[{id:departure}],[{id:requestId,status:'confirmed',operator_reference:'TEST-REF'}]]});
});

test('unauthorized, withdrawn, cancelled or version-conflicted confirmation rolls back',async()=>{
  for(const rows of [[[]],[[{departure_id:departure}],[]]]){
    await withApi(async(call,db,tx,released)=>{
      assert.equal((await call('/manage/'+requestId,'PATCH',decision)).status,409);
      assert.equal(tx.at(-1).sql,'ROLLBACK');assert.equal(released(),true);
      assert.ok(!tx.some(c=>c.sql==='COMMIT'));assert.ok(!tx.some(c=>c.sql.includes("SET status='confirmed'")));
    },{transaction:rows});
  }
});

test('duplicate reference during confirmation rolls back the seat-count update',async()=>{
  await withApi(async(call,db,tx,released)=>{
    assert.equal((await call('/manage/'+requestId,'PATCH',decision)).status,409);
    assert.match(tx[2].sql,/UPDATE public\.live_departures/);
    assert.equal(tx.at(-1).sql,'ROLLBACK');assert.equal(released(),true);
  },{transaction:[[{departure_id:departure}],[{id:departure}],Object.assign(new Error('duplicate'),{code:'23505'})]});
});
