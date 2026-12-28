import { findServices, findTariffs } from './operatorCatalog.js';
import { findLocation } from './rwandaLocations.js';

export const journeys = [
  { from: 'Kigali', to: 'Huye', area: 'Southern Province', time: 'About 3 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Musanze', area: 'Northern Province', time: 'About 2.5 hours', tag: 'Explore Rwanda' },
  { from: 'Kigali', to: 'Rubavu', area: 'Western Province', time: 'About 4 hours', tag: 'Scenic journey' },
  { from: 'Kigali', to: 'Rwamagana', area: 'Eastern Province', time: 'About 1.5 hours', tag: 'Quick trip' },
  { from: 'Kigali', to: 'Muhanga', area: 'Southern Province', time: 'About 1.5 hours', tag: 'Popular route' },
  { from: 'Kigali', to: 'Nyagatare', area: 'Eastern Province', time: 'About 3.5 hours', tag: 'Discover' }
];
export const providers = ['Stella', 'Virunga', 'RTCF', 'Horizon'];

// Preserve curated sample routes; any other pair is a planning-only preview.
// Never infer operator service, fare, duration or availability from locations.
export function journeyPreviews(from, to = '') {
  if (!findLocation(from) || (to && (!findLocation(to) || from === to))) return [];
  const samples = journeys.filter(item => item.from === from && (!to || item.to === to));
  if (samples.length || !to) return samples;
  return [{
    from, to, area: findLocation(to).region,
    time: 'Schedule not verified', tag: 'Planning preview', previewOnly: true
  }];
}

// Use published services first, preserving the original development planner
// when no agency has documented service on a pair.
export function journeyOptions(from, to = '', operatorId = '') {
  const published = findServices(from, to, operatorId);
  if (published.length || operatorId) return published;
  const tariffs = findTariffs(from, to);
  return tariffs.length ? tariffs : journeyPreviews(from, to);
}

export function journeyKey(item) {
  return item.id || 'preview:' + item.from + ':' + item.to;
}
