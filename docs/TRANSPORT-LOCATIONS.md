# Rwanda transport location catalogue

The public planner, public route search and signed-in passenger journey planner
share `frontend/src/rwandaLocations.js`.

- All 30 administrative districts, grouped by the four provinces and City of Kigali.
- Kigali citywide remains a separate general location for compatibility with the original sample routes.
- 39 named bus parks, taxi parks, stations and terminals, including their districts.
  The directory is an initial documented selection, not an exhaustive register of
  every stop or a guarantee that a facility is currently operating.
- The location text is stored in new sandbox bookings as the departure/destination.
  No database migration is required; old bookings retain their original names.

Only the six existing sample journeys have illustrative durations. Other selected
pairs are planning previews with no verified service, schedule or fare. A test
checkout may simulate a ticket, but neither the preview nor the ticket is valid
for actual travel.

## Sources for location names

Districts: [Government of Rwanda — local government directory](https://www.gov.rw/government/directory/local-government).

| Area | Locations | References |
| --- | --- | --- |
| Kigali | Nyabugogo, Downtown, Nyamirambo/Ryanyuma, Remera, Kimironko, Kabuga, Nyanza (Kicukiro), Gahanga, Bwerankori | [RURA Kigali public transport tariff, March 2024](https://www.rura.rw/fileadmin/user_upload/RURA/Announcements/City_of_Kigali_Public_Transport_Tariff_March_2024__1_.pdf) |
| Kigali | Batsinda, Kinyinya | [JICA Kigali mobility project — Jali](https://sites.google.com/view/jica-kigali-mobility-project/home/jali) |
| Kigali | Kacyiru | [Kigali public transport tariff directory](https://www.rura.rw/fileadmin/user_upload/RURA/Announcements/City_of_Kigali_Public_Transport_Tariff_March_2024__1_.pdf) |
| Eastern | Kayonza, Kabarondo | [Kayonza land-use official gazette](https://www.minijust.gov.rw/fileadmin/user_upload/Minijust/Official_gazettes_2/____2026_Igazeti_ya_Leta/_UGUSHYINGO-November-Novembre/OG_n___Special_of_20.11.2026__KAYONZA__Imikoreshereze_n_imitunganyirize_by_ubutaka.pdf#page=145) |
| Eastern | Kabarore, Kiramuruzi | [Gatsibo land-use official gazette](https://www.minijust.gov.rw/fileadmin/user_upload/Minijust/Official_gazettes_2/____2026_Igazeti_ya_Leta/_UGUSHYINGO-November-Novembre/OG_n___Special_Ter_19.11.2026__GATSIBO_Imikoreshereze_n_imitunganyirize_by_ubutaka.pdf#page=113) |
| Eastern | Nyamata, Ruhuha, Rweru | [Bugesera land-use official gazette](https://www.minijust.gov.rw/fileadmin/user_upload/Minijust/Official_gazettes_2/____2026_Igazeti_ya_Leta/_UGUSHYINGO-November-Novembre/OG_n___Special_Bis_of_19.11.2026__BUGESERA__Imikoreshereze_n_imitunganyirize_by_ubutaka.pdf#page=133) |
| Eastern | Ngoma (Kibungo) | [RwandaWorks weekly digest, June 2023](https://www.gov.rw/fileadmin/user_upload/gov_user_upload/Publications/Newsletters/_RwandaWorks_Weekly_Digest___05_-_11_June_2023.pdf#page=19) |
| Eastern | Nyagatare, Rwamagana | [The New Times — Nyagatare](https://www.newtimes.co.rw/article/112242/News/refurbished-park-gives-nyagatare-facelift/amp); [Rwamagana](https://www.newtimes.co.rw/article/163947/News/relief-for-passengers-traders-as-rwamagana-taxi-park) |
| Eastern | Nyakarambi | [Mapcarta community map](https://mapcarta.com/N6263685818) |
| Northern, Southern, Western | Gicumbi (Byumba), Musanze, Muhanga, Rubavu (Gisenyi) | [Jali Transport](https://www.jalitransport.rw/) |
| Northern | Shyorongi | [The New Times — Shyorongi bus station](https://www.newtimes.co.rw/article/29309/news/featured/shyorongi-community-gets-bus-station-funded-by-trinity-metals/amp) |
| Southern | Huye (Butare) | [Top Africa News — Huye Complex Car Park](https://www.topafricanews.com/2026/01/28/huye-complex-car-park-a-decade-of-transforming-urban-mobility-and-local-livelihoods/) |
| Southern | Bishenyi | [Busmaps](https://busmaps.com/en/rwanda/public_transit-stop-Bishenyi-bus-park-17951817238422262119) |
| Southern | Kibeho | [Nyaruguru land-use official gazette](https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/9._Civil/9.2._Natural_Ressources/9.2.1._Land/9.2.1.24._Ministerial_Order_establishing_land_use_and_development__Nyaruguru__MO_of_2025.pdf#page=89) |
| Southern | Nyanza, Ruhango, Nyamagabe | Mapcarta: [Nyanza](https://mapcarta.com/N6316524785), [Ruhango](https://mapcarta.com/N5891239885), [Nyamagabe](https://mapcarta.com/N4685321089) |
| Western | Karongi | [Karongi district land-use plan](https://www.lands.rw/fileadmin/user_upload/LANDS/Publications/Master_Plans/District_Land_Use_Plans/Reports/Karongi_DLUP_Draft_Final_Report.pdf#page=338) |
| Western | Tyazo | [Nyamasheke land-use official gazette](https://www.rlrc.gov.rw/fileadmin/user_upload/RLRC/Laws_of_Rwanda_v2/Domestic_laws/Laws_in_force/9._Civil/9.2._Natural_Ressources/9.2.1._Land/9.2.1.33._Land_use_and_development_master_plan_of_Nyamasheke_District__MO_no_011-26-10-TC_of_2026.pdf#page=93) |
| Western | Rusizi (Kamembe), Mukamira, Gatega | Mapcarta: [Rusizi](https://mapcarta.com/N5890121585), [Mukamira](https://mapcarta.com/N3212695198), [Gatega](https://mapcarta.com/fr/N10629459345) |

Community map references use OpenStreetMap data; credit to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
Names and district qualifiers are normalized for the selectors. Gazette/plan and
community-map entries should be checked with the relevant operator before use
for real-world service or ticketing.
