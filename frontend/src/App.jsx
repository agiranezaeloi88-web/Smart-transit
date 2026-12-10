export default function App() {
  return (
    <main className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="SmartTransit Rwanda home">
          <span className="brand-mark" aria-hidden="true">ST</span>
          <span>SmartTransit <span className="brand-country">Rwanda</span></span>
        </a>
        <span className="environment-label">Development preview</span>
      </header>

      <section className="welcome-panel" aria-labelledby="welcome-title">
        <p className="eyebrow">A better way to plan your journey</p>
        <h1 id="welcome-title">Welcome to SmartTransit Rwanda.</h1>
        <p className="intro">
          We are building a simpler way to discover transport options and
          manage journeys across Rwanda.
        </p>
        <p className="status-note">
          Project foundation is ready. The customer pages and booking features
          will be added in upcoming development chunks.
        </p>
      </section>

      <footer className="site-footer">
        <span>SmartTransit Rwanda</span>
        <span>Building the journey, one step at a time.</span>
      </footer>
    </main>
  );
}
