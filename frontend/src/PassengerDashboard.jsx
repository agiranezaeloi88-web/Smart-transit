import { useEffect, useRef, useState } from 'react';
import BrandLogo from './BrandLogo.jsx';
import PlaceSelect from './PlaceSelect.jsx';
import LiveDepartures from './LiveDepartures.jsx';
import AgencyDepartures from './AgencyDepartures.jsx';
import { PassengerReservations } from './AgencyReservations.jsx';
import { journeyOptions, journeyKey } from './transportData.js';
import { AgencySelect, ServiceFacts, ServiceDirectory } from './ServiceDirectory.jsx';
import { findOperator, demoFareFor } from './operatorCatalog.js';
import { passengerRequest } from './passengerApi.js';
import { dashboardHash } from './dashboardNavigation.js';
import { TicketQr, TicketVerification } from './TicketServices.jsx';
import './styles/dashboard.css';

const sections = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'journeys', label: 'Plan a journey', icon: 'route' },
  { id: 'agencies', label: 'Transport agencies', icon: 'bus' },
  { id: 'bookings', label: 'Bookings & payments', icon: 'ticket' },
  { id: 'verify', label: 'Verify a ticket', icon: 'scan' },
  { id: 'account', label: 'My account', icon: 'user' },
  { id: 'operations', label: 'Agency departures', icon: 'bus' }
];
const paymentMethods = { mtn_momo: 'MTN Mobile Money', airtel_money: 'Airtel Money', card: 'Bank card' };
const languages = { en: 'English', rw: 'Kinyarwanda', fr: 'French' };
const rwf = value => Number(value).toLocaleString('en-RW') + ' RWF';
const dateLabel = value => new Date(value).toLocaleString('en-GB', { timeZone: 'Africa/Kigali', dateStyle: 'medium', timeStyle: 'short' });
const statusLabel = value => String(value || 'Not recorded').replaceAll('_', ' ');

function Icon({ name }) {
  const paths = {
    home: 'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',
    route: 'M6 7h10a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10 M6 3 2 7l4 4 M18 15l4 4-4 4',
    bus: 'M5 17V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v11H5zm0-8h14 M5 17v3m14-3v3 M8 13h1m6 0h1',
    ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4V7Zm13 0v2m0 3v2m0 3v1',
    scan: 'M3 8V4h4m10 0h4v4m0 8v4h-4m-10 0H3v-4M4 12h16',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9v-2a7 7 0 0 1 14 0v2',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    exit: 'M10 4H4v16h6m4-13 5 5-5 5m-5-5h10'
  };
  return <svg className="dash-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.arrow}/></svg>;
}

function DashboardLink({ section, children, className = '', ...props }) {
  return <a href={dashboardHash(section)} className={className} {...props}>{children}</a>;
}

function EmptyState({ title, detail, action }) {
  return <div className="dash-empty"><strong>{title}</strong><p>{detail}</p>{action}</div>;
}

function usePassengerResource(path, revision = 0, enabled = true) {
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    setState({ loading: true, data: null, error: '' });
    passengerRequest(path, { signal: controller.signal })
      .then(data => { if (active) setState({ loading: false, data, error: '' }); })
      .catch(error => { if (active) setState({ loading: false, data: null, error: error.message }); });
    return () => { active = false; controller.abort(); };
  }, [path, revision, retry, enabled]);
  return { ...state, reload: () => setRetry(v => v + 1) };
}

function ResourceState({ resource, label }) {
  if (resource.loading) return <p className="dash-resource-state" role="status">Loading {label}…</p>;
  if (resource.error) return <div className="dash-error" role="alert"><p>{resource.error}</p><button className="button button-light" onClick={resource.reload}>Try again</button></div>;
  return null;
}

function DemoTicket({ booking, user }) {
  if (!booking?.ticket_code) return null;
  return <article className="demo-ticket" aria-label="SmartTransit demo ticket">
    <div className="demo-ticket-head"><BrandLogo className="receipt-logo" decorative={false} /><div><strong>SmartTransit Rwanda</strong><small>Digital passenger ticket</small></div></div>
    <p className="demo-ticket-warning">DEMO TICKET · NOT VALID FOR TRAVEL</p>
    <div className="demo-ticket-journey"><div><small>DEPARTURE</small><strong>{booking.origin}</strong></div><span aria-hidden="true">→</span><div><small>DESTINATION</small><strong>{booking.destination}</strong></div></div>
    <dl className="demo-ticket-details">
      <div><dt>Passenger</dt><dd>{user.profile?.display_name || user.name || 'Passenger'}</dd></div>
      <div><dt>Test fare</dt><dd>{rwf(booking.fare_amount_rwf)}</dd></div>
      <div><dt>Payment method</dt><dd>{paymentMethods[booking.method] || 'Sandbox'}</dd></div>
      <div><dt>Payment status</dt><dd>Simulated success</dd></div>
      <div><dt>Issued (Rwanda time)</dt><dd>{dateLabel(booking.created_at)}</dd></div>
    </dl>
    <div className="demo-ticket-code"><small>DEMO TICKET CODE</small><strong>{booking.ticket_code}</strong><small>PAYMENT REFERENCE</small><span>{booking.provider_reference}</span></div>
    <p className="demo-ticket-footer"><strong>Gerayo Amahoro</strong> · No real money moved.</p>
    <TicketQr key={booking.ticket_code} code={booking.ticket_code} />
  </article>;
}

function BookingRows({ resource, onTicket, compact = false }) {
  if (resource.loading || resource.error) return <ResourceState resource={resource} label="your bookings" />;
  const rows = resource.data?.bookings || [];
  if (!rows.length) return <EmptyState title="No bookings yet" detail="Choose a sample journey and try the test checkout." action={<DashboardLink section="journeys" className="button button-teal">Plan a journey <Icon name="arrow"/></DashboardLink>}/>;
  return <div className="dash-booking-list">
    {(compact ? rows.slice(0, 3) : rows).map(row => <article className="dash-booking-row" key={row.booking_id}>
      <div className="dash-row-icon"><Icon name="ticket"/></div>
      <div className="dash-booking-route"><strong>{row.origin} <span>→</span> {row.destination}</strong><small>{dateLabel(row.created_at)} · {paymentMethods[row.method] || 'Payment not recorded'}</small><small>{row.provider_reference || ''}</small></div>
      <div className="dash-booking-value"><strong>{rwf(row.fare_amount_rwf)}</strong><small className="dash-status">{statusLabel(row.booking_status)} · {statusLabel(row.payment_status)}</small></div>
      {row.ticket_code && row.booking_status === 'confirmed' && row.payment_status === 'succeeded' &&
        (compact ? <DashboardLink section="bookings" className="button button-light">View</DashboardLink> : <button className="button button-light" onClick={() => onTicket(row)}>View ticket</button>)}
    </article>)}
  </div>;
}

function Agencies({ resource, onPlan, disabled }) {
  return <div className="dash-card">
    <div className="dash-card-heading"><div><h2>Agency directory</h2><p>Verified SmartTransit agency identities and separate public route, fare and timetable references.</p></div></div>
    <ResourceState resource={resource} label="verified agency records" />
    <ServiceDirectory verifiedAgencies={resource.data?.agencies || []} onPlan={onPlan} disabled={disabled} />
  </div>;
}

export default function PassengerDashboard({ user, route, initialJourney, initialLiveSearch, onSignOut, signingOut, accountMessage }) {
  const staff = (user.roles || []).some(role => role === 'agency_owner' || role === 'agency_staff');
  const section = route.section;
  const name = user.profile?.display_name || user.name || 'Passenger';
  const [revision, setRevision] = useState(0);
  const bookings = usePassengerResource('/api/payments/mine', revision, section === 'overview' || section === 'bookings');
  const agencies = usePassengerResource('/api/account/agencies', 0, section === 'agencies');
  const [departure, setDeparture] = useState(initialJourney?.from || initialLiveSearch?.from || 'Kigali');
  const [destination, setDestination] = useState(initialJourney?.to || initialLiveSearch?.to || '');
  const [agencyFilter, setAgencyFilter] = useState(initialJourney?.operatorId || initialLiveSearch?.operatorId || '');
  const [chosen, setChosen] = useState(initialJourney || null);
  const [amount, setAmount] = useState(String(demoFareFor(initialJourney)));
  const [method, setMethod] = useState('mtn_momo');
  const [receipt, setReceipt] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);
  const submitting = useRef(false);
  const [openTicket, setOpenTicket] = useState(null);
  const visibleJourneys = journeyOptions(departure, destination, agencyFilter);
  const latestBookings = bookings.data?.bookings || [];

  function clearSelection() {
    setChosen(null);
    setAmount('1000');
    setReceipt(null);
    setPaymentError('');
  }

  function changeDeparture(value) {
    if (submitting.current) return;
    setDeparture(value);
    if (destination === value) setDestination('');
    clearSelection();
  }

  function changeDestination(value) {
    if (submitting.current) return;
    setDestination(value);
    clearSelection();
  }

  function changeAgency(value) {
    if (submitting.current) return;
    setAgencyFilter(value);
    clearSelection();
  }

  function planAgencyRoute(service) {
    if (submitting.current) return;
    setDeparture(service.from);
    setDestination(service.to);
    setAgencyFilter(service.operatorId);
    clearSelection();
    window.location.hash = dashboardHash('journeys');
  }

  function chooseJourney(journey) {
    if (submitting.current) return;
    setChosen(journey);
    setAmount(String(demoFareFor(journey)));
    setReceipt(null);
    setPaymentError('');
    window.requestAnimationFrame(() => document.getElementById('dashboard-checkout')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  async function pay(event) {
    event.preventDefault();
    if (submitting.current || !chosen) return;
    const amountRwf = Number(amount);
    if (!Number.isSafeInteger(amountRwf) || amountRwf < 1 || amountRwf > 1000000) {
      setPaymentError('Enter a whole-number test amount between 1 and 1,000,000 RWF.');
      return;
    }
    submitting.current = true;
    setPaymentBusy(true);
    setPaymentError('');
    setReceipt(null);
    try {
      const result = await passengerRequest('/api/payments/sandbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origin: chosen.from, destination: chosen.to, method, amountRwf })
      });
      if (!result.booking?.ticket_code || result.payment?.status !== 'succeeded') throw new Error('No confirmed demo ticket was returned. Check your booking history before retrying.');
      setReceipt({ ...result.booking, method: result.payment.method, provider_reference: result.payment.provider_reference });
      setRevision(n => n + 1);
    } catch (error) {
      setPaymentError(error.message);
      setRevision(n => n + 1);
    } finally {
      submitting.current = false;
      setPaymentBusy(false);
    }
  }

  return <div className="passenger-shell">
    <aside className="dash-sidebar">
      <a className="brand dash-brand" href={dashboardHash()}><BrandLogo className="brand-mark"/><span>SmartTransit <b>Rwanda</b><small>Passenger portal</small></span></a>
      <nav aria-label="Passenger dashboard" className="dash-nav">
        {sections.filter(item => staff || item.id !== 'operations').map(item => <DashboardLink key={item.id} section={item.id} className={'dash-nav-link' + (section === item.id ? ' active' : '')} aria-current={section === item.id ? 'page' : undefined}><Icon name={item.icon}/><span>{item.label}</span></DashboardLink>)}
      </nav>
      <div className="dash-sidebar-bottom"><span className="dash-test-label">Development preview</span><button className="dash-nav-link dash-signout" type="button" onClick={onSignOut} disabled={signingOut || paymentBusy}><Icon name="exit"/>{signingOut ? 'Signing out…' : 'Sign out'}</button></div>
    </aside>
    <main key={section} className="dash-main book-page-turn" id="dashboard-content">
      <header className="dash-header"><div><p className="dash-muted dash-breadcrumb">Passenger portal / {sections.find(item => item.id === section)?.label}</p><h1>{section === 'overview' ? 'Welcome, ' + name : sections.find(item => item.id === section)?.label}</h1></div><DashboardLink section="account" className="dash-profile-chip" aria-label="My account"><div className="dash-avatar">{name.trim().charAt(0).toUpperCase() || 'P'}</div><span><strong>{name}</strong><small>My account</small></span></DashboardLink></header>
      {accountMessage && <p className="dash-notice" role="status">{accountMessage}</p>}
      {section === 'overview' && <>
        <section className="dash-welcome"><div><p className="dash-welcome-eyebrow">SmartTransit Rwanda</p><h2>Where are you going next?</h2><p>Plan your journey, find transport agencies and manage your digital tickets in one place.</p><DashboardLink section="journeys" className="button button-gold">Plan a journey <Icon name="arrow"/></DashboardLink></div><div className="dash-welcome-art" aria-hidden="true"><Icon name="bus"/><span>KIGALI</span><i/><span>RWANDA</span></div></section>
        <div className="dash-service-grid">
          {[['agencies','bus','Transport agencies','Browse the agency directory.'],['bookings','ticket','My bookings','View agency reservations and test payments.'],['verify','scan','Ticket verification','Scan or enter your demo ticket code.']].map(([id,icon,title,detail]) => <DashboardLink key={id} section={id} className="dash-service"><span className="dash-row-icon"><Icon name={icon}/></span><strong>{title}</strong><p>{detail}</p><span className="dash-service-arrow"><Icon name="arrow"/></span></DashboardLink>)}
        </div>
        <section className="dash-card"><div className="dash-card-heading"><div><h2>Recent bookings</h2><p>{bookings.data ? latestBookings.length + ' recent booking' + (latestBookings.length === 1 ? '' : 's') : 'Your passenger history'}</p></div><DashboardLink section="bookings" className="inline-link">View all →</DashboardLink></div><BookingRows resource={bookings} compact /></section>
        <p className="dash-muted">Check date-specific agency departures and fresh seat counts in Plan a journey. Published references, test payments and demo tickets remain separate.</p>
      </>}
      {section === 'journeys' && <><p className="dash-muted">Check live departures and request a seat from approved agencies. Published references and demo payments stay separate.</p>
        <div className="dash-journey-layout"><section className="dash-card"><div className="dash-card-heading"><div><h2>Find a journey</h2><p>Live agency updates and published references</p></div></div>
          <div className="dash-filter-row"><label className="dash-field">Departure<PlaceSelect value={departure} onChange={changeDeparture} disabled={paymentBusy} /></label><label className="dash-field">Destination<PlaceSelect value={destination} onChange={changeDestination} excluded={departure} disabled={paymentBusy} placeholder="Choose destination" /></label><label className="dash-field">Agency<AgencySelect value={agencyFilter} onChange={changeAgency} disabled={paymentBusy} /></label></div>
          <LiveDepartures signedIn passengerName={name} from={departure} to={destination} operator={agencyFilter} initialDate={initialLiveSearch?.date}/>
          <h3>Published route references</h3>
          <div className="dash-route-list">
            {visibleJourneys.map(item => <article className={'dash-route-row' + (chosen && journeyKey(chosen) === journeyKey(item) ? ' selected' : '')} key={journeyKey(item)}><div className="dash-row-icon"><Icon name="route"/></div><div><strong>{item.from} → {item.to}</strong><ServiceFacts service={item}/></div><button className="button button-light" onClick={() => chooseJourney(item)} disabled={paymentBusy}>{chosen && journeyKey(chosen) === journeyKey(item) ? 'Selected' : 'Select'}</button></article>)}
            {!visibleJourneys.length && <p className="dash-muted">{agencyFilter ? 'No listed services match. Try another agency or choose All agencies.' : 'Choose a destination to preview your journey.'}</p>}
          </div>
        </section>
        <section id="dashboard-checkout" className="dash-card dash-checkout"><h2>Test checkout</h2><p className="dash-muted">Sandbox only · not a real booking.</p>
          {chosen ? <><h3>{chosen.from} → {chosen.to}</h3>{chosen.operatorId ? <><p className="dash-muted">Selected listing: <strong>{findOperator(chosen.operatorId)?.name}</strong></p><ServiceFacts service={chosen}/><p className="dash-muted">The demo ticket tests your route and amount only; it does not reserve an operator, departure time or seat.</p></> : chosen.tariffOnly ? <><ServiceFacts service={chosen}/><p className="dash-muted">Tariff reference only; no agency reservation.</p></> : <p className="dash-muted">Planning preview only. No operator or schedule has been confirmed.</p>}<p className="dash-muted">Test amount uses the RURA reference when available, otherwise the listed fare or a 1,000 RWF test default. You may change it for testing.</p><form className="sandbox-payment-form" onSubmit={pay}><label>Test fare (RWF)<input type="number" min="1" max="1000000" step="1" value={amount} disabled={paymentBusy} onChange={e => setAmount(e.target.value)} required /></label><label>Test payment method<select value={method} disabled={paymentBusy} onChange={e => setMethod(e.target.value)}>{Object.entries(paymentMethods).map(([id,label]) => <option value={id} key={id}>{label} · test</option>)}</select></label><button className="button button-teal form-submit" disabled={paymentBusy || signingOut || !!receipt} type="submit">{paymentBusy ? 'Simulating…' : receipt ? 'Test payment complete' : 'Simulate payment'}</button></form>
            {paymentError && <p className="dash-error" role="alert">{paymentError} <DashboardLink section="bookings">Check booking history</DashboardLink></p>}
            {receipt && <><p className="dash-notice" role="status">Simulation successful. Your demo ticket is ready.</p><DemoTicket booking={receipt} user={user}/><DashboardLink section="bookings" className="inline-link">View my bookings →</DashboardLink></>}
          </> : <EmptyState title="Select your route" detail="Select a journey to begin the simulation."/>}
        </section></div>
      </>}
      {section === 'operations' && (staff ? <AgencyDepartures/> : <EmptyState title="Agency access required" detail="Only authorized staff of verified agencies can publish departures."/>)}
      {section === 'agencies' && <Agencies resource={agencies} onPlan={planAgencyRoute} disabled={paymentBusy}/>}
      {section === 'bookings' && <><PassengerReservations/><p className="dash-muted">Your most recent 25 demo bookings and payment statuses. Online checkout is test-only.</p><section className="dash-card"><div className="dash-card-heading"><h2>Demo booking history</h2><button className="button button-light" onClick={() => {setOpenTicket(null); bookings.reload();}} disabled={bookings.loading}>Refresh</button></div><BookingRows resource={bookings} onTicket={row => setOpenTicket(row.booking_id)}/></section>
        {openTicket && latestBookings.some(row => row.booking_id === openTicket && row.booking_status === 'confirmed' && row.payment_status === 'succeeded') && <section className="dash-card dash-receipt"><div className="dash-card-heading"><h2>Demo ticket</h2><button className="button button-light" onClick={() => setOpenTicket(null)}>Close</button></div><DemoTicket booking={latestBookings.find(row => row.booking_id === openTicket)} user={user}/></section>}
      </>}
      {section === 'verify' && <section className="dash-card dash-verifier"><TicketVerification key={route.ticket || 'manual'} user={user}/></section>}
      {section === 'account' && <section className="dash-card dash-account"><h2>Passenger profile</h2><p className="dash-muted">Identity and password security are managed by Neon Auth.</p><dl className="dash-profile-details"><div><dt>Full name</dt><dd>{name}</dd></div><div><dt>Email address</dt><dd>{user.email || 'Not provided'}</dd></div><div><dt>Phone</dt><dd>{user.profile?.phone_number || 'Not provided'}</dd></div><div><dt>Preferred language</dt><dd>{languages[user.profile?.preferred_language] || 'English'}</dd></div><div><dt>Account role</dt><dd>{(user.roles || []).map(statusLabel).join(', ') || 'Not assigned'}</dd></div></dl><button className="button button-teal" disabled={signingOut || paymentBusy} onClick={onSignOut}>{signingOut ? 'Signing out…' : 'Sign out securely'}</button></section>}
      <footer className="dash-footer"><span>SmartTransit Rwanda</span><strong>Gerayo Amahoro</strong></footer>
    </main>
  </div>;
}
