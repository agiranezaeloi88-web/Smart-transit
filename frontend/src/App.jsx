import { useEffect, useRef, useState } from 'react';
import { authClient } from './authClient.js';
import QRCode from 'qrcode';

const logoUrl = `${import.meta.env.BASE_URL}smarttransit-logo.webp`;

function BrandLogo({ className = '', decorative = true }) {
  return <img className={`smarttransit-logo ${className}`.trim()} src={logoUrl} alt={decorative ? '' : 'SmartTransit Rwanda'} width="512" height="512" />;
}

const journeys = [
  { from: 'Kigali', to: 'Huye', area: 'Southern Province', time: 'About 3 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Musanze', area: 'Northern Province', time: 'About 2.5 hours', tag: 'Explore Rwanda' },
  { from: 'Kigali', to: 'Rubavu', area: 'Western Province', time: 'About 4 hours', tag: 'Scenic journey' },
  { from: 'Kigali', to: 'Rwamagana', area: 'Eastern Province', time: 'About 1.5 hours', tag: 'Quick trip' },
  { from: 'Kigali', to: 'Muhanga', area: 'Southern Province', time: 'About 1.5 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Nyagatare', area: 'Eastern Province', time: 'About 3.5 hours', tag: 'Discover' }
];
const providers = ['Stella', 'Virunga', 'RTCF', 'Horizon'];

function getSessionUser(result) {
  return result?.data?.user || result?.data?.session?.user || null;
}

// Neon SDK may expose the signed JWT on the session rather than /token.
async function getPassengerToken() {
  let headerToken = null;
  let sessionResult;
  const isJwt = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);

  try {
    sessionResult = await authClient.getSession({
      fetchOptions: {
        credentials: 'include',
        onSuccess: ({ response }) => {
          headerToken = response.headers.get('set-auth-jwt');
        }
      }
    });
    for (const candidate of [headerToken, sessionResult?.data?.session?.token]) {
      if (isJwt(candidate)) return candidate;
    }
  } catch {
    // Fall back to the JWT endpoint when session extraction is unavailable.
  }

  const result = await authClient.token({ fetchOptions: { credentials: 'include' } });
  if (isJwt(result?.data?.token)) return result.data.token;
  throw new Error(result?.error?.message || sessionResult?.error?.message ||
    'Your verified session could not provide a sign-in token. Sign in again and allow cookies for this site.');
}

function TicketQr({ code }) {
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

function TicketVerification({ user, onSignIn }) {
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

export default function App() {
  const [from, setFrom] = useState('Kigali');
  const [to, setTo] = useState('');
  const [matches, setMatches] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [tab, setTab] = useState('register');
  const [currentUser, setCurrentUser] = useState(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSentAt, setOtpSentAt] = useState(null);
  const [accountEmail, setAccountEmail] = useState('');
  const accountRequest = useRef(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sandboxAmount, setSandboxAmount] = useState('1000');
  const [sandboxMethod, setSandboxMethod] = useState('mtn_momo');
  const [sandboxReceipt, setSandboxReceipt] = useState(null);
  const [paymentMessage, setPaymentMessage] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);

  async function connectPassengerProfile(user) {
    const token = await getPassengerToken();

    const response = await fetch('/api/account/bootstrap', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Your account profile could not be loaded.');

    setCurrentUser({ ...user, profile: data.profile, roles: data.roles || [] });
    return data;
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const result = await authClient.getSession();
        const user = getSessionUser(result);
        if (!active || !user) return;
        await connectPassengerProfile(user);
      } catch (error) {
        if (active) setMessage(error.message || 'Could not restore your account session.');
      }
    }
    restoreSession();
    return () => { active = false; };
  }, []);

  function searchJourneys(event) {
    event.preventDefault();
    const found = journeys.filter((item) => item.from === from && (!to || item.to === to));
    setMatches(found);
    setShowResults(true);
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // Neon is the only source of codes; requests and verification use the same client/email.
  async function requestVerificationCode(email) {
    setOtp('');
    setOtpSentAt(null);
    const result = await authClient.emailOtp.sendVerificationOtp({
      email,
      type: 'email-verification'
    });
    if (result?.error) throw new Error(result.error.message || 'The verification email could not be sent.');
    setOtpSentAt(Date.now());
    setMessage('Verification code requested. Open your newest verification email from Neon Auth and enter its six-digit code. If your email is already verified, sign in instead.');
  }

  async function accountSubmit(event) {
    event.preventDefault();
    if (accountRequest.current) return;
    accountRequest.current = true;
    setMessage('');
    setBusy(true);
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email') || '').trim().toLowerCase();
    const password = String(values.get('password') || '');

    try {
      if (tab === 'register') {
        const name = String(values.get('name') || '').trim();
        const result = await authClient.signUp.email({ name, email, password });
        if (result?.error) {
          const reason = `${result.error.code || ''} ${result.error.message || ''}`;
          if (/user.already.exists|email.already.exists|already.registered/i.test(reason)) {
            setAccountEmail(email);
            setTab('login');
            setMessage('Try signing in with your existing account. If verification is still required, you can request a new code.');
            return;
          }
          throw new Error(result.error.message || 'Registration could not be completed.');
        }
        setAccountEmail(email);
        setOtp('');
        setOtpSentAt(null);
        if (result?.data?.user?.emailVerified === true) {
          setPendingEmail('');
          setTab('login');
          setMessage('This email is already verified. Sign in with your password.');
        } else {
          setPendingEmail(email);
          setTab('verify');
          // Automatic sign-up email is disabled on the development Auth branch.
          // Request one fresh email explicitly; a failed request can be retried here.
          await requestVerificationCode(email);
        }
      } else if (tab === 'verify') {
        if (!otpSentAt) throw new Error('Request a verification code first.');
        if (!pendingEmail || !/^\d{6}$/.test(otp)) {
          throw new Error('Enter the six-digit code sent to your email.');
        }
        const result = await authClient.emailOtp.verifyEmail({ email: pendingEmail, otp });
        if (result?.error) {
          const reason = `${result.error.code || ''} ${result.error.message || ''}`;
          if (/invalid.?otp|otp.?expired|expired|too.many.attempts/i.test(reason)) {
            setOtp('');
            if (/expired|too.many.attempts/i.test(reason)) setOtpSentAt(null);
            throw new Error('This code is invalid, expired or already used. Request a new code and use the newest email. If you already verified your email, sign in instead.');
          }
          throw new Error(result.error.message || 'That verification code could not be accepted.');
        }
        // A successful OTP is single-use. Leave verification even if session/bootstrap fails.
        setOtp('');
        setOtpSentAt(null);
        setAccountEmail(pendingEmail);
        setPendingEmail('');
        setTab('login');
        const sessionResult = await authClient.getSession();
        const user = getSessionUser(sessionResult);
        if (user) {
          await connectPassengerProfile(user);
          setMessage('Your email is verified and your passenger account is ready.');
        } else {
          setTab('login');
          setMessage('Your email is verified. Sign in to continue.');
        }
      } else {
        const result = await authClient.signIn.email({ email, password });
        if (result?.error) {
          const reason = `${result.error.code || ''} ${result.error.message || ''}`;
          if (/email.not.verified|email.*not.*verified/i.test(reason)) {
            setPendingEmail(email);
            setAccountEmail(email);
            setTab('verify');
            await requestVerificationCode(email);
            return;
          }
          throw new Error(result.error.message || 'Email or password is incorrect.');
        }
        const sessionResult = await authClient.getSession();
        const user = getSessionUser(sessionResult) || result?.data?.user;
        if (!user) throw new Error('Sign-in succeeded, but the account session could not be loaded.');
        await connectPassengerProfile(user);
        setMessage('Welcome back. Your passenger account is connected.');
      }
    } catch (error) {
      setMessage(error.message || 'The account service could not complete that request.');
    } finally {
      accountRequest.current = false;
      setBusy(false);
    }
  }

  async function resendVerification() {
    if (!pendingEmail || accountRequest.current) return;
    accountRequest.current = true;
    setBusy(true);
    setMessage('');
    try {
      await requestVerificationCode(pendingEmail);
    } catch (error) {
      setMessage(error.message || 'Could not resend the verification code.');
    } finally {
      accountRequest.current = false;
      setBusy(false);
    }
  }

  function selectAccountTab(nextTab) {
    if (accountRequest.current) return;
    setTab(nextTab);
    setMessage('');
    setOtp('');
    setOtpSentAt(null);
    setPendingEmail('');
  }

  async function signOut() {
    setBusy(true);
    try {
      const result = await authClient.signOut();
      if (result?.error) throw new Error(result.error.message || 'Sign-out failed.');
      setCurrentUser(null);
      setChosen(null);
      setTab('login');
      setMessage('You have signed out safely.');
    } catch (error) {
      setMessage(error.message || 'Could not sign out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSandboxPayment(event) {
    event.preventDefault();
    if (!chosen) {
      setPaymentMessage('Choose a sample route before testing checkout.');
      return;
    }

    const amountRwf = Number(sandboxAmount);
    if (!Number.isSafeInteger(amountRwf) || amountRwf < 1) {
      setPaymentMessage('Enter a valid whole-number test amount.');
      return;
    }

    setPaymentBusy(true);
    setPaymentMessage('');
    setSandboxReceipt(null);

    try {
      const token = await getPassengerToken();

      const response = await fetch('/api/payments/sandbox', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          origin: chosen.from,
          destination: chosen.to,
          amountRwf,
          method: sandboxMethod
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The sandbox payment could not be completed.');
      if (!data.booking?.ticket_code || data.payment?.status !== 'succeeded') {
        throw new Error('The sandbox was unable to return a confirmed demo ticket.');
      }

      setSandboxReceipt(data);
      setPaymentMessage(data.notice || 'Sandbox simulation completed.');
    } catch (error) {
      setPaymentMessage(error.message || 'The sandbox payment could not be completed.');
    } finally {
      setPaymentBusy(false);
    }
  }

  function selectJourney(item) {
    setChosen(item);
    setSandboxReceipt(null);
    setPaymentMessage('');
    if (!currentUser) {
      setTab('register');
      setMessage('Create a passenger account to continue to the booking preview.');
      document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const isPassenger = currentUser?.roles?.includes('passenger');

  return (
    <main className="app-shell" id="home">
      <header className="site-header">
        <a className="brand" href="#home"><BrandLogo className="brand-mark" /><span>SmartTransit <b>Rwanda</b></span></a>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu" aria-expanded={menuOpen}>☰</button>
        <nav className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label="Main navigation">
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a><a href="#journeys" onClick={() => setMenuOpen(false)}>Journeys</a><a href="#agencies" onClick={() => setMenuOpen(false)}>Agencies</a><a href="#how" onClick={() => setMenuOpen(false)}>How it works</a><a href="#ticket-check" onClick={() => setMenuOpen(false)}>Verify ticket</a>
        </nav>
        <div className="header-actions">{currentUser
          ? <><a className="button button-light" href="#account">My account</a><button className="button button-teal" onClick={signOut} disabled={busy}>Sign out</button></>
          : <><a className="button button-light" href="#account" onClick={() => selectAccountTab('login')}>Sign in</a><a className="button button-teal" href="#account" onClick={() => selectAccountTab('register')}>Create account <span>↗</span></a></>}
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><i /> A BETTER WAY TO PLAN YOUR JOURNEY</p>
          <h1>Move around Rwanda.<br /><em>With confidence.</em></h1>
          <p className="hero-intro">Discover transport options, compare journey information and prepare for a smoother trip — all in one place.</p>
          <div className="hero-actions"><a className="button button-gold" href="#journeys">Explore journeys <span>→</span></a><a className="hero-link" href="#how">See how it works ↓</a></div>
          <p className="hero-note"><span>✓</span> Designed around Rwanda's public transport journeys</p>
        </div>
        <aside className="planner">
          <div className="planner-title"><div><small>SMART JOURNEY PLANNER</small><h2>Where are you going?</h2></div><span className="planner-symbol">↗</span></div>
          <form onSubmit={searchJourneys} className="planner-form">
            <label>Leaving from<select value={from} onChange={(e) => setFrom(e.target.value)}><option>Kigali</option><option>Huye</option><option>Musanze</option><option>Rubavu</option><option>Rwamagana</option><option>Muhanga</option></select></label>
            <label>Going to<select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose destination</option>{journeys.map((item) => <option key={item.to}>{item.to}</option>)}</select></label>
            <button className="button button-teal search-button" type="submit">Search journeys <span>→</span></button>
          </form>
          <p className="disclaimer">Development preview · Live schedules and seat availability are not connected.</p>
        </aside>
        <span className="hero-caption">RWANDA, CONNECTED ONE JOURNEY AT A TIME</span>
      </section>

      <section className="highlights"><div><b>01</b><span>Clear journey information</span></div><div><b>02</b><span>Transport agency choices</span></div><div><b>03</b><span>A simpler booking experience</span></div></section>

      <section className="section" id="journeys">
        <div className="section-heading"><div><p className="eyebrow">DISCOVER RWANDA</p><h2>Find your next journey.</h2><p>Explore sample routes connecting Kigali with destinations across the country.</p></div><a className="inline-link" href="#search">Plan a journey ↗</a></div>
        <div className="journey-grid">{journeys.slice(0, 3).map((item, index) => <article className="journey-card" key={item.to}><div className={'journey-art art-' + (index + 1)}><span>{item.tag}</span><b>0{index + 1}</b><i /></div><div className="journey-info"><small>{item.area}</small><h3>{item.from} <em>→</em> {item.to}</h3><p>{item.time} <span>·</span> Sample route</p><button onClick={() => selectJourney(item)}>View journey <b>→</b></button></div></article>)}</div>
      </section>

      <section className="search-section" id="search"><div><p className="eyebrow">PLAN WITH CLARITY</p><h2>Search routes across Rwanda.</h2><p>Choose a departure point and destination to see matching sample journeys.</p></div>
        <form className="route-search" onSubmit={searchJourneys}><label>From<select value={from} onChange={(e) => setFrom(e.target.value)}><option>Kigali</option><option>Huye</option><option>Musanze</option><option>Rubavu</option><option>Rwamagana</option><option>Muhanga</option></select></label><label>To<select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Any destination</option>{journeys.map((item) => <option key={item.to}>{item.to}</option>)}</select></label><button className="button button-teal" type="submit">Find routes →</button></form>
        {showResults && <div className="results" id="results"><div className="results-title"><div><small>SEARCH RESULTS</small><h3>{matches.length} sample {matches.length === 1 ? 'route' : 'routes'} found</h3></div><button onClick={() => setShowResults(false)}>Close ×</button></div>{matches.length ? matches.map((item) => <div className="result-row" key={item.to}><div><b>{item.from} <em>→</em> {item.to}</b><small>{item.area} · {item.time}</small></div><button className="button button-light" onClick={() => selectJourney(item)}>Select route</button></div>) : <p>No sample routes match. Try Kigali as your starting point.</p>}<small className="disclaimer">Demonstration routes only; these are not live departures or confirmed operator services.</small></div>}
      </section>

      <section className="section how-section" id="how"><div className="section-heading"><div><p className="eyebrow">A SIMPLE JOURNEY</p><h2>How SmartTransit works.</h2><p>A straightforward experience designed to make planning easier.</p></div><span className="section-number">02 / THE PROCESS</span></div><div className="steps">{[['01','◎','Create your account','Set up a verified passenger profile before accessing account features.'],['02','⌕','Explore your journey','Review route information and compare transport options as verified data becomes available.'],['03','↗','Prepare to travel','Booking, passenger details and digital tickets will be connected in later development stages.']].map((step) => <article className="step" key={step[0]}><b>{step[0]}</b><span>{step[1]}</span><h3>{step[2]}</h3><p>{step[3]}</p></article>)}</div></section>

      <section className="agency-section" id="agencies"><div><p className="eyebrow">TRANSPORT CONNECTIONS</p><h2>Explore transport agencies in one place.</h2><p>SmartTransit is being prepared to make it easier to find transport providers serving routes across Rwanda.</p><small>Planned listings only; agency services and routes require confirmation.</small></div><div className="agency-grid">{providers.map((name, index) => <article key={name}><small>0{index + 1}</small><b>{name}</b><span>Transport agency</span></article>)}</div></section>

      <section className="account-section" id="account">
        <div className="account-copy"><p className="eyebrow">YOUR SMARTTRANSIT ACCOUNT</p><h2>{currentUser ? 'Your passenger account is active.' : 'Your journey starts with an account.'}</h2><p>{currentUser ? 'Your identity is managed securely by Neon Auth. Your SmartTransit profile and permissions are stored separately in the application database.' : 'Create a verified passenger account using your email address. Agency and administrator permissions are assigned separately and cannot be selected during registration.'}
        </p>{currentUser && <div className="account-active"><i /> {isPassenger ? 'Passenger access active' : 'Signed in · role permissions loading'}</div>}</div>
        <div className="account-panel">
          <BrandLogo className="account-logo" decorative={false} />
          {currentUser ? <div className="signed-in-panel">
            <div className="account-tabs"><button className="selected" type="button">Account details</button></div>
            <div className="account-details"><small>SIGNED IN AS</small><strong>{currentUser.name || currentUser.email}</strong><span>{currentUser.email}</span><small>ACCOUNT ROLE</small><strong>{currentUser.roles?.length ? currentUser.roles.join(', ').replaceAll('_', ' ') : 'Passenger role pending'}</strong></div>
            <button className="button button-teal form-submit" onClick={signOut} disabled={busy}>Sign out securely →</button>
          </div> : <>
            <div className="account-tabs">
              <button type="button" className={tab === 'register' ? 'selected' : ''} disabled={busy} onClick={() => selectAccountTab('register')}>Create account</button>
              <button type="button" className={tab === 'login' ? 'selected' : ''} disabled={busy} onClick={() => selectAccountTab('login')}>Sign in</button>
            </div>
            <form className="account-form" key={tab} onSubmit={accountSubmit}>
              {tab === 'register' && <label>Full name<input name="name" autoComplete="name" placeholder="Your full name" minLength="2" maxLength="100" required /></label>}
              {tab === 'verify' && <><p>Verifying <strong>{pendingEmail}</strong>{otpSentAt && <><br /><small>Latest code requested at {new Date(otpSentAt).toLocaleTimeString()}</small></>}</p><label>Verification code<input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter six digits" value={otp} onChange={(event) => setOtp(event.target.value.replace(/[\s-]/g, ''))} pattern="[0-9]{6}" required disabled={busy || !otpSentAt} /></label></>}
              {tab !== 'verify' && <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} required disabled={busy} /></label>}
              {tab === 'login' || tab === 'register' ? <label>Password<input name="password" type="password" autoComplete={tab === 'register' ? 'new-password' : 'current-password'} minLength="10" placeholder="At least 10 characters" required /></label> : null}
              <button className="button button-teal form-submit" type="submit" disabled={busy || (tab === 'verify' && !otpSentAt)}>{busy ? 'Please wait…' : tab === 'register' ? 'Create passenger account →' : tab === 'verify' ? 'Verify email →' : 'Sign in →'}</button>
            </form>
            {tab === 'verify' && <><button className="inline-link resend-button" type="button" onClick={resendVerification} disabled={busy}>{otpSentAt ? 'Resend verification code' : 'Send verification code'}</button><button className="inline-link resend-button" type="button" onClick={() => selectAccountTab('login')} disabled={busy}>Already verified? Sign in</button></>}
            {message && <p className="account-message" role="status">{message}</p>}
            {tab !== 'verify' && <p className="form-warning">Passwords are handled by Neon Auth. SmartTransit never stores or receives your password.</p>}
          </>}
          {currentUser && message && <p className="account-message" role="status">{message}</p>}
        </div>
      </section>

      {currentUser ? <section className="booking-section" id="booking">
        <div><p className="eyebrow">BOOKING & PAYMENT TEST</p><h2>Test the checkout experience.</h2><p>Choose a sample route above, enter a sample fare and simulate a payment. This development test does not contact a payment provider, move money or create a valid travel ticket.</p></div>
        <article className="booking-summary">
          <small>SMARTTRANSIT · SANDBOX CHECKOUT</small>
          {chosen ? <>
            <h3>{chosen.from} <em>→</em> {chosen.to}</h3>
            <p>{chosen.area} · {chosen.time} · Sample route only</p>
            <form className="sandbox-payment-form" onSubmit={handleSandboxPayment}>
              <label>Sample amount (RWF)<input type="number" min="1" max="1000000" step="1" value={sandboxAmount} onChange={(event) => setSandboxAmount(event.target.value)} required /></label>
              <label>Test payment method<select value={sandboxMethod} onChange={(event) => setSandboxMethod(event.target.value)}><option value="mtn_momo">MTN Mobile Money · test</option><option value="airtel_money">Airtel Money · test</option><option value="card">Bank card · test</option></select></label>
              <button className="button button-teal form-submit" type="submit" disabled={paymentBusy}>{paymentBusy ? 'Running test…' : 'Simulate sandbox payment →'}</button>
            </form>
          </> : <><h3>Select a sample journey.</h3><p>Choose a route above to open the sandbox checkout.</p></>}
          {paymentMessage && <p className="account-message" role="status">{paymentMessage}</p>}
          {sandboxReceipt && <article className="demo-ticket" aria-label="SmartTransit demo ticket">
            <div className="demo-ticket-head">
              <BrandLogo className="receipt-logo" decorative={false} />
              <div><strong>SmartTransit Rwanda</strong><small>Digital passenger ticket</small></div>
            </div>
            <p className="demo-ticket-warning">DEMO TICKET · NOT VALID FOR TRAVEL</p>
            <div className="demo-ticket-journey">
              <div><small>DEPARTURE</small><strong>{sandboxReceipt.booking.origin}</strong></div>
              <span aria-hidden="true">→</span>
              <div><small>DESTINATION</small><strong>{sandboxReceipt.booking.destination}</strong></div>
            </div>
            <dl className="demo-ticket-details">
              <div><dt>Passenger</dt><dd>{currentUser.profile?.display_name || currentUser.name || 'Passenger'}</dd></div>
              <div><dt>Test fare</dt><dd>RWF {Number(sandboxReceipt.payment.amount_rwf).toLocaleString()}</dd></div>
              <div><dt>Payment method</dt><dd>{({ mtn_momo: 'MTN Mobile Money', airtel_money: 'Airtel Money', card: 'Bank card' })[sandboxReceipt.payment.method] || 'Sandbox'}</dd></div>
              <div><dt>Payment status</dt><dd>Simulated success</dd></div>
              <div><dt>Issued (Rwanda time)</dt><dd>{new Date(sandboxReceipt.booking.created_at).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' })}</dd></div>
            </dl>
            <div className="demo-ticket-code"><small>DEMO TICKET CODE</small><strong>{sandboxReceipt.booking.ticket_code}</strong><small>PAYMENT REFERENCE</small><span>{sandboxReceipt.payment.provider_reference}</span></div>
            <p className="demo-ticket-footer"><strong>Gerayo Amahoro</strong> · No real money moved.</p>
            <TicketQr key={sandboxReceipt.booking.ticket_code} code={sandboxReceipt.booking.ticket_code} />
          </article>}
          <p className="disclaimer">TEST MODE ONLY. No real money was moved. This receipt cannot be used for travel.</p>
          <a href="#journeys" className="inline-link">Choose another sample route →</a>
        </article>
      </section> : <section className="booking-locked"><div><p className="eyebrow">PASSENGER ACCESS</p><h2>Booking preview is locked.</h2><p>Create and verify a passenger account first. The payment sandbox is available only to signed-in users.</p></div><a className="button button-teal" href="#account">Create account →</a></section>}

      <TicketVerification key={currentUser?.id || 'signed-out'} user={currentUser} onSignIn={() => { selectAccountTab('login'); document.getElementById('account')?.scrollIntoView({ block: 'start' }); }} />

      <section className="about-strip"><BrandLogo className="about-logo" decorative={false} /><div><p className="eyebrow">ABOUT SMARTTRANSIT RWANDA</p><p>Our goal is to make public transport journeys easier to understand and plan, with clearer information and a more convenient digital experience for passengers.</p></div></section>
      <footer className="site-footer"><a className="brand" href="#home"><BrandLogo className="brand-mark" /><span>SmartTransit <b>Rwanda</b></span></a><span>Designed for journeys across Rwanda.</span><a href="#home">Back to top ↑</a></footer>
    </main>
  );
}
