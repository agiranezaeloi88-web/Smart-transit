import { useEffect, useState } from 'react';
import { kigaliDate, kigaliTime, kigaliDateTime } from './liveDates.js';
import { ReservationRequest } from './AgencyReservations.jsx';
import './styles/live-transport.css';

const POLL_MS = 30_000;

export default function LiveDepartures({ from, to, operator = '', signedIn = false, passengerName = '', onSignIn, initialDate }) {
  const [date, setDate] = useState(() => initialDate || kigaliDate());
  const [selected, setSelected] = useState(null);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ key: '', data: null, error: '', loading: true });
  const ready = !!from && !!to && from !== to && !!date;
  const query = ready ? new URLSearchParams({ from, to, date, operator }).toString() : '';
  useEffect(() => { setSelected(null); }, [query]);
  useEffect(() => {
    if (!query) return;
    let active = true, timer, controller, inFlight = false, refreshWhenFinished = false;
    setState({ key: query, data: null, error: '', loading: true });
    async function refresh() {
      if (!active || document.visibilityState === 'hidden') return;
      if (inFlight) { refreshWhenFinished = true; return; }
      inFlight = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12_000);
      try {
        const response = await fetch('/api/transport/departures?' + query, { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.departures)) throw new Error(data.error || 'Could not load live departures.');
        if (active && document.visibilityState !== 'hidden' && !refreshWhenFinished) setState({ key: query, data, error: '', loading: false });
      } catch {
        // Remove old availability instead of presenting it as live.
        if (active && document.visibilityState !== 'hidden' && !refreshWhenFinished) setState({ key: query, data: null, error: 'Live data is unavailable right now. No seat count can be confirmed.', loading: false });
      } finally {
        clearTimeout(timeout);
        inFlight = false;
        if (refreshWhenFinished) { refreshWhenFinished = false; refresh(); }
      }
    }
    refresh();
    timer = setInterval(refresh, POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        // Don't display cached counts from before the tab was hidden.
        setState({ key: query, data: null, error: '', loading: true });
        refresh();
      } else {
        controller?.abort();
        setState({ key: query, data: null, error: '', loading: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { active = false; clearInterval(timer); controller?.abort(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [query, revision]);
  const current = state.key === query ? state : { loading: true, data: null, error: '' };
  return <section className="live-transport">
    <div className="live-heading"><div><h3>Live departures &amp; seats</h3><p>Verified agency updates · Rwanda time</p></div>
      <button type="button" className="button button-light" disabled={!ready || current.loading} onClick={() => setRevision(v => v + 1)}>Refresh</button>
    </div>
    <label className="live-field">Travel date<input type="date" value={date} min={kigaliDate()} max={kigaliDate(90)} onChange={e => setDate(e.target.value)} /></label>
    {!ready ? <p className="live-note">Choose a departure, destination and date to check agency updates.</p> :
      current.loading ? <p role="status" className="live-note">Checking agency departures…</p> :
      current.error ? <p role="alert" className="live-note">{current.error}</p> :
      <>
        <p className="live-note">Last checked {kigaliDateTime(current.data.checkedAt)} · refreshes every 30 seconds while this page is visible.</p>
        {!current.data.departures.length && <p className="live-empty">No verified agency has published an upcoming departure for this selection. Published route references below are not live schedules.</p>}
        <div className="live-list">{current.data.departures.map(item => <article className="live-row" key={item.id}>
          <div className="live-time"><strong>{kigaliTime(item.departureAt)}</strong><small>Departure</small></div>
          <div className="live-details"><strong>{item.agency}</strong><span>{item.from} → {item.to}</span><small>Service {item.serviceRef} · {Number(item.fareRwf).toLocaleString('en-RW')} RWF</small><small>Agency update: {kigaliDateTime(item.updatedAt)}</small></div>
          <div className="live-status-wrap"><span className={'live-status live-' + item.availability}>{item.availability === 'cancelled' ? 'Cancelled' : item.availability === 'full' ? 'Full · 0 seats' : item.availability === 'available' ? item.availableSeats + ' seat' + (item.availableSeats === 1 ? '' : 's') + ' left' : 'Availability unknown'}</span>{item.canRequest ? <button type="button" className="button button-teal" onClick={() => signedIn ? setSelected(item.id) : onSignIn?.(date)}>{signedIn ? 'Request seat' : 'Sign in to request'}</button> : item.availability === 'available' && !item.reservationsEnabled ? <small className="live-note">Agency reservation access not enabled</small> : null}</div>
          {signedIn && selected === item.id && <ReservationRequest key={item.id} departure={item} passengerName={passengerName} onClose={() => setSelected(null)}/>}
        </article>)}</div>
        {current.data.truncated && <p className="live-note">Showing the first 100 departures. Narrow your route or agency selection.</p>}
      </>}
    <p className="live-note">Seat counts are agency-reported and withheld after 5 minutes without confirmation. Only approved agencies accept seat requests. A request does not reserve a seat until the operator confirms; demo payments never reserve seats.</p>
  </section>;
}
