import { useEffect, useRef, useState } from 'react';
import { passengerRequest } from './passengerApi.js';
import PlaceSelect from './PlaceSelect.jsx';
import { AgencyReservationQueue } from './AgencyReservations.jsx';
import { kigaliDate, kigaliDateTime } from './liveDates.js';

const initialForm = { serviceRef: '', from: 'Nyabugogo Bus Park (Nyarugenge)', to: '', time: '', fareRwf: '', capacity: '', availableSeats: '', confirmed: false };
function updatePayload(form) {
  return { ...form, fareRwf: Number(form.fareRwf), capacity: Number(form.capacity), availableSeats: Number(form.availableSeats) };
}
const jsonRequest = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function ManagedDeparture({ row, onUpdate, busy }) {
  const [seats, setSeats] = useState(String(row.available_seats));
  const [confirmed, setConfirmed] = useState(false);
  const closed = row.status !== 'scheduled' || new Date(row.departure_at).getTime() <= Date.now();
  return <article className="managed-departure">
    <div className="live-details"><strong>{kigaliDateTime(row.departure_at)} · {row.service_ref}</strong><span>{row.origin} → {row.destination}</span><small>{row.fare_amount_rwf.toLocaleString('en-RW')} RWF · Capacity {row.capacity} · {row.status}</small><small>Last confirmed {kigaliDateTime(row.updated_at)}</small></div>
    {closed ? <p className="live-note">{row.status === 'cancelled' ? 'Cancelled' : 'Departure time has passed'}</p> : <form className="live-seat-form" onSubmit={e => { e.preventDefault(); onUpdate(row, { status: 'scheduled', availableSeats: Number(seats), confirmed }); }}>
      <label className="live-field">Remaining seats<input type="number" min="0" max={row.capacity} step="1" value={seats} required disabled={busy} onChange={e => { setSeats(e.target.value); setConfirmed(false); }} /></label>
      <label className="live-confirm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required disabled={busy}/> I confirm the current remaining seats.</label>
      <div className="live-actions"><button className="button button-teal" type="submit" disabled={busy || !confirmed}>Confirm seats</button>
      <button type="button" className="button button-light" disabled={busy} onClick={() => {
        if (window.confirm('Mark this actual departure as cancelled? Passengers will see it as cancelled.')) onUpdate(row, { status: 'cancelled', confirmed: true });
      }}>Cancel departure</button></div>
    </form>}
  </article>;
}

export default function AgencyDepartures() {
  const [agencies, setAgencies] = useState(null);
  const [agencyId, setAgencyId] = useState('');
  const [date, setDate] = useState(kigaliDate);
  const [form, setForm] = useState(initialForm);
  const [rows, setRows] = useState(null);
  const [truncated, setTruncated] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const selectionKey = agencyId + ':' + date;
  const [loadedKey, setLoadedKey] = useState('');
  useEffect(() => {
    const controller = new AbortController(); let active = true;
    passengerRequest('/api/transport/manage/agencies', { signal: controller.signal })
      .then(data => { if (active) { setAgencies(data.agencies); setAgencyId(data.agencies[0]?.id || ''); } })
      .catch(e => { if (active) { setError(e.message); setAgencies([]); } });
    return () => { active = false; controller.abort(); };
  }, []);
  useEffect(() => {
    if (!agencyId || !date) return;
    let active = true;
    const controller = new AbortController();
    setRows(null); setTruncated(false);
    passengerRequest('/api/transport/manage/departures?' + new URLSearchParams({ agencyId, date }), { signal: controller.signal })
      .then(data => { if (active) { setRows(data.departures); setLoadedKey(selectionKey); setTruncated(data.truncated); } })
      .catch(e => { if (active) { setError(e.message); setRows(null); } });
    return () => { active = false; controller.abort(); };
  }, [agencyId, date, revision]);
  function field(key, value) { setForm(f => ({ ...f, [key]: value, ...(key === 'confirmed' ? {} : { confirmed: false }) })); }
  async function mutate(path, method, body, success) {
    if (locked.current) return;
    locked.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await passengerRequest(path, jsonRequest(method, body));
      setNotice(success);
      if (method === 'POST') setForm(initialForm);
    } catch (e) { setError(e.message); }
    finally { setRevision(v => v + 1); setBusy(false); locked.current = false; }
  }
  const ready = !!agencyId && !!date;
  return <div className="dash-card agency-live">
    <h2>Manage live bus departures</h2><p className="live-note">Publish only actual trips for your verified agency. Confirm seat counts whenever seats change; unconfirmed counts become unknown to passengers after five minutes.</p>
    {error && <p role="alert" className="dash-error">{error}</p>}
    {notice && <p role="status" className="dash-notice">{notice}</p>}
    {agencies === null ? <p role="status">Checking agency permissions…</p> : !agencies.length ?
      <p className="live-empty">No verified agency membership is available for this account. Ask the platform administrator to verify the agency and assign your staff role.</p> :
      <>
        <div className="live-form-grid">
          <label className="live-field">Your verified agency<select value={agencyId} disabled={busy} onChange={e => { setAgencyId(e.target.value); setForm(initialForm); setNotice(''); setError(''); }}>{agencies.map(a => <option key={a.id} value={a.id}>{a.display_name}</option>)}</select></label>
          <label className="live-field">Departure date<input type="date" value={date} min={kigaliDate()} max={kigaliDate(90)} disabled={busy} onChange={e => { setDate(e.target.value); field('confirmed', false); setError(''); setNotice(''); }}/></label>
        </div>
        <form className="live-publish-form" onSubmit={e => {
          e.preventDefault();
          mutate('/api/transport/manage/departures', 'POST', { ...updatePayload(form), agencyId, date }, 'Departure published. Passengers can now see the agency update.');
        }}>
          <h3>Publish a departure</h3>
          <div className="live-form-grid">
            <label className="live-field">Service reference<input value={form.serviceRef} placeholder="Actual trip / fleet reference" onChange={e => field('serviceRef', e.target.value)} maxLength="60" required disabled={busy}/></label>
            <label className="live-field">Departure time (Rwanda)<input type="time" value={form.time} onChange={e => field('time', e.target.value)} required disabled={busy}/></label>
            <label className="live-field">Boarding location<PlaceSelect excludeCity value={form.from} excluded={form.to} onChange={v => field('from', v)} disabled={busy}/></label>
            <label className="live-field">Arrival location<PlaceSelect excludeCity value={form.to} excluded={form.from} onChange={v => field('to', v)} placeholder="Choose destination" disabled={busy}/></label>
            <label className="live-field">Actual fare (RWF)<input type="number" min="1" max="1000000" step="1" value={form.fareRwf} onChange={e => field('fareRwf', e.target.value)} required disabled={busy}/></label>
            <label className="live-field">Seat capacity<input type="number" min="1" max="200" step="1" value={form.capacity} onChange={e => field('capacity', e.target.value)} required disabled={busy}/></label>
            <label className="live-field">Remaining seats<input type="number" min="0" max={form.capacity || 200} step="1" value={form.availableSeats} onChange={e => field('availableSeats', e.target.value)} required disabled={busy}/></label>
          </div>
          <label className="live-confirm"><input type="checkbox" checked={form.confirmed} onChange={e => field('confirmed', e.target.checked)} required disabled={busy}/> I confirm these are actual agency schedule, fare and inventory details. Do not enter test data.</label>
          <button className="button button-teal" type="submit" disabled={busy || !ready || !form.confirmed || !form.to}>{busy ? 'Saving…' : 'Publish live departure'}</button>
        </form>
        <div className="live-heading"><h3>Published departures</h3><button type="button" className="button button-light" disabled={busy || !ready} onClick={() => { setError(''); setRevision(v => v + 1); }}>Refresh list</button></div>
        {!ready ? <p>Choose a departure date.</p> : rows === null || loadedKey !== selectionKey ? <p className="live-note">{error ? 'Departure list unavailable.' : 'Loading departures…'}</p> : !rows.length ? <p className="live-empty">No departures published for this date.</p> : rows.map(row => <ManagedDeparture key={row.id + ':' + row.version + ':' + revision} row={row} busy={busy} onUpdate={(row, body) => mutate('/api/transport/manage/departures/' + row.id, 'PATCH', { ...body, version: row.version }, 'Departure update saved.')}/>)}
        {truncated && <p className="live-note">Showing the first 200 departures.</p>}
        {ready && <AgencyReservationQueue key={selectionKey} agencyId={agencyId} date={date} revision={revision} enabled={agencies.find(a=>a.id===agencyId)?.reservations_enabled===true} onUpdated={()=>setRevision(n=>n+1)}/>}
      </>}
  </div>;
}
