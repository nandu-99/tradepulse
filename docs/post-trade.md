# Post-trade review

Open the Post-trade Analytics card on the overview for SIM-01, compare results by strategy and symbol and check the closing net P&L of -₹22,303.30. Open Reconciliation and follow O-7501. Execution E-07501-1 has 100 shares internally and 80 at the simulated venue. The session contains 11,078 executions and 11,077 matches. Select Reports to export the same closing totals or print to PDF.

## Data

The single simulated venue is labelled SIMEX. Each session has its own execution IDs. Exchange IDs are unique by database constraint. Internal receipts are grouped before comparison and preserved in receipt order. A duplicate receipt is an exception even if the payload matches. The canonical execution ledger drives weighted-average positions, fees and net P&L. Minute closes show the equity curve. Maximum drawdown includes changes between closes.

The normal database setup installs scripts/post-trade.sql after creating the reader roles. For an existing installation with those roles, the SQL file alone can be applied in a transaction after approval. The application role reads closing_details for the allowed sessions. On a pre-upgrade database it uses a bundled export of those same immutable seed records. The app reads closing metrics from PostgreSQL on every report request and rejects unavailable, stale or inconsistent closing valuations.

## Closing metrics

| Metric | Meaning |
| --- | --- |
| Realized P&L | Profit or loss booked when a position is reduced or closed. |
| Unrealized P&L | Value of open positions at closing midpoints relative to their cost. |
| Gross / net P&L | Realized plus unrealized gives gross. Deduct fees once to obtain net. |
| Maximum drawdown | Largest decline from a previous equity peak, starting with zero. |
| Slippage | Execution price relative to the submission midpoint, adjusted for side and weighted by filled notional. One basis point is 0.01%. |

For SIM-01, realized P&L of -₹16,252.78 and unrealized P&L of -₹224.72 give -₹16,477.50 gross. Deducting ₹5,825.80 in fees gives -₹22,303.30 net.

## Fixture maintenance

Only regenerate the two bundled exports against a disposable, seeded local database. Run `node --env-file=.env.local scripts/fixtures.mjs` after verifying the local target. This replaces the lab and report JSON files. Review the changes and run the [regression checks](testing.md). The scenario rules live in [scenarios.ts](../src/lib/scenarios.ts).

## Report downloads

Use Download CSV or Print / PDF on the Reports page. Grafana handles Slack and email notifications for incidents separately.

## Operator review

For an existing installation, apply `scripts/acknowledgements.sql` once as the database owner after post-trade views and monitor roles exist. New setups include it. Until then, reconciliation remains read-only.

Use `npm run acknowledge -- SIM-01 SIMEX E-07501-1` from the private operator environment to mark this discrepancy as reviewed. Repeating the command preserves the first review time. The item stays open and all original quantities, totals and exports remain unchanged.
