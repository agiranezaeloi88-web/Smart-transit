import { locationGroups } from './rwandaLocations.js';

export default function PlaceSelect({ value, onChange, placeholder, excluded, disabled = false, excludeCity = false }) {
  return <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled} required={!placeholder}>
    {placeholder && <option value="">{placeholder}</option>}
    {locationGroups.map(group => <optgroup key={group.label} label={group.label}>
      {group.options.filter(location => !excludeCity || location.kind !== 'city').map(location => <option key={location.value} value={location.value} disabled={location.value === excluded}>
        {location.label}
      </option>)}
    </optgroup>)}
  </select>;
}
