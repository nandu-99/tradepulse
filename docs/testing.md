# Verification guide

## Application and simulator

From the repository root after `npm ci`, run the following checks. Stop any local production preview before rebuilding its output.

```sh
npm test
npm run test:simulator
npm run lint
npm run build
npm run typecheck
npm audit --omit=dev
```

The test suites use fixtures and mocks. They do not require live Slack or email access. The dependency audit queries npm for current advisories. The results below describe the 26 December 2026 review. Future dependency audit results can change.

| Category | What the tests verify | Result |
| --- | --- | ---: |
| Python simulator | Position changes, reversals and simulated exchange records | 5/5 |
| Monitoring | Percentiles, alert threshold, order filters and dashboard links | 5/5 |
| Scenarios | Nine replay outcomes, incident filtering and replay routing | 11/11 |
| Post-trade | Accounting, mismatches, acknowledgement and CSV output | 5/5 |
| API and webhooks | Authentication, throttling, signatures, body size, timestamps and error handling | 11/11 |
| Interface | Navigation, dropdowns, private replay, refresh controls, tour and evidence dialogs | 6/6 |
| **Total** | **38 Vitest tests and 5 Python tests** | **43/43** |

## PostgreSQL and dashboard regression checks

Use a **disposable local database** and a separate checkout with its own generated credentials. Follow [setup](setup.md) and run the import twice. The first import adds 11 sessions. The second adds zero. Run the following commands with the database owner configured in the local setup file.

```sh
npm run monitor:check
node --env-file=.env.local scripts/check-dashboards.mjs
```

The first command checks the reference and shared dashboards plus the operator signal. The second checks all 26 panels in a read-only transaction under the Grafana reader role. These checks run SQL locally. Verify public dashboard rendering separately.

With PostgreSQL client tools installed, connect as the owner to the **same disposable database**. Replace the example database name below with the local test database name. Run from the repository root.

```sh
psql -X -h 127.0.0.1 -d tradepulse_test -v ON_ERROR_STOP=1 \
  -f tests/replay.sql -f tests/monitor.sql \
  -f tests/permissions.sql -f tests/post-trade.sql
```

| SQL suite | Expected result |
| --- | --- |
| [Replay](../tests/replay.sql) | Pending and partial orders follow the cutoff. Future events stay hidden. |
| [Monitoring](../tests/monitor.sql) | A second concurrent run is rejected. Out-of-order delivery and retries preserve one firing and one recovery. |
| [Permissions](../tests/permissions.sql) | Public readers cannot perform operator actions. Repeating an acknowledgement preserves the first review. |
| [Post-trade](../tests/post-trade.sql) | Closing balances and issue counts agree for all ten reportable sessions. |

All four SQL suites passed separately from the 43 tests. Each suite rolls back its test transaction. The monitoring suite manipulates the local run clock, so keep it isolated from deployed systems.

## Browser checklist

Start the production build with `npm run start`. Use a fresh browser profile.

1. Inspect the overview, shared replay, order list, O-1042, incident list, LAT-01, Simulation Lab, Reconciliation, Reports and Architecture. Check both themes and small screens. Tables should scroll within their containers.
2. Use Tab and Enter to skip to main content. Open the mobile drawer and screenshot viewer with the keyboard. Escape should close each one and restore focus. Select an incident severity using the keyboard.
3. Complete all nine tour steps. Start, pause and reset the private replay. Confirm that pausing the shared page stops its refresh and resuming fetches the current state.
4. Try a missing order search and an unknown report session. Download both CSV files. Check the closing net amount and the internal and exchange rows for O-7501.
5. Print Architecture to PDF. Confirm all six screenshots are present, including both Slack and Gmail states.

The local review covered widths of 320, 390, 768, 1024 and 1440 pixels. Automated axe-core scans reported no violations in 40 combinations of ten views, two themes and two widths (390 and 1366 pixels). Keyboard checks were separate. Manual screen-reader testing remains unverified.

See [Run 2 evidence](monitoring.md#what-happened-in-run-2) for external delivery. A real alert run is separate from this checklist.
