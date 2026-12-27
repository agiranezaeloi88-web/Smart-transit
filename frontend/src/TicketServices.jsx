import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { getPassengerToken } from './passengerApi.js';

export function TicketQr({ code }) {
  const [image, setImage] = useState('');
  const [error, setError] = useState(false);
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = 'ticket=' + encodeURIComponent(code);
  const verificationUrl = url.toString();

  useEffect(() => {
    let active = true;
    setImage('');
    setError(false);
    QRCode.toDataURL(verificationUrl, { width: 300, margin: 4, errorCorrectionLevel: 'M' })
      .then((dataUrl) => { if (active) setImage(dataUrl); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [verificationUrl]);

  return <div className="ticket-qr">
    {image ? <img src={image} width="180" height="180" alt="QR code for database-backed demo ticket verification" /> : <p role="status">{error ? 'QR could not be generated. Use the ticket code to verify.' : 'Generating security QR…'}</p>}
    <small>Scan with a phone camera to open ticket verification.</small>
    <a className="inline-link demo-ticket-verify-link" href={verificationUrl} target="_blank" rel="noopener noreferrer">Check this demo ticket</a>
    <button className="button button-teal demo-ticket-print" type="button" disabled={!image} onClick={() => window.print()}>Print / Save as PDF</button>
  </div>;
}

export function TicketVerification({ user, onSignIn }) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(false);

  useEffect(() => {
    const readScan = () => {
      const scanned = new URLSearchParams(window.location.hash.slice(1)).get('ticket');
      if (scanned) {
        setCode(scanned.slice(0, 40).toUpperCase());
        setResult(null);
        setError('');
        document.getElementById('ticket-check')?.scrollIntoView({ block: 'start' });
      }
    };
    readScan();
    window.addEventListener('hashchange', readScan);
    return () => window.removeEventListener('hashchange', readScan);
  }, []);

  async function checkTicket(event) {
    event.preventDefault();
    if (!user || request.current) return;
    request.current = true;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const token = await getPassengerToken();
      const response = await fetch('/api/payments/verify/' + encodeURIComponent(code.trim().toUpperCase()), {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store'
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.sandbox !== true) throw new Error(data.error || 'Ticket verification failed.');
      setResult(data);
    } catch (err) {
      setError(err.message || 'Ticket verification failed.');
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  async function redeemTicket() {
    if (!user || !result?.can_redeem || request.current) return;
    if (!window.confirm('Mark this DEMO ticket as used? This test action cannot be repeated.')) return;
    request.current = true;
    setBusy(true);
    setError('');
    try {
      const token = await getPassengerToken();
      const response = await fetch('/api/payments/verify/' + encodeURIComponent(result.ticket_code) + '/redeem', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store'
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setResult(null);
        throw new Error(data.error || 'Ticket could not be marked as used.');
      }
      setResult(previous => ({ ...previous, ...data, can_redeem: false }));
    } catch (err) {
      setError(err.message || 'Ticket could not be marked as used.');
    } finally {
      request.current = false;
      setBusy(false);
    }
  }

  return <section className="ticket-verification section" id="ticket-check">
    <div><p className="eyebrow">TICKET SECURITY · TEST MODE</p><h2>Verify a demo ticket.</h2><p>Scan the ticket QR with a phone camera or enter its code. Results are checked against the SmartTransit database. Demo tickets are never valid for boarding.</p></div>
    <article className="booking-summary">
      {!user ? <><p>Sign in to check your own ticket.</p>{code && <p>Scanned code: <strong>{code}</strong></p>}<button className="button button-teal" type="button" onClick={onSignIn}>Sign in to verify</button></> :
        <><form className="sandbox-payment-form" onSubmit={checkTicket}>
          <label>Demo ticket code<input autoComplete="off" value={code} maxLength={40} placeholder="ST-TEST-…" disabled={busy} required onChange={event => { setCode(event.target.value.toUpperCase()); setResult(null); setError(''); }} /></label>
          <button className="button button-teal" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Verify ticket'}</button>
        </form>
        {error && <p className="account-message" role="alert">{error}</p>}
        {result && <div className={'ticket-check-result ' + result.status} role="status">
          <strong>{({ verified_unused: 'Verified demo ticket · unused', already_used: 'Already used · duplicate scan', invalid: 'Invalid or cancelled demo ticket' })[result.status] || 'Unknown status'}</strong>
          <span>{result.origin} → {result.destination}</span>
          <span>Test fare: RWF {Number(result.fare_amount_rwf).toLocaleString()}</span>
          <span>Code: {result.ticket_code}</span>
          {result.used_at && <span>Test use recorded: {new Date(result.used_at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })} Rwanda time</span>}
          {result.can_redeem && <button className="button button-teal" type="button" disabled={busy} onClick={redeemTicket}>Mark demo ticket as used</button>}
          <small>TEST ONLY · Not a valid travel ticket.</small>
        </div>}
        </>}
    </article>
  </section>;
}
