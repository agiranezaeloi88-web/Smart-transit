# Development roadmap

## Foundation and customer experience
- [x] Establish React, Vite, Node.js and Express workspaces
- [x] Build the responsive customer homepage and journey search preview
- [x] Add account screens and connect them to backend authentication endpoints
- [x] Add PostgreSQL passenger schema and migration runner
- [ ] Install dependencies and run frontend/backend checks in Codespaces
- [ ] Configure PostgreSQL and apply the first migration

## Next development chunks
- [x] Add a protected passenger dashboard after login
- [x] Load verified agencies from the database
- [ ] Load verified route data from the database
- [x] Display passenger profile and roles
- [ ] Build editable account settings
- [ ] Add verified trip schedules and seat inventory
- [ ] Build protected booking creation and cancellation
- [ ] Generate verifiable digital tickets after confirmed bookings
- [ ] Add operator/admin tools and audit history
- [ ] Add automated tests, deployment configuration and security review

Sample routes on the homepage are demonstrations, not confirmed operator schedules or live availability. Do not enable payments or real bookings until operator data and booking rules have been verified.
