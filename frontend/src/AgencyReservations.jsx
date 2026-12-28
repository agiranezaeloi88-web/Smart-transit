import { useEffect, useRef, useState } from 'react';
import { passengerRequest } from './passengerApi.js';
import { kigaliDateTime } from './liveDates.js';

const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const fare = value => Number(value).toLocaleString('en-RW') + ' RWF';
const statusText = row => row.departure_status === 'cancelled' ? 'Departure cancelled' :
  row.agency_status !== 'verified' && ['requested','confirmed'].includes(row.status) ? 'Agency unavailable — contact support' :
  row.status === 'requested' && new Date(row.departure_at).getTime() <= Date.now() ? 'Departure passed without confirmation' :
  ({requested:'Awaiting agency confirmation',confirmed:'Agency confirmed',declined:'Declined by agency',withdrawn:'Withdrawn'})[row.status] || row.status;

function useReservations(path, revision, enabled = true) {
  const [state, setState] = useState({path:'',rows:null,error:'',truncated:false});
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active=true;
    setState({path,rows:null,error:'',truncated:false});
    passengerRequest(path,{signal:controller.signal}).then(data=>{
      if(active) setState({path,rows:data.reservations || [],error:'',truncated:!!data.truncated});
    }).catch(e=>{
      if(active) setState({path,rows:null,error:e.message,truncated:false});
    });
    return ()=>{active=false;controller.abort();};
  },[path,revision,enabled,refresh]);
  return {...(state.path===path?state:{rows:null,error:'',truncated:false}),reload:()=>setRefresh(n=>n+1)};
}

export function ReservationRequest({ departure, passengerName = '', onClose }) {
  const [name,setName]=useState(passengerName.slice(0,120));
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [outcome,setOutcome]=useState(null);
  const [error,setError]=useState('');
  const lock=useRef(false);
  async function submit(event) {
    event.preventDefault();
    if(lock.current||!departure.canRequest||!confirmed) return;
    lock.current=true;setBusy(true);setError('');
    try {
      const result=await passengerRequest('/api/reservations',json('POST',{
        departureId:departure.id, fareRwf:departure.fareRwf, passengerName:name.trim(), confirmed
      }));
      if(!result.reservation?.id||result.reservation.status!=='requested') throw new Error('Check Bookings & payments before retrying; no confirmation was returned.');
      setOutcome(result.reservation);
    }catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}
  }
  if(outcome) return <div className="reservation-form" role="status">
    <strong>Request sent to the agency</strong><p className="live-note">One seat requested, not reserved or paid. Wait for the operator to confirm and share its reference.</p>
    <div className="live-actions"><a href="#/dashboard/bookings" className="button button-teal">View my reservations</a><button type="button" className="button button-light" onClick={onClose}>Close</button></div>
  </div>;
  return <form className="reservation-form" onSubmit={submit}>
    <strong>Request one seat · {fare(departure.fareRwf)}</strong>
    <p className="live-note">{departure.agency} · {kigaliDateTime(departure.departureAt)} · no payment taken.</p>
    <label className="live-field">Passenger name for travel<input value={name} minLength="2" maxLength="120" required disabled={busy} onChange={e=>{setName(e.target.value);setConfirmed(false);}}/></label>
    <label className="live-confirm"><input type="checkbox" checked={confirmed} required disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> I agree to share this name with the agency and understand a request does not hold a seat or issue a ticket.</label>
    {!departure.canRequest && <p role="alert" className="live-note">Availability has changed. Refresh and select an available departure.</p>}
    {error && <p role="alert" className="dash-error">{error}</p>}
    <div className="live-actions"><button type="submit" className="button button-teal" disabled={busy||!confirmed||!departure.canRequest}>{busy?'Sending…':'Send reservation request'}</button><button type="button" className="button button-light" onClick={onClose} disabled={busy}>Cancel</button></div>
  </form>;
}

export function PassengerReservations() {
  const resource=useReservations('/api/reservations/mine',0);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const lock=useRef(false);
  async function withdraw(row) {
    if(lock.current||!window.confirm('Withdraw this pending request? You cannot submit another request for the same departure through SmartTransit.'))return;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{await passengerRequest('/api/reservations/'+row.id+'/withdraw',json('PATCH',{confirmed:true}));setMessage('Reservation request withdrawn.');}
    catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);resource.reload();}
  }
  return <section className="dash-card agency-live">
    <div className="live-heading"><div><h2>Agency reservations</h2><p>Real operator requests · no online payment</p></div><button className="button button-light" disabled={busy} onClick={resource.reload}>Refresh</button></div>
    {message&&<p role="status" className="dash-notice">{message}</p>}{(error||resource.error)&&<p role="alert" className="dash-error">{error||resource.error}</p>}
    {resource.rows===null&&!resource.error?<p role="status">Loading reservations…</p>:resource.rows?.length===0?<p className="live-empty">No agency reservations yet. <a href="#/dashboard/journeys">Find a departure</a> accepting reservation requests.</p>:resource.rows?.map(row=><article className="managed-departure" key={row.id}>
      <div className="live-details"><strong>{row.agency_name} · {row.origin} → {row.destination}</strong><span>{kigaliDateTime(row.departure_at)} · {fare(row.fare_amount_rwf)} · 1 seat</span><small>{row.passenger_name} · Service {row.service_ref}</small><small>SmartTransit request {row.id}</small></div>
      <span className="live-status">{statusText(row)}</span>
      {row.status==='confirmed' && <div className="reservation-reference"><small>Operator reservation reference</small><strong>{row.operator_reference}</strong><p>{row.collection_instructions}</p><p className="live-note">No payment was taken by SmartTransit. Check the agency's ticket issue and travel requirements. This reference is not a SmartTransit travel ticket.</p></div>}
      {row.departure_status==='cancelled'&&<p className="live-note">Contact the agency about any externally issued tickets or payments.</p>}
      {row.status==='requested'&&<button type="button" className="button button-light" disabled={busy} onClick={()=>withdraw(row)}>Withdraw pending request</button>}
    </article>)}
    {resource.truncated&&<p className="live-note">Showing the 100 most recent requests.</p>}
  </section>;
}

function StaffDecision({ row, onDecision, busy }) {
  const [operatorReference,setReference]=useState('');
  const [instructions,setInstructions]=useState('');
  const [availableSeats,setSeats]=useState(String(row.available_seats));
  const [confirmed,setConfirmed]=useState(false);
  const canConfirm=row.reservations_enabled&&row.departure_status==='scheduled'&&new Date(row.departure_at).getTime()>Date.now();
  return <article className="managed-departure">
    <div className="live-details"><strong>{row.passenger_name} · 1 seat · {fare(row.fare_amount_rwf)}</strong><span>{row.origin} → {row.destination} · {kigaliDateTime(row.departure_at)}</span><small>Service {row.service_ref} · Request {row.id}</small><small>Received {kigaliDateTime(row.created_at)}</small></div>
    <span className="live-status">{statusText(row)}</span>
    {row.status==='confirmed'&&<div className="reservation-reference"><strong>{row.operator_reference}</strong><p>{row.collection_instructions}</p></div>}
    {row.status==='requested'&&<>
      {canConfirm?<form className="live-seat-form" onSubmit={e=>{e.preventDefault();onDecision(row,{status:'confirmed',operatorReference,instructions,availableSeats:Number(availableSeats),departureVersion:row.departure_version,confirmed});}}>
        <p className="live-note">Reserve this seat in your actual ticketing system first, then enter its reference and the true remaining inventory. If a save fails, reconcile the reservation with your system before retrying.</p>
        <label className="live-field">Actual operator reservation reference<input value={operatorReference} maxLength="100" required disabled={busy} onChange={e=>{setReference(e.target.value);setConfirmed(false);}}/></label>
        <label className="live-field">Ticket collection / payment instructions<textarea value={instructions} maxLength="500" required disabled={busy} onChange={e=>{setInstructions(e.target.value);setConfirmed(false);}}/></label>
        <label className="live-field">Actual seats remaining after reservation<input type="number" min="0" max={row.capacity} step="1" value={availableSeats} required disabled={busy} onChange={e=>{setSeats(e.target.value);setConfirmed(false);}}/></label>
        <label className="live-confirm"><input type="checkbox" checked={confirmed} required disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> I reserved the seat with the operator and confirm this reference, instructions and remaining seat count are accurate.</label>
        <button type="submit" className="button button-teal" disabled={busy||!confirmed}>Confirm operator reservation</button>
      </form>:<p className="live-note">This request cannot be confirmed: departure is closed or reservation authorization is disabled.</p>}
      <button type="button" className="button button-light" disabled={busy} onClick={()=>{if(window.confirm('Decline this pending request? Ensure no seat remains reserved in the agency system.'))onDecision(row,{status:'declined',confirmed:true});}}>Decline request</button>
    </>}
  </article>;
}

export function AgencyReservationQueue({agencyId,date,revision,enabled,onUpdated}) {
  const resource=useReservations('/api/reservations/manage?'+new URLSearchParams({agencyId,date}),revision,!!agencyId&&!!date);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  const [generation,setGeneration]=useState(0);
  const lock=useRef(false);
  async function decide(row,body) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{await passengerRequest('/api/reservations/manage/'+row.id,json('PATCH',body));setMessage(body.status==='confirmed'?'Operator reservation reference recorded and inventory updated.':'Request declined.');}
    catch(e){setError(e.message);}
    finally{lock.current=false;setBusy(false);setGeneration(n=>n+1);resource.reload();onUpdated();}
  }
  return <section className="agency-live">
    <div className="live-heading"><div><h3>Agency reservation requests</h3><p>{enabled?'Operator approval active':'Reservation approval not active — no new requests accepted'}</p></div><button className="button button-light" type="button" disabled={busy} onClick={()=>{setError('');setGeneration(n=>n+1);resource.reload();}}>Refresh queue</button></div>
    {message&&<p role="status" className="dash-notice">{message}</p>}{(error||resource.error)&&<p role="alert" className="dash-error">{error||resource.error}</p>}
    {resource.rows===null&&!resource.error?<p role="status">Loading requests…</p>:resource.rows?.length===0?<p className="live-empty">No reservation requests for this date.</p>:resource.rows?.map(row=><StaffDecision key={row.id+':'+row.status+':'+row.departure_version+':'+generation} row={row} busy={busy} onDecision={decide}/>)}
    {resource.truncated&&<p className="live-note">Showing the first 200 requests.</p>}
  </section>;
}
