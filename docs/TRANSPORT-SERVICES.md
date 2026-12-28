# Agency routes, fares and schedules

SmartTransit uses a publicly sourced **snapshot**, checked on 2026-12-28,
rather than a live booking feed. The 70 location choices are unchanged.

The read-only catalogue in `frontend/src/operatorCatalog.js` connects 73
directional service listings (including distinct corridors) to 18 named
operators; the original RTCF placeholder remains present without unsupported
route claims. There are 61 listings with fares, 14 with some published schedule
information, and 33 separate RURA tariff references. The schedule figures
include work hours, day-of-week schedules and booking page time choices,
not 14 confirmed timetables.

## Passenger experience

- The public homepage and signed-in journey planner use the same catalogue.
- Filter by departure, destination and agency, compare options and open sources.
- A city/district-level search includes matching named terminals. Exact park
  searches never silently substitute another named park. If a match is only
  at town/district level (or the published town is not a confirmed terminal),
  the result says so.
- A verified agency in the private directory is matched to the public catalogue
  by unambiguous normalized name/explicit aliases. This is not a partnership
  claim and never changes staff roles, verification status or permissions.
- Where no agency listing matches, a published RURA tariff may be shown on its
  own. Otherwise, the original sample route or planning preview remains
  available. Neither creates an invented operator or departure.
- Choosing a listing passes the selected route into the protected sandbox.
  The initial test amount uses the RURA reference for an exactly matching
  corridor, otherwise the listed price, otherwise a clearly described
  1,000 RWF test default. It is editable only because checkout is simulated.
  Existing payments, bookings, QR verification, authorization and database
  schema remain unchanged. The demo ticket stores route and test amount, not
  an agency reservation, date, time, seat or actual fare guarantee.

## Source references and limitations

Every record includes the specific route and fare source (where known), and a
separate source for any schedule. The source links are visible to passengers.
Research sources include:

| Source | Data used | Limitation |
|---|---|---|
| [RURA tariffs](https://www.rura.rw/publications/tariffs) and [intercity tariff PDF, effective 6 April 2026](https://www.rura.rw/fileadmin/user_upload/RURA/Documents/Tariffs/INTERCITY_PUBLIC_TRANSPORT_TARIFF_2026.pdf) | Selected route rows, with page and row number stored for traceability | Not operator assignments or live availability; route/corridor must match exactly to compare fare references |
| [Horizon routes](https://www.horizonexpress.rw/destinations.php), [fare list](https://www.horizonexpress.rw/prices.php), [contact/work hours](https://www.horizonexpress.rw/contact.php) | Southern Province services, direction-specific listed prices and route-specific work-hour ranges | Work hours are not departures. Some prices differ from RURA's 2026 list (e.g. Nyabugogo–Nyamagabe). Both figures are labelled, discrepancies flagged. |
| [RITCO routes](https://www.ritco.rw/routes) | Documented named routes | Individual fares and departure times may need direct confirmation |
| [Kayonza District announcement, June 2025](https://www.kayonza.gov.rw/en/ibigezweho/inkuru-irambuye?cHash=80c14bf6d5b0cb6176cd4bf8bb54a4f6&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=46801) | Stella Express's Kigali–Kayonza service | No operator-specific price or current timetable published in that announcement |
| [Jali Transport](https://www.jalitransport.rw/) | Route 305 and 401 service-day references; RFTC affiliation | Undated/older directory; confirm current stops and service. RFTC/Jali is not treated as RTCF. |
| [KJ Xpress rates](https://kjxpresscompany.com/routes-and-prices/) | Selected explicit posted rates, not older example fares | Confirm current rates and exact departure point |
| [Tega Bus](https://tegabus.com/) | Directional agency listings, base fares, and booking-page time selectors | Third-party listing, not guaranteed agency schedules or seats. The specific pages show a 500 RWF platform fee separately; it is not a SmartTransit fee. |

The catalogue stores selected facts and source URLs, not copied site content.
Public fare and day/time displays can change. Some routes use named towns as
station anchors; if the exact park is not sourced, the note flags that.
Boarding locations can also change during holidays. Confirm the actual park,
date, fare, departure and availability with the operator or booking platform.

## Update procedure / future API

1. Obtain current route, fare, timetable and stop information from the agency,
   a regulator publication or an authorized booking-provider feed.
2. Add or update the explicit source record, keeping stable service IDs and
   direction/corridor distinctions. Use `null` for unpublished values.
3. Record the check/effective date. Do not turn an operating-hour window into
   departures or copy a third-party booking widget's time choices to other routes.
4. Run `node --test tests/*.test.mjs` and `npm run build`. Confirm the public and
   signed-in agency filters, source links, fallback, and checkout hand-off.
5. A future live adapter should require an authorized feed/contract, current
   operator-specific schedules with date and time, confirmed seat inventory,
   server-side fare validation and confirmed reservation/payment integration.
   Do not enable real booking until those exist.

No new environment variables, credentials or database migrations are required.
