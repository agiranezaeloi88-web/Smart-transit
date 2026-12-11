const routes = [
  { from: 'Kigali', to: 'Huye', detail: 'Southern Province', tag: 'Popular journey' },
  { from: 'Kigali', to: 'Musanze', detail: 'Northern Province', tag: 'Explore Rwanda' },
  { from: 'Kigali', to: 'Rubavu', detail: 'Western Province', tag: 'City connection' }
];

const partners = ['Stella', 'Virunga', 'RTCF', 'Horizon'];

export default function App() {
  return (
    <a className="skip-link" href="#main-content">Skip to content</a>
    <main className="site-shell" id="top">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="SmartTransit Rwanda home">
          <span className="brand-symbol" aria-hidden="true">ST</span>
          <span className="brand-name">SmartTransit<span>Rwanda</span></span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <a className="active" href="#top">Home</a>
          <a href="#routes">Popular routes</a>
          <a href="#how-it-works">How it works</a>
          <a href="#partners">Transport agencies</a>
          <a href="#about">About us</a>
        </nav>

        <a className="header-action" href="#account">Get started <span aria-hidden="true">↗</span></a>
      </header>

      <section className="hero-section" id="main-content">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR JOURNEY, MADE SIMPLER</div>
          <h1>Move around Rwanda.<br /><span>With confidence.</span></h1>
          <p className="hero-description">
            Discover transport options, compare journey information and get ready
            for a smoother trip — all in one place.
          </p>
          <div className="hero-actions">
            <a className="primary-button" href="#account">Create your account <span aria-hidden="true">→</span></a>
            <a className="text-button" href="#routes">Explore popular routes <span aria-hidden="true">↓</span></a>
          </div>
          <div className="hero-trust">
            <span className="trust-icon" aria-hidden="true">✓</span>
            <span>Built around Rwanda's public transport journeys</span>
          </div>
        </div>

        <aside className="journey-card" aria-label="Journey planning preview">
          <div className="journey-card-top">
            <div>
              <span className="card-kicker">SMART JOURNEY PLANNER</span>
              <h2>Your next trip starts here.</h2>
            </div>
            <span className="route-icon" aria-hidden="true">↗</span>
          </div>
          <div className="journey-stops">
            <div className="stop-row">
              <span className="stop-dot origin" />
              <div><small>STARTING FROM</small><strong>Kigali</strong></div>
              <span className="stop-code">KGL</span>
            </div>
            <div className="stop-connector" />
            <div className="stop-row">
              <span className="stop-dot destination" />
              <div><small>TRAVEL TO</small><strong>Choose your destination</strong></div>
              <span className="stop-code">RW</span>
            </div>
          </div>
          <div className="planner-note">
            <span className="lock-icon" aria-hidden="true">⌑</span>
            <p><strong>Booking access starts with an account.</strong><br />Create an account to unlock journey booking when it becomes available.</p>
          </div>
          <a className="card-link" href="#account">Get account access <span aria-hidden="true">→</span></a>
        </aside>

        <div className="hero-bottom-label"><span /> CONNECTING RWANDA, ONE JOURNEY AT A TIME</div>
      </section>

      <section className="stats-strip" aria-label="Platform priorities">
        <div><strong>01</strong><span>Clear journey information</span></div>
        <div><strong>02</strong><span>Transport agency choices</span></div>
        <div><strong>03</strong><span>A simpler booking experience</span></div>
      </section>

      <section className="content-section routes-section" id="routes">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DISCOVER RWANDA</p>
            <h2>Where would you like to go?</h2>
            <p className="section-description">Start exploring some of the journeys the platform is being designed to support.</p>
          </div>
          <span className="section-index">01 / ROUTES</span>
        </div>
        <div className="route-grid">
          {routes.map((route, index) => (
            <article className="route-card" key={route.to}>
              <div className={`route-art route-art-${index + 1}`}>
                <span className="route-art-label">{route.tag}</span>
                <span className="route-art-number">0{index + 1}</span>
                <div className="route-art-path"><i /><i /><i /></div>
              </div>
              <div className="route-card-body">
                <span className="route-region">{route.detail}</span>
                <h3>{route.from} <span aria-hidden="true">→</span> {route.to}</h3>
                <p>Journey information and booking options will be added as the platform develops.</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A SIMPLE JOURNEY</p>
            <h2>How SmartTransit will work.</h2>
            <p className="section-description">A straightforward process designed to help passengers plan with more clarity.</p>
          </div>
          <span className="section-index">02 / THE PROCESS</span>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-number">01</span>
            <div className="step-icon" aria-hidden="true">◎</div>
            <h3>Create your account</h3>
            <p>Register with your name and a phone number or email address. Account verification will help protect access.</p>
          </article>
          <article className="step-card">
            <span className="step-number">02</span>
            <div className="step-icon" aria-hidden="true">⌕</div>
            <h3>Explore your journey</h3>
            <p>Review available routes, transport agencies and journey details as verified information is added.</p>
          </article>
          <article className="step-card">
            <span className="step-number">03</span>
            <div className="step-icon" aria-hidden="true">↗</div>
            <h3>Get ready to travel</h3>
            <p>Booking and digital tickets will be introduced after the account and journey features are ready.</p>
          </article>
        </div>
      </section>

      <section className="partners-section" id="partners">
        <div className="partners-copy">
          <p className="eyebrow">TRANSPORT CONNECTIONS</p>
          <h2>One place to explore your options.</h2>
          <p>We plan to bring Rwanda's road transport agencies together so passengers can find useful journey information more easily.</p>
        </div>
        <div className="partner-list" aria-label="Planned transport agency listings">
          {partners.map((partner) => <span key={partner}>{partner}</span>)}
          <small>Planned agency listings · subject to confirmation</small>
        </div>
      </section>

      <section className="account-section" id="account">
        <div>
          <p className="eyebrow">YOUR SMARTTRANSIT ACCOUNT</p>
          <h2>Be ready for a better way to travel.</h2>
          <p>Account registration and secure verification will be introduced before booking is enabled.</p>
        </div>
        <div className="account-callout">
          <span className="account-lock" aria-hidden="true">✦</span>
          <strong>Booking is not open yet</strong>
          <span>We're building the account and booking experience in stages.</span>
        </div>
      </section>

      <section className="about-section" id="about">
        <div className="about-mark">ST<span>.</span></div>
        <div>
          <p className="eyebrow">ABOUT SMARTTRANSIT RWANDA</p>
          <p>Our goal is to make public transport journeys easier to understand and plan, with clearer information and a more convenient digital experience.</p>
        </div>
      </section>

      <footer className="site-footer">
        <a className="footer-brand" href="#top">SmartTransit <span>Rwanda</span></a>
        <span>Designed for journeys across Rwanda.</span>
        <a href="#top">Back to top ↑</a>
      </footer>
    </main>
  );
}
