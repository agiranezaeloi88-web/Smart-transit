import { findLocation } from './rwandaLocations.js';

// A sourced, read-only snapshot; not a ticketing API or a live timetable.
// See docs/TRANSPORT-SERVICES.md for provenance and updating instructions.
export const catalogueCheckedOn = '2026-12-28';
const horizonRoutes = 'https://www.horizonexpress.rw/destinations.php';
const horizonFares = 'https://www.horizonexpress.rw/prices.php';
const horizonHours = 'https://www.horizonexpress.rw/contact.php';
const ritcoRoutes = 'https://www.ritco.rw/routes';
const stellaRoute = 'https://www.kayonza.gov.rw/en/ibigezweho/inkuru-irambuye?cHash=80c14bf6d5b0cb6176cd4bf8bb54a4f6&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=46801';
const jaliSchedules = 'https://www.jalitransport.rw/';
const kjRates = 'https://kjxpresscompany.com/routes-and-prices/';
const tega = destination => 'https://tegabus.com/?from=Nyabugogo&lang=en&to=' + encodeURIComponent(destination);
const tegaBooking = id => 'https://tegabus.com/book/' + id + '?lang=en';
const nyabugogo = 'Nyabugogo Bus Park (Nyarugenge)';

export const operators = [
  { id: 'stella', name: 'Stella Express', aliases: ['Stella', 'Stella Express Ltd'], website: stellaRoute },
  { id: 'virunga', name: 'Virunga Express', aliases: ['Virunga', 'Virunga Express Ltd'], website: tega('Musanze') },
  { id: 'rtcf', name: 'RTCF', aliases: [], note: 'Passenger operator identity and services not confirmed.' },
  { id: 'horizon', name: 'Horizon Express', aliases: ['Horizon', 'Horizon Express Ltd'], website: horizonRoutes },
  { id: 'ritco', name: 'RITCO', aliases: ['RITCO Ltd', 'Rwanda Interlink Transport Company'], website: ritcoRoutes },
  { id: 'volcano', name: 'Volcano Express', aliases: ['Volcano', 'Volcano Express Ltd'], website: tega('Huye') },
  { id: 'jali', name: 'Jali Transport', aliases: ['Jali Transport Ltd', 'Jali Transport Limited'], website: jaliSchedules, note: 'RFTC-affiliated company; not the unconfirmed RTCF listing.' },
  { id: 'kj', name: 'KJ Xpress', aliases: ['KJXpress', 'K.JXpress'], website: kjRates },
  { id: 'estar', name: 'E-Star Express', aliases: [], website: tega('Musanze') },
  { id: 'kctt', name: 'KCTT', aliases: [], website: tega('Rubavu') },
  { id: 'fidelity', name: 'Fidelity Express', aliases: [], website: tega('Musanze') },
  { id: 'different', name: 'Different Express', aliases: [], website: tega('Musanze') },
  { id: 'kivubelt', name: 'Kivu Belt Express', aliases: [], website: tega('Muhanga') },
  { id: 'ruhire', name: 'Ruhire Express', aliases: [], website: tega('Kayonza') },
  { id: 'select', name: 'Select Express', aliases: [], website: tega('Kayonza') },
  { id: 'yahoo', name: 'Yahoo Express', aliases: [], website: tega('Nyagatare') },
  { id: 'excel', name: 'Excel Tours Express', aliases: [], website: tega('Nyagatare') },
  { id: 'capital', name: 'Capital Express', aliases: [], website: tega('Rusizi') },
  { id: 'omega', name: 'Omega Car Express', aliases: [], website: tega('Rusizi') }
];

const operatorsById = new Map(operators.map(o => [o.id, o]));
const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function findOperator(id) { return operatorsById.get(id); }
export function matchOperator(agency) {
  const names = [agency.display_name, agency.legal_name].map(normalize).filter(Boolean);
  const matches = operators.filter(operator => [operator.name, ...operator.aliases].map(normalize).some(name => names.includes(name)));
  return matches.length === 1 ? matches[0] : undefined;
}

const services = [];
function add(operatorId, from, to, { routeSource, fareRwf = null, fareSource = null, schedule = null, via = '', note = '' }) {
  // Stable identity does not depend on the fare or time, and directions are distinct.
  const id = [operatorId, from, to, via].map(s => normalize(s)).join(':');
  services.push({ id, operatorId, from, to, via, routeSource, fareRwf, fareSource, schedule, note });
}
const windowHours = (start, end) => ({ kind: 'hours', start, end, source: horizonHours });
const slots = (source) => ({ kind: 'slots', start: '05:00', end: '21:00', interval: 30, source, serviceFeeRwf: 500 });

// Horizon explicitly lists these Nyabugogo departure routes and direction-specific fares.
// Its contact page calls the time ranges work hours, NOT a list of departures.
for (const [to, fareRwf, schedule] of [
  ['Huye', 5068, windowHours('04:30','22:20')],
  ['Muhanga', 2040, windowHours('04:30','22:20')],
  ['Ruhango', 2950, null],
  ['Nyanza', 3664, null],
  ['Nyamagabe', 4912, windowHours('04:30','17:00')],
  ['Nyaruguru', null, windowHours('04:30','17:00')],
  ['Gisagara', null, windowHours('04:30','16:30')]
]) add('horizon', nyabugogo, to, { routeSource: horizonRoutes, fareRwf, fareSource: fareRwf === null ? null : horizonFares, schedule,
  ...(to === 'Gisagara' ? { routeSource: horizonHours } : {}) });
for (const [from, to, fareRwf] of [
  ['Muhanga','Ruhango',1089], ['Muhanga','Nyanza',1624], ['Muhanga','Huye',3089],
  ['Nyanza','Huye',1465], ['Huye','Muhanga',2236], ['Huye','Ruhango',1564],
  ['Huye','Nyamagabe',1109], ['Nyamagabe','Kigali',4912], ['Nyamagabe','Huye',1170],
  ['Nyaruguru','Kigali',5500], ['Nyaruguru','Huye',1800],
  ['Gisagara','Kigali',4100], ['Gisagara','Huye',900],
  ['Ruhango','Kigali',2178], ['Ruhango','Huye',2118], ['Ruhango','Nyanza',752]
]) add('horizon', from, to, { routeSource: horizonFares, fareRwf, fareSource: horizonFares });
// The publication names Kibeho; its exact taxi park is not specified.
add('horizon', nyabugogo, 'Kibeho Taxi Park (Nyaruguru)', { routeSource: horizonRoutes, note: 'Kibeho is listed as a destination; confirm the exact park.' });
add('horizon', 'Huye', 'Kibeho Taxi Park (Nyaruguru)', { routeSource: horizonFares, fareRwf:1247, fareSource:horizonFares, note:'Kibeho fare is published; confirm the exact park.' });

// A government announcement confirms the Stella route, not a fare or timetable.
add('stella', 'Kigali', 'Kayonza', { routeSource: stellaRoute, note: 'Route documented at the June 2025 electric bus launch; confirm current service.' });

// Date-independent listing of the published booking platform search results.
// Route-specific booking pages below show time selectors; not confirmed seats.
const bookingPages = {
  'virunga:Musanze':'83736cb0-da42-4cc9-9e2d-1d32e6eabcc0',
  'virunga:Muhanga':'4f5caf77-46f2-47e9-9c88-0bd79cde398c',
  'ritco:Musanze':'ceadb4fc-aa0f-4068-be1f-09ca3ece3815',
  'volcano:Huye':'28be9179-e0d6-4218-9eaa-16dd9ee6a04c',
  'volcano:Muhanga':'d2ca9349-a540-424c-9c10-0f81d101bf4c',
  'estar:Musanze':'db833b9f-aa45-4f5d-8f06-1e607ea64848',
  'ruhire:Kayonza':'867df1c8-a263-4db2-9d58-f8f7f7f3e19c'
};
for (const [to, fareRwf, ids, url] of [
  ['Musanze',3821,['virunga','ritco','kctt','fidelity','different','estar'],tega('Musanze')],
  ['Rubavu',6554,['virunga','ritco','kctt','estar'],tega('Rubavu')],
  ['Muhanga',2040,['virunga','volcano','kivubelt','ritco'],tega('Muhanga')],
  ['Huye',5068,['volcano','ritco'],'https://tegabus.com/routes/Nyabugogo/Huye?lang=rw'],
  ['Ruhango',2950,['volcano','ritco'],tega('Ruhango')],
  ['Nyamagabe',6653,['volcano','estar','ritco'],tega('Nyamagabe')],
  ['Kayonza',3129,['ruhire','select','ritco'],tega('Kayonza')],
  ['Gicumbi',2297,['virunga','different','ritco'],'https://tegabus.com/?from=Nyabugogo&lang=rw&to=Gicumbi'],
  ['Nyagatare',6712,['ritco'],'https://tegabus.com/?agency=&from=Nyabugogo&lang=en&to=Nyagatare'],
  ['Rusizi',10296,['capital','ritco'],tega('Rusizi')]
]) for (const operatorId of ids) {
  const page = bookingPages[operatorId + ':' + to];
  const source = page ? tegaBooking(page) : url;
  add(operatorId,nyabugogo,to,{ routeSource:source,fareRwf,fareSource:source,schedule:page ? slots(source):null });
}
// The same destination via different corridors must remain distinguishable.
for (const [operatorId,to,via,fareRwf,query] of [
  ['different','Nyagatare','Gicumbi',5346,'Nyagatare'],
  ['yahoo','Nyagatare','Gicumbi',5346,'Nyagatare'],
  ['excel','Nyagatare','Kayonza',6712,'Nyagatare'],
  ['ritco','Nyagatare','Kayonza',6712,'Nyagatare'],
  ['omega','Rusizi','Karongi',10296,'Rusizi'],
  ['omega','Rusizi','Huye',11445,'Rusizi']
]) {
  const source = query === 'Nyagatare' ? 'https://tegabus.com/?agency=&from=Nyabugogo&lang=en&to=Nyagatare' : tega(query);
  add(operatorId,nyabugogo,to,{ via,routeSource:source,fareRwf,fareSource:source });
}
// Additional named endpoints from RITCO's own route directory; prices/times not posted there.
for (const to of ['Nyanza','Ngoma','Ngororero','Nyamasheke','Mukamira Bus Station (Nyabihu)','Tyazo Bus Station (Nyamasheke)']) {
  add('ritco',nyabugogo,to,{routeSource:ritcoRoutes,note:to.includes('Station')?'Town is listed; confirm the exact station.':''});
}

// KJ Xpress publishes rates; do not use the conflicting historical example prices.
for (const [from,to,fareRwf] of [
  ['Kigali','Musanze',3821],['Musanze','Rubavu',2573],['Kigali','Huye',5068]
]) add('kj',from,to,{routeSource:kjRates,fareRwf,fareSource:kjRates});

// Jali's public directory lists days of service, but does not expose precise times.
// Its page is older; this is a timetable reference to confirm, not current operation.
const jaliDays = { kind:'days', days:'Monday–Sunday (separate weekday/weekend schedules)', source:jaliSchedules };
add('jali','Kimironko Bus Park (Gasabo)',nyabugogo,{routeSource:jaliSchedules,via:'Kacyiru',schedule:jaliDays,note:'Route 305, older published timetable; confirm current stops and service.'});
add('jali','Nyamirambo Bus Terminal (Ryanyuma) (Nyarugenge)','Downtown Bus Park (Nyarugenge)',{routeSource:jaliSchedules,schedule:jaliDays,note:'Route 401, older published timetable; confirm current stops and service.'});

// RURA's published tariff is a route reference, not evidence that a
// specific operator runs that route or that seats are available.
const ruraPdf = 'https://www.rura.rw/fileadmin/user_upload/RURA/Documents/Tariffs/INTERCITY_PUBLIC_TRANSPORT_TARIFF_2026.pdf';
export const tariffEffectiveOn = '2026-04-06';
export const regulatedTariffs = [
  [nyabugogo,'Gicumbi',2297,1,15], [nyabugogo,'Gakenke',2416,1,37],
  ['Musanze','Rubavu',2573,2,40], [nyabugogo,'Musanze',3821,2,45],
  [nyabugogo,'Nyagatare',5346,2,66,'Gicumbi'],
  [nyabugogo,'Kayonza',3129,4,126], ['Kayonza','Nyagatare',3584,4,128],
  ['Rwamagana','Nyagatare',4257,4,133],
  [nyabugogo,'Nyagatare',6712,5,151,'Kayonza'],
  ['Rwamagana','Kayonza',634,5,161], ['Kayonza','Ngoma',1465,5,176],
  ['Rwamagana','Ngoma',2040,5,184], [nyabugogo,'Rwamagana',2495,5,190],
  [nyabugogo,'Ngoma',4574,6,204],
  ['Huye','Gisagara',653,7,245], ['Ruhango','Nyanza',753,7,247],
  ['Muhanga','Ruhango',1089,7,253], ['Huye','Nyamagabe',1109,7,254],
  ['Nyanza','Huye',1465,7,261], ['Muhanga','Nyanza',1624,7,264],
  [nyabugogo,'Muhanga',2040,8,275], ['Ruhango','Huye',2118,8,277],
  ['Nyanza','Nyamagabe',2474,8,282], [nyabugogo,'Ruhango',2950,8,289],
  ['Muhanga','Huye',3089,8,290], ['Ruhango','Nyamagabe',3228,8,293],
  [nyabugogo,'Nyanza',3664,8,297], ['Muhanga','Nyamagabe',4158,8,304],
  [nyabugogo,'Huye',5068,8,311], [nyabugogo,'Nyamagabe',6653,8,317],
  [nyabugogo,'Ngororero',4395,13,499], ['Ngororero','Rubavu',3604,13,495],
  [nyabugogo,'Rubavu',6554,14,532]
].map(([from,to,amountRwf,page,row,via='']) => ({
  id:'rura:'+row,from,to,amountRwf,via,source:ruraPdf+'#page='+page, row, effectiveOn:tariffEffectiveOn
}));

// Only match the same published endpoints and corridor, not reverse directions
// or different stations. A differing fare is presented side by side.
export const transportServices = services.map(service => ({
  ...service,
  tariff:regulatedTariffs.find(tariff => tariff.from === service.from && tariff.to === service.to && tariff.via === service.via) || null
}));
export function servicesForOperator(operatorId) {
  return transportServices.filter(service => service.operatorId === operatorId);
}

// City/district searches may include specific terminals. Searching a specific
// park may match a town-level route, but never a different named park.
function endpointMatch(query, endpoint) {
  if (query === endpoint) return 'exact';
  const q = findLocation(query), e = findLocation(endpoint);
  if (!q || !e) return null;
  if (q.kind === 'city' && e.region === q.region) return 'area';
  if (q.kind === 'district' && e.kind === 'park' && e.district === q.district) return 'area';
  if (q.kind === 'park' && e.kind === 'district' && q.district === e.district) return 'station-unconfirmed';
  return null;
}

export function findServices(from, to = '', operatorId = '') {
  if (!findLocation(from) || (to && (!findLocation(to) || from === to))) return [];
  return transportServices.flatMap(service => {
    if (operatorId && service.operatorId !== operatorId) return [];
    const originMatch = endpointMatch(from, service.from);
    const destinationMatch = to ? endpointMatch(to, service.to) : 'exact';
    if (!originMatch || !destinationMatch) return [];
    const stationUnconfirmed = [originMatch, destinationMatch].includes('station-unconfirmed') || /confirm the exact (park|station)/i.test(service.note);
    return [{...service, operator:findOperator(service.operatorId), area:findLocation(service.to).region,
      stationUnconfirmed, published:true }];
  }).sort((a,b) => (a.fareRwf ?? Infinity) - (b.fareRwf ?? Infinity) || a.operator.name.localeCompare(b.operator.name));
}

export function scheduleLabel(schedule) {
  if (!schedule) return 'Departure times not published';
  if (schedule.kind === 'slots') return `Booking options ${schedule.start}–${schedule.end}, every ${schedule.interval} min`;
  if (schedule.kind === 'hours') return `Published work hours ${schedule.start}–${schedule.end}`;
  return schedule.days;
}

export function findTariffs(from, to) {
  if (!findLocation(from) || !findLocation(to) || from === to) return [];
  return regulatedTariffs.flatMap(tariff => {
    const originMatch = endpointMatch(from,tariff.from);
    const destinationMatch = endpointMatch(to,tariff.to);
    if (!originMatch || !destinationMatch) return [];
    return [{id:tariff.id,from:tariff.from,to:tariff.to,area:findLocation(tariff.to).region,via:tariff.via,
      tariff,tariffOnly:true,stationUnconfirmed:[originMatch,destinationMatch].includes('station-unconfirmed')}];
  });
}
export function demoFareFor(service) {
  return service?.tariff?.amountRwf ?? service?.fareRwf ?? 1000;
}
