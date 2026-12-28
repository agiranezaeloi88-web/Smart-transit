import { useState } from 'react';
import { catalogueCheckedOn, operators, matchOperator, servicesForOperator, findOperator, scheduleLabel } from './operatorCatalog.js';

const rwf = amount => Number(amount).toLocaleString('en-RW') + ' RWF';

export function AgencySelect({ value, onChange, disabled = false }) {
  return <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
    <option value="">All agencies</option>
    {operators.map(operator => <option key={operator.id} value={operator.id}>{operator.name}{!servicesForOperator(operator.id).length ? ' (no listed routes)' : ''}</option>)}
  </select>;
}

function TariffFact({ tariff }) {
  return <div className="service-tariff"><strong>RURA reference: {rwf(tariff.amountRwf)}</strong><small>Effective {tariff.effectiveOn} · tariff row {tariff.row} · <a href={tariff.source} target="_blank" rel="noopener noreferrer">Official tariff ↗</a></small></div>;
}

export function ServiceFacts({ service, compact = false }) {
  if (service.tariffOnly) return <div className="service-facts"><TariffFact tariff={service.tariff}/>{service.via && <small>Via {service.via}</small>}<small>No agency listing or departure times confirmed for this selection.</small>{service.stationUnconfirmed && <small className="service-warning">Selected bus park is not confirmed in the tariff.</small>}</div>;
  if (!service.operatorId) return <div className="service-facts"><small>{service.area} · {service.time}</small><small>No published agency service found for this selection. Development preview only.</small></div>;
  const operator = findOperator(service.operatorId);
  const sources = new Map();
  for (const [url, label] of [[service.routeSource,'Route'],[service.fareSource,'Fare'],[service.schedule?.source,'Schedule']]) {
    if (url) sources.set(url, [...(sources.get(url) || []), label]);
  }
  return <div className="service-facts">
    <div className="service-agency"><strong>{operator.name}</strong>{service.via && <span>Via {service.via}</span>}</div>
    <div className="service-quote"><strong>{service.fareRwf === null ? 'Fare not published' : rwf(service.fareRwf)}</strong>{service.fareRwf !== null && <small>Listed fare · not a live quote</small>}</div>
    {service.tariff && <TariffFact tariff={service.tariff}/>}
    {service.tariff && service.fareRwf !== null && service.fareRwf !== service.tariff.amountRwf && <small className="service-warning">The listed fare differs from the April 2026 tariff; confirm the applicable amount before travel.</small>}
    <small className="service-schedule">{scheduleLabel(service.schedule)}{service.schedule?.kind === 'days' ? '' : service.schedule ? ' · Rwanda time' : ''}</small>
    {service.schedule?.kind === 'slots' && <small>Booking page lists these time choices, not confirmed departures. Listed platform fee: {rwf(service.schedule.serviceFeeRwf)} separately.</small>}
    {service.schedule?.kind === 'hours' && <small>Operating hours, not individual departure times.</small>}
    {service.stationUnconfirmed && <small className="service-warning">Exact selected bus park is not confirmed; this is a town/district-level match.</small>}
    {service.note && <small className="service-warning">{service.note}</small>}
    <div className="service-sources">{[...sources].map(([url, label]) => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{label.join(" / ")} source ↗</a>)}</div>
    {!compact && <small>Snapshot checked {catalogueCheckedOn}. Confirm fare, travel date and seat availability with the operator or booking platform.</small>}
  </div>;
}

export function ServiceDirectory({ verifiedAgencies = [], onPlan, disabled = false }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matched = new Map();
  const other = [];
  for (const agency of verifiedAgencies) {
    const operator = matchOperator(agency);
    if (operator && !matched.has(operator.id)) matched.set(operator.id, agency);
    else other.push(agency);
  }
  const filtered = operators.filter(operator => [operator.name, ...operator.aliases, matched.get(operator.id)?.display_name, matched.get(operator.id)?.legal_name].some(name => name?.toLowerCase().includes(q)));
  const otherFiltered = other.filter(agency => (agency.display_name + ' ' + agency.legal_name).toLowerCase().includes(q));
  return <div className="service-directory">
    <label className="service-filter">Find an agency<input type="search" placeholder="Search agency name" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="service-directory-grid">
      {filtered.map(operator => {
        const records = servicesForOperator(operator.id);
        const verified = matched.get(operator.id);
        return <article className="service-directory-card" key={operator.id}>
          <h3>{operator.name}</h3>
          <small className="service-identity">{verified ? 'Identity verified in SmartTransit' : records.length ? 'Public-source listing · not a SmartTransit partner' : 'Unconfirmed listing'}</small>
          {verified && <dl className="service-contact"><div><dt>Legal name</dt><dd>{verified.legal_name}</dd></div>{verified.contact_email && <div><dt>Email</dt><dd>{verified.contact_email}</dd></div>}{verified.contact_phone && <div><dt>Phone</dt><dd>{verified.contact_phone}</dd></div>}</dl>}
          {operator.note && <p className="service-warning">{operator.note}</p>}
          {operator.website && <a className="service-link" href={operator.website} target="_blank" rel="noopener noreferrer">Agency information ↗</a>}
          {records.length ? <details className="service-details">
            <summary>{records.length} listed {records.length === 1 ? 'service' : 'services'} · routes, fares & schedules</summary>
            <div className="service-directory-routes">
              {records.map(service => <div className="service-directory-route" key={service.id}>
                <strong>{service.from} → {service.to}</strong>
                <ServiceFacts service={service} compact />
                <button className="button button-light" type="button" disabled={disabled} onClick={() => onPlan(service)}>View in planner</button>
              </div>)}
            </div>
          </details> : <p className="service-warning">No sourced passenger routes, schedules or fares available yet.</p>}
        </article>;
      })}
      {otherFiltered.map(agency => <article className="service-directory-card" key={agency.id}>
        <h3>{agency.display_name}</h3><small className="service-identity">Identity verified in SmartTransit</small>
        <dl className="service-contact"><div><dt>Legal name</dt><dd>{agency.legal_name}</dd></div>{agency.contact_email && <div><dt>Email</dt><dd>{agency.contact_email}</dd></div>}{agency.contact_phone && <div><dt>Phone</dt><dd>{agency.contact_phone}</dd></div>}</dl>
        <p className="service-warning">No matching sourced route data yet.</p>
      </article>)}
    </div>
    {!filtered.length && !otherFiltered.length && <p className="service-warning">No agencies match your search.</p>}
    <p className="service-directory-note">Published records are informational. SmartTransit does not confirm seat inventory or sell real tickets. <a className="service-link" href="https://www.rura.rw/publications/tariffs" target="_blank" rel="noopener noreferrer">RURA tariff publications ↗</a></p>
  </div>;
}
