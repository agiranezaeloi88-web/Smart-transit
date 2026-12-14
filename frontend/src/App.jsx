import { useEffect, useState } from 'react';

const journeys = [
  { from: 'Kigali', to: 'Huye', area: 'Southern Province', time: 'About 3 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Musanze', area: 'Northern Province', time: 'About 2.5 hours', tag: 'Explore Rwanda' },
  { from: 'Kigali', to: 'Rubavu', area: 'Western Province', time: 'About 4 hours', tag: 'Scenic journey' },
  { from: 'Kigali', to: 'Rwamagana', area: 'Eastern Province', time: 'About 1.5 hours', tag: 'Quick trip' },
  { from: 'Kigali', to: 'Muhanga', area: 'Southern Province', time: 'About 1.5 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Nyagatare', area: 'Eastern Province', time: 'About 3.5 hours', tag: 'Discover' }
];
const providers = ['Stella', 'Virunga', 'RTCF', 'Horizon'];

export default function App() {
  const [from, setFrom] = useState('Kigali');
  const [to, setTo] = useState('');
  const [matches, setMatches] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [tab, setTab] = useState('register');
  const [currentUser, setCurrentUser] = useState(null);
  const previewAccount = Boolean(currentUser);
  const [message, setMessage] = useState('');
  const [chosen, setChosen] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  function searchJourneys(event) {
    event.preventDefault();
    const found = journeys.filter((item) => item.from === from && (!to || item.to === to));
    setMatches(found);
    setShowResults(true);
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (data?.user) setCurrentUser(data.user); })
      .catch(() => {});
  }, []);

  async function accountSubmit(event) {
    event.preventDefault();
    setMessage('');
    const form = event.currentTarget;
    const values = new FormData(form);
    const payload = tab === 'register'
      ? {
          fullName: values.get('name'),
          email: values.get('email'),
          password: values.get('password'),
          gender: values.get('gender') || null,
          nationality: values.get('nationality')
        }
      : { email: values.get('email'), password: values.get('password') };

    try {
      const response = await fetch(tab === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to access your account.');
      setCurrentUser(data.user);
      setMessage('Welcome, ' + data.user.fullName + '. Your account is connected.');
      form.reset();
      if (tab === 'register') setTab('login');
    } catch (error) {
      setMessage(error.message || 'Unable to connect to the account service.');
    }
  }

  async function signOut() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      setCurrentUser(null);
      setChosen(null);
      setMessage('You have signed out.');
      setTab('login');
    }
  }

  function selectJourney(item) {
    setChosen(item);
    if (!previewAccount) {
      setTab('register');
      setMessage('Create a preview account first to view this booking summary. Real registration is not connected yet.');
      document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('booking')?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  return (
    <main className="app-shell" id="home">
      <header className="site-header">
        <a className="brand" href="#home"><span className="brand-mark">ST</span><span>SmartTransit <b>Rwanda</b></span></a>
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu" aria-expanded={menuOpen}>☰</button>
        <nav className={menuOpen ? 'main-nav open' : 'main-nav'} aria-label="Main navigation">
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a><a href="#journeys" onClick={() => setMenuOpen(false)}>Journeys</a><a href="#agencies" onClick={() => setMenuOpen(false)}>Agencies</a><a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
        </nav>
        <div className="header-actions">{previewAccount ? <><a className="button button-light" href="#account">My account</a><button className="button button-teal" onClick={signOut}>Sign out</button></> : <><a className="button button-light" href="#account" onClick={() => setTab('login')}>Sign in</a><a className="button button-teal" href="#account" onClick={() => setTab('register')}>Create account <span>↗</span></a></>}</div>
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

      <section className="section how-section" id="how"><div className="section-heading"><div><p className="eyebrow">A SIMPLE JOURNEY</p><h2>How SmartTransit works.</h2><p>A straightforward experience designed to make planning easier.</p></div><span className="section-number">02 / THE PROCESS</span></div><div className="steps">{[['01','◎','Create your account','Set up a passenger profile before accessing the booking experience.'],['02','⌕','Explore your journey','Review route information and compare transport options as verified data becomes available.'],['03','↗','Prepare to travel','Booking, passenger details and digital tickets will be connected in the next development stages.']].map((step) => <article className="step" key={step[0]}><b>{step[0]}</b><span>{step[1]}</span><h3>{step[2]}</h3><p>{step[3]}</p></article>)}</div></section>

      <section className="agency-section" id="agencies"><div><p className="eyebrow">TRANSPORT CONNECTIONS</p><h2>Explore transport agencies in one place.</h2><p>SmartTransit is being prepared to make it easier to find transport providers serving routes across Rwanda.</p><small>Planned listings only; agency services and routes require confirmation.</small></div><div className="agency-grid">{providers.map((name, index) => <article key={name}><small>0{index + 1}</small><b>{name}</b><span>Transport agency</span></article>)}</div></section>

      <section className="account-section" id="account"><div className="account-copy"><p className="eyebrow">YOUR SMARTTRANSIT ACCOUNT</p><h2>{previewAccount ? 'Your preview account is ready.' : 'Your journey starts with an account.'}</h2><p>Create a passenger profile to unlock the booking preview. Secure server registration will be connected before real accounts are enabled.</p>{previewAccount && <div className="account-active"><i /> Preview session active in this browser</div>}</div>
        <div className="account-panel"><div className="account-tabs"><button className={tab === 'register' ? 'selected' : ''} onClick={() => {setTab('register');setMessage('');}}>Create account</button><button className={tab === 'login' ? 'selected' : ''} onClick={() => {setTab('login');setMessage('');}}>Sign in</button></div>
          <form className="account-form" onSubmit={accountSubmit}>{tab === 'register' && <label>Full name<input name="name" placeholder="Your full name" required /></label>}<label>Email address<input name="email" type="email" placeholder="you@example.com" required /></label>{tab === 'register' && <div className="form-pair"><label>Gender<select name="gender" defaultValue=""><option value="" disabled>Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label><label>Nationality<select name="nationality"><option>Rwanda</option><option>Other</option></select></label></div>}<label>Password<input name="password" type="password" minLength="10" placeholder="At least 10 characters" required /></label><button className="button button-teal form-submit" type="submit">{tab === 'register' ? 'Create preview account' : 'Open preview session'} →</button></form>
          {message && <p className="account-message" role="status">{message}</p>}<p className="form-warning">Your password is sent securely to the account API and stored as a one-way hash. Use a unique password.</p>
        </div>
      </section>

      {previewAccount ? <section className="booking-section" id="booking"><div><p className="eyebrow">BOOKING PREVIEW</p><h2>Your journey details, in one place.</h2><p>Choose a route above to see its summary here. Real bookings will be enabled after secure accounts, operator schedules and payment services are integrated.</p></div><article className="booking-summary"><small>SMARTTRANSIT · JOURNEY SUMMARY</small>{chosen ? <><h3>{chosen.from} <em>→</em> {chosen.to}</h3><p>{chosen.area} · {chosen.time}</p></> : <><h3>Select a journey to begin.</h3><p>Your selected route will appear here.</p></>}<hr /><p className="booking-status"><i /> No seats or tickets are being reserved in this preview.</p><a href="#journeys" className="inline-link">Explore routes →</a></article></section> : <section className="booking-locked"><div><p className="eyebrow">PASSENGER ACCESS</p><h2>Booking preview is locked.</h2><p>Create a preview account first. Real booking access will be enabled after secure registration and operator connections are complete.</p></div><a className="button button-teal" href="#account">Create account →</a></section>}

      <section className="about-strip"><div className="about-logo">ST<span>.</span></div><div><p className="eyebrow">ABOUT SMARTTRANSIT RWANDA</p><p>Our goal is to make public transport journeys easier to understand and plan, with clearer information and a more convenient digital experience for passengers.</p></div></section>
      <footer className="site-footer"><a className="brand" href="#home"><span className="brand-mark">ST</span><span>SmartTransit <b>Rwanda</b></span></a><span>Designed for journeys across Rwanda.</span><a href="#home">Back to top ↑</a></footer>
    </main>
  );
}
