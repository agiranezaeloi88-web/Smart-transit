// Districts use Rwanda's official administrative divisions; named stations
// have documented locations (see docs/TRANSPORT-LOCATIONS.md for sources).
// This catalogue is not a live operator network or timetable.
const regions = [
  {
    name: 'City of Kigali',
    districts: ['Gasabo', 'Kicukiro', 'Nyarugenge'],
    parks: [
      ['Batsinda Taxi Park', 'Gasabo'],
      ['Bwerankori Bus Terminal', 'Kicukiro'],
      ['Downtown Bus Park', 'Nyarugenge'],
      ['Gahanga Bus Terminal', 'Kicukiro'],
      ['Kabuga Bus Park', 'Gasabo'],
      ['Kacyiru Bus Station', 'Gasabo'],
      ['Kimironko Bus Park', 'Gasabo'],
      ['Kinyinya Taxi Park', 'Gasabo'],
      ['Nyabugogo Bus Park', 'Nyarugenge'],
      ['Nyamirambo Bus Terminal (Ryanyuma)', 'Nyarugenge'],
      ['Nyanza Bus Park', 'Kicukiro'],
      ['Remera Bus Park', 'Gasabo']
    ]
  },
  {
    name: 'Eastern Province',
    districts: ['Bugesera', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Nyagatare', 'Rwamagana'],
    parks: [
      ['Kabarondo Public Bus Park', 'Kayonza'],
      ['Kabarore Bus Terminal', 'Gatsibo'],
      ['Kayonza Public Bus Park', 'Kayonza'],
      ['Kiramuruzi Bus Terminal', 'Gatsibo'],
      ['Ngoma Bus Park (Kibungo)', 'Ngoma'],
      ['Nyagatare Bus Park', 'Nyagatare'],
      ['Nyakarambi Bus Station', 'Kirehe'],
      ['Nyamata Bus Park', 'Bugesera'],
      ['Ruhuha Bus Park', 'Bugesera'],
      ['Rwamagana Taxi Park', 'Rwamagana'],
      ['Rweru Bus Park', 'Bugesera']
    ]
  },
  {
    name: 'Northern Province',
    districts: ['Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo'],
    parks: [
      ['Gicumbi Taxi Park (Byumba)', 'Gicumbi'],
      ['Musanze Taxi Park', 'Musanze'],
      ['Shyorongi Bus Station', 'Rulindo']
    ]
  },
  {
    name: 'Southern Province',
    districts: ['Gisagara', 'Huye', 'Kamonyi', 'Muhanga', 'Nyamagabe', 'Nyanza', 'Nyaruguru', 'Ruhango'],
    parks: [
      ['Bishenyi Bus Park', 'Kamonyi'],
      ['Huye Bus Station (Butare)', 'Huye'],
      ['Kibeho Taxi Park', 'Nyaruguru'],
      ['Muhanga Taxi Park', 'Muhanga'],
      ['Nyamagabe Bus Station', 'Nyamagabe'],
      ['Nyanza Bus Station', 'Nyanza'],
      ['Ruhango Bus Station', 'Ruhango']
    ]
  },
  {
    name: 'Western Province',
    districts: ['Karongi', 'Ngororero', 'Nyabihu', 'Nyamasheke', 'Rubavu', 'Rusizi', 'Rutsiro'],
    parks: [
      ['Gatega Taxi Park', 'Ngororero'],
      ['Karongi Bus Park', 'Karongi'],
      ['Mukamira Bus Station', 'Nyabihu'],
      ['Rubavu Taxi Park (Gisenyi)', 'Rubavu'],
      ['Rusizi Bus Station (Kamembe)', 'Rusizi'],
      ['Tyazo Bus Station', 'Nyamasheke']
    ]
  }
];

// Store a human-readable, unique value, not the option's position in the list,
// so existing bookings and tickets can continue displaying the location.
export const locationGroups = [
  {
    label: 'General location',
    options: [{ value: 'Kigali', label: 'Kigali (citywide)', kind: 'city', region: 'City of Kigali' }]
  },
  ...regions.flatMap(({ name, districts, parks }) => [
    {
      label: name + ' · Districts',
      options: districts.map(district => ({
        value: district, label: district, kind: 'district', district, region: name
      }))
    },
    {
      label: name + ' · Bus parks & stations',
      options: parks.map(([park, district]) => ({
        value: park + ' (' + district + ')',
        label: park + ' — ' + district, kind: 'park', district, region: name
      }))
    }
  ])
];

export const locations = locationGroups.flatMap(group => group.options);
const byValue = new Map(locations.map(location => [location.value, location]));

export function findLocation(value) {
  return byValue.get(value);
}
