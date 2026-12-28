import { useEffect, useRef, useState } from 'react';
import { authClient } from './authClient.js';
import BrandLogo from './BrandLogo.jsx';
import PlaceSelect from './PlaceSelect.jsx';
import { journeys, journeyOptions, journeyKey } from './transportData.js';
import { AgencySelect, ServiceFacts, ServiceDirectory } from './ServiceDirectory.jsx';
import { getPassengerToken } from './passengerApi.js';
import { TicketVerification } from './TicketServices.jsx';
import PassengerDashboard from './PassengerDashboard.jsx';
import LiveDepartures from './LiveDepartures.jsx';
import { dashboardHash, readDashboardRoute } from './dashboardNavigation.js';

function getSessionUser(result) {
  return result?.data?.user || result?.data?.session?.user || null;
}

export default function App() {
  const [from, setFrom] = useState('Kigali');
  const [to, setTo] = useState('');
  const [agencyFilter, setAgencyFilter] = useState('');
  const [matches, setMatches] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [tab, setTab] = useState('register');
  const [currentUser, setCurrentUser] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [hash, setHash] = useState(window.location.hash);
  const route = readDashboardRoute(hash);
  const [pendingEmail, setPendingEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSentAt, setOtpSentAt] = useState(null);
  const [accountEmail, setAccountEmail] = useState('');
  const accountRequest = useRef(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(null);
  const [liveSearch, setLiveSearch] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  async function connectPassengerProfile(user, isActive = () => true) {
    const token = await getPassengerToken();

    const response = await fetch('/api/account/bootstrap', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Your account profile could not be loaded.');

    if (isActive()) {
      if (data.profile?.user_id !== user.id) throw new Error('The account profile does not match your session. Please sign in again.');
      setCurrentUser({ ...user, profile: data.profile, roles: data.roles || [] });
      const requested = readDashboardRoute(window.location.hash);
      if (requested) setHash(window.location.hash);
      if (!requested) {
        const destination = dashboardHash(chosen ? 'journeys' : 'overview');
        window.history.replaceState(null, '', destination);
        setHash(destination);
      }
    }
    return data;
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const result = await authClient.getSession();
        const user = getSessionUser(result);
        if (!active || !user) return;
        await connectPassengerProfile(user, () => active);
      } catch (error) {
        if (active) setMessage(error.message || 'Could not restore your account session.');
      } finally {
        if (active) setRestoring(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  // Opening a dashboard link without a session must never reveal passenger data.
  // Keep the requested section/QR in the URL so login can resume it.
  useEffect(() => {
    if (restoring || currentUser || !route || tab === 'verify') return;
    setTab('login');
    document.getElementById('account')?.scrollIntoView({ block: 'start' });
  }, [restoring, currentUser, hash]); // tab intentionally omitted: allow the user to choose registration

  // The initial loading screen does not contain homepage anchors. Restore an
  // old or current public link once the homepage is actually mounted.
  useEffect(() => {
    if (restoring || currentUser || route || !hash) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ block: 'start' });
      if (hash === '#main-content') target.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [restoring, currentUser, hash]);

  // The public site uses anchor navigation, not separate browser pages.
  // Observe every top-level section so both anchor navigation and scrolling
  // turn the arriving section without remounting its interactive content.
  useEffect(() => {
    if (restoring || currentUser || !('IntersectionObserver' in window)) return;
    const shell = document.getElementById('home');
    if (!shell) return;
    const pages = [...shell.querySelectorAll(':scope > section')];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('book-public-turn', entry.isIntersecting);
      }
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0 });
    pages.forEach(page => observer.observe(page));
    return () => {
      observer.disconnect();
      pages.forEach(page => page.classList.remove('book-public-turn'));
    };
  }, [restoring, currentUser]);

  // If a navigation destination is already on screen (including a legacy
  // anchor), replay its turn without changing the scroll position or form.
  useEffect(() => {
    if (restoring || currentUser || !hash) return;
    const alias = {
      '#home': 'main-content', '#top': 'main-content',
      '#routes': 'journeys', '#partners': 'agencies',
      '#how-it-works': 'how'
    };
    const target = document.getElementById(route ? 'account' : (alias[hash] || hash.slice(1)));
    if (!target?.classList.contains('book-public-turn')) return;
    target.classList.remove('book-public-turn');
    // Flush the old animation so the same keyframes can replay on this page.
    void target.offsetWidth;
    target.classList.add('book-public-turn');
  }, [restoring, currentUser, hash]);

  useEffect(() => {
    if (currentUser) {
      if (!route) {
        const destination = dashboardHash('overview');
        window.history.replaceState(null, '', destination);
        setHash(destination);
      }
      window.scrollTo(0, 0);
    }
  }, [currentUser, hash]);

  function changeDeparture(value) {
    setFrom(value);
    if (to === value) setTo('');
    setShowResults(false);
    setChosen(null);
  }

  function changeDestination(value) {
    setTo(value);
    setShowResults(false);
    setChosen(null);
  }

  function changeAgency(value) {
    setAgencyFilter(value);
    setShowResults(false);
    setChosen(null);
  }

  function compareRoute(service, filter = service.operatorId || '') {
    setFrom(service.from);
    setTo(service.to);
    setAgencyFilter(filter);
    setChosen(null);
    setMatches(journeyOptions(service.from, service.to, filter));
    setShowResults(true);
    window.requestAnimationFrame(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }

  function searchJourneys(event) {
    event.preventDefault();
    const found = journeyOptions(from, to, agencyFilter);
    setMatches(found);
    setShowResults(true);
    window.requestAnimationFrame(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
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

  function openAccount(event, nextTab) {
    if (route) {
      event.preventDefault();
      document.getElementById('account')?.scrollIntoView({ block: 'start' });
    }
    selectAccountTab(nextTab);
  }

  async function signOut() {
    setBusy(true);
    try {
      const result = await authClient.signOut();
      if (result?.error) throw new Error(result.error.message || 'Sign-out failed.');
      window.history.replaceState(null, '', '#account');
      setHash('#account');
      setCurrentUser(null);
      setChosen(null);
      setLiveSearch(null);
      requestAnimationFrame(() => document.getElementById('account')?.scrollIntoView({ block: 'start' }));
      setTab('login');
      setMessage('You have signed out safely.');
    } catch (error) {
      setMessage(error.message || 'Could not sign out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function selectJourney(item) {
    setLiveSearch(null);
    setChosen(item);
    setTab('register');
    setMessage(item.operator?.name ? 'Sign in or create a passenger account to continue with the ' + item.operator.name + ' route in test mode.' : 'Create a passenger account to continue to the booking preview.');
    document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' });
  }

  if (restoring) return <main className="session-loading" role="status">
    <BrandLogo decorative={false} className="account-logo" />
    <h1>Checking your session…</h1>
    <p>Connecting to SmartTransit Rwanda.</p>
  </main>;

  if (currentUser) return <PassengerDashboard key={currentUser.id} user={currentUser}
    route={route || { section: 'overview' }} initialJourney={chosen} initialLiveSearch={liveSearch}
    onSignOut={signOut} signingOut={busy} accountMessage={message} />;

  return (
    <main className="app-shell" id="home">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <span className="legacy-anchor" id="top" aria-hidden="true" />
      <header className="site-header">
        <a className="brand" href="#home" aria-label="SmartTransit Rwanda home"><BrandLogo className="brand-mark" /><span>SmartTransit <b>Rwanda</b></span></a>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu" aria-expanded={menuOpen} aria-controls="public-navigation">☰</button>
        <nav className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label="Main navigation" id="public-navigation">
          {[
            ['#home', 'Home', ['', '#home', '#top']],
            ['#journeys', 'Journeys', ['#journeys', '#routes', '#search']],
            ['#agencies', 'Agencies', ['#agencies', '#partners']],
            ['#how', 'How it works', ['#how', '#how-it-works']],
            ['#ticket-check', 'Verify ticket', ['#ticket-check']],
            ['#about', 'About us', ['#about']]
          ].map(([href, label, aliases]) => (
            <a key={href} href={href} aria-current={aliases.includes(hash) ? 'location' : undefined} onClick={() => setMenuOpen(false)}>{label}</a>
          ))}
        </nav>
        <div className="header-actions"><><a className="button button-light" href="#account" onClick={event => openAccount(event, 'login')}>Sign in</a><a className="button button-teal" href="#account" onClick={event => openAccount(event, 'register')}>Create account <span>↗</span></a></>
        </div>
      </header>

      <section className="hero" id="main-content" tabIndex={-1}>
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
            <label>Leaving from<PlaceSelect value={from} onChange={changeDeparture} /></label>
            <label>Going to<PlaceSelect value={to} onChange={changeDestination} excluded={from} placeholder="Choose destination" /></label>
            <label>Transport agency<AgencySelect value={agencyFilter} onChange={changeAgency} /></label>
            <button className="button button-teal search-button" type="submit">Search journeys <span>→</span></button>
          </form>
          <p className="planner-access-note">Sign in to access bookings and demo tickets.</p>
          <p className="disclaimer">Check agency-reported departures and fresh seat counts after searching.</p>
        </aside>
        <span className="hero-caption">RWANDA, CONNECTED ONE JOURNEY AT A TIME</span>
      </section>

      <section className="highlights"><div><b>01</b><span>Clear journey information</span></div><div><b>02</b><span>Transport agency choices</span></div><div><b>03</b><span>A simpler booking experience</span></div></section>

      <span className="legacy-anchor" id="routes" aria-hidden="true" />
      <section className="section" id="journeys">
        <div className="section-heading"><div><p className="eyebrow">DISCOVER RWANDA</p><h2>Find your next journey.</h2><p>Explore popular journeys and compare published agency services.</p></div><a className="inline-link" href="#search">Plan a journey ↗</a></div>
        <div className="journey-grid">{journeys.slice(0, 3).map((item, index) => <article className="journey-card" key={item.to}><div className={'journey-art art-' + (index + 1)}><span>{item.tag}</span><b>0{index + 1}</b><i aria-hidden="true"><span /></i></div><div className="journey-info"><small>{item.area}</small><h3>{item.from} <em>→</em> {item.to}</h3><p>{item.time} <span>·</span> Sample route</p><button onClick={() => compareRoute(item)}>View journey <b>→</b></button></div></article>)}</div>
      </section>

      <section className="search-section" id="search"><div><p className="eyebrow">PLAN WITH CLARITY</p><h2>Search routes across Rwanda.</h2><p>Choose a departure and destination to check live agency updates and compare published reference information.</p></div>
        <form className="route-search" onSubmit={searchJourneys}><label>From<PlaceSelect value={from} onChange={changeDeparture} /></label><label>To<PlaceSelect value={to} onChange={changeDestination} excluded={from} placeholder="Choose destination" /></label><label>Agency<AgencySelect value={agencyFilter} onChange={changeAgency} /></label><button className="button button-teal" type="submit">Find routes →</button></form>
        {showResults && <div className="results book-form-turn" id="results">
          <LiveDepartures from={from} to={to} operator={agencyFilter} onSignIn={date => {
            setChosen(null);
            setLiveSearch({from,to,operatorId:agencyFilter,date});
            setTab('login');
            window.location.hash=dashboardHash('journeys');
          }}/>
          <div className="results-title"><div><small>PUBLISHED REFERENCES</small><h3>{matches.some(item => item.published) ? matches.length + ' agency services listed' : matches.some(item => item.tariffOnly) ? 'RURA fare reference' : 'Journey planning preview'}</h3></div><button onClick={() => setShowResults(false)}>Close ×</button></div>
          {matches.length ? matches.map(item => <div className="result-row" key={journeyKey(item)}><div><b>{item.from} <em>→</em> {item.to}</b><ServiceFacts service={item}/></div><button className="button button-light" onClick={() => selectJourney(item)}>Select for demo</button></div>) : <p>{agencyFilter ? 'No published routes match this agency and location. Try all agencies.' : 'Choose a destination to preview your journey.'}</p>}
          <small className="disclaimer">Published information is a snapshot. Confirm current schedules and fares with the linked source. Demo checkout is not a real reservation.</small>
        </div>}
      </section>

      <span className="legacy-anchor" id="how-it-works" aria-hidden="true" />
      <section className="section how-section" id="how"><div className="section-heading"><div><p className="eyebrow">A SIMPLE JOURNEY</p><h2>How SmartTransit works.</h2><p>A straightforward experience designed to make planning easier.</p></div><span className="section-number">02 / THE PROCESS</span></div><div className="steps">{[['01','◎','Create your account','Set up a verified passenger profile before accessing account features.'],['02','⌕','Explore your journey','Review route information and compare transport options as verified data becomes available.'],['03','↗','Prepare to travel','Booking, passenger details and digital tickets will be connected in later development stages.']].map((step) => <article className="step" key={step[0]}><b>{step[0]}</b><span>{step[1]}</span><h3>{step[2]}</h3><p>{step[3]}</p></article>)}</div></section>

      <span className="legacy-anchor" id="partners" aria-hidden="true" />
      <section className="agency-section" id="agencies"><div><p className="eyebrow">TRANSPORT CONNECTIONS</p><h2>Explore transport agencies in one place.</h2><p>Browse listed operators, compare their routes and fares, and check published schedule information.</p></div><ServiceDirectory onPlan={service => compareRoute(service, service.operatorId)} /></section>

      <section className="account-section" id="account">
        <div className="account-copy"><p className="eyebrow">YOUR SMARTTRANSIT ACCOUNT</p><h2>Your journey starts with an account.</h2><p>Create a verified passenger account using your email address. Agency and administrator permissions are assigned separately and cannot be selected during registration.</p></div>
        <div className="account-panel">
          <BrandLogo className="account-logo" decorative={false} />
            <div className="account-tabs">
              <button type="button" className={tab === 'register' ? 'selected' : ''} disabled={busy} onClick={() => selectAccountTab('register')}>Create account</button>
              <button type="button" className={tab === 'login' ? 'selected' : ''} disabled={busy} onClick={() => selectAccountTab('login')}>Sign in</button>
            </div>
            <form className="account-form book-form-turn" key={tab} onSubmit={accountSubmit}>
              {tab === 'register' && <label>Full name<input name="name" autoComplete="name" placeholder="Your full name" minLength="2" maxLength="100" required /></label>}
              {tab === 'verify' && <><p>Verifying <strong>{pendingEmail}</strong>{otpSentAt && <><br /><small>Latest code requested at {new Date(otpSentAt).toLocaleTimeString()}</small></>}</p><label>Verification code<input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter six digits" value={otp} onChange={(event) => setOtp(event.target.value.replace(/[\s-]/g, ''))} pattern="[0-9]{6}" required disabled={busy || !otpSentAt} /></label></>}
              {tab !== 'verify' && <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} required disabled={busy} /></label>}
              {tab === 'login' || tab === 'register' ? <label>Password<input name="password" type="password" autoComplete={tab === 'register' ? 'new-password' : 'current-password'} minLength="10" placeholder="At least 10 characters" required /></label> : null}
              <button className="button button-teal form-submit" type="submit" disabled={busy || (tab === 'verify' && !otpSentAt)}>{busy ? 'Please wait…' : tab === 'register' ? 'Create passenger account →' : tab === 'verify' ? 'Verify email →' : 'Sign in →'}</button>
            </form>
            {tab === 'verify' && <><button className="inline-link resend-button" type="button" onClick={resendVerification} disabled={busy}>{otpSentAt ? 'Resend verification code' : 'Send verification code'}</button><button className="inline-link resend-button" type="button" onClick={() => selectAccountTab('login')} disabled={busy}>Already verified? Sign in</button></>}
            {message && <p className="account-message" role="status">{message}</p>}
            {tab !== 'verify' && <p className="form-warning">Passwords are handled by Neon Auth. SmartTransit never stores or receives your password.</p>}
        </div>
      </section>

      <section className="booking-locked"><div><p className="eyebrow">PASSENGER ACCESS</p><h2>Booking preview is locked.</h2><p>Create and verify a passenger account first. The payment sandbox is available only to signed-in users.</p></div><a className="button button-teal" href="#account">Create account →</a></section>

      <TicketVerification user={null} onSignIn={() => { selectAccountTab('login'); document.getElementById('account')?.scrollIntoView({ block: 'start' }); }} />

      <section className="about-strip" id="about"><BrandLogo className="about-logo" decorative={false} /><div><p className="eyebrow">ABOUT SMARTTRANSIT RWANDA</p><p>Our goal is to make public transport journeys easier to understand and plan, with clearer information and a more convenient digital experience for passengers.</p></div></section>
      <footer className="site-footer"><a className="brand" href="#home"><BrandLogo className="brand-mark" /><span>SmartTransit <b>Rwanda</b></span></a><span>Designed for journeys across Rwanda.</span><a href="#home">Back to top ↑</a></footer>
    </main>
  );
}
