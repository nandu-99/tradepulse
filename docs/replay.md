# TradePulse simulation

The dataset contains synthetic orders. The three strategy names are labels. No broker or exchange receives an order.

## Setup

Use Node 22.13+ and Python 3.10+ with the standard library. Use the project owner's direct database URL only in the local setup environment. Keep .env.local and .env.readers private.

1. Run `npm run db:setup` to apply the SQL migrations and reader grants.
2. Run `npm run db:replay` twice. A new database imports 11 sessions. A repeat imports zero. Each run validates row counts, sample cutoffs, prices, P&L and permissions before committing. If a fixture changes, use a new session ID or a deliberate migration.
3. Run `npm run test:simulator` and `npm test`. Run tests/replay.sql in a disposable seeded database as a local admin. It rolls back its test records.
4. Run `npm run dev` and open /api/replay. The homepage and /api/overview still show the Phase 1 sample.

## Replay

The database clock supplies the elapsed microseconds in the current hour. Each request reads events up to that point in SIM-01. The clock wraps at the next hour. There is no worker or cron job. Historical queries accept a fixed elapsed time, so repeated queries for the same cutoff give the same ages.

- tradepulse.live_overview returns observed_at and the replay metrics. The simulated timestamp is metrics.as_of. Display it in Asia/Kolkata.
- tradepulse.live_events preserves the original exchange_time and maps time to this hour for Grafana.
- first_fill_us and ack_us are arrays in P50, P95, P99 order. The rolling minute uses first-fill time for latency, submission time for rejection rate and execution time for fills per second. An empty sample has null latency.
- pending counts active orders without fills. Partial orders have their own remaining quantity and time since last fill. Cancelled partial orders retain their executions.
- Order prices are in paise. Valuation amounts are in rupees. Each execution costs one paise per share. The ledger uses weighted-average cost by symbol and strategy. A separate cash and holdings calculation checks net P&L and tracks drawdown from a peak starting at zero.

## Inspect the featured order

At 10:34:07.050 IST the first fill has arrived. Change the cutoff to 2047062000 to see the second fill.

```sql
select * from tradepulse.order_snapshot('SIM-01', 2047050000)
where order_id = 'O-1042';

select tradepulse.replay_metrics('SIM-01', 2047050000)->'rolling';
```

## Presets

SIM-01 runs from 10:00 to 11:00 IST on 24 December 2026. Delayed fills start at 10:32 and end at 10:36. A separate quantity discrepancy occurs at 10:45. The other sessions last six minutes and start at 10:31 IST.

| Session | What to inspect |
|---|---|
| baseline | Normal execution |
| slow | First fills delayed by 15 ms |
| severe | First fills delayed by 45 ms |
| ack | Ten acknowledgements delayed by 20 seconds |
| rejections | 12 of 150 orders rejected in minute two |
| feed | Quotes stop for 90 seconds |
| duplicate | One extra raw receipt with unchanged P&L |
| mismatch | Quantity, price and two unmatched execution IDs |
| loss | Adverse mark on an open position |
| volume | Three times normal submissions for three minutes |

The public replay is read-only. These fixtures do not send notifications.
