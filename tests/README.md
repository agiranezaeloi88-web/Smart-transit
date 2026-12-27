# Tests

Automated frontend, backend, integration, and acceptance tests will be added as the corresponding features are implemented.

Each chunk should include clear manual verification steps until automated coverage is available.

## Passenger dashboard

Run `node --test tests/dashboard-navigation.test.mjs` to check section URLs and existing ticket QR links.
For end-to-end testing in the development environment:

1. Open the public homepage while signed out; navigate directly to `#/dashboard/bookings` and confirm that only the login form is available.
2. Sign in with a verified Neon Auth development account. Confirm the requested dashboard section opens; ordinary sign-in opens Overview.
3. Refresh the dashboard. Verify that the session and active section are restored.
4. Open Transport agencies: verified records come from the database, and planned names are marked as unverified.
5. Select a sample journey and simulate payment. Confirm the demo ticket, QR, print preview and booking history. No payment provider is contacted.
6. Open a ticket QR while signed out, sign in, and verify the prefilled code. A passenger can check only their own ticket; redemption remains administrator-only.
7. Sign out; verify that private views disappear and direct dashboard links require sign-in again. Test a different account to ensure previous bookings and receipts are not retained.
