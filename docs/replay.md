# TradePulse simulation

The dataset contains synthetic orders. The three strategy names are labels. No broker or exchange receives an order.

## Choose a clock

Follow [setup](setup.md) first. The overview opens the completed reference session. Select Shared replay or open `/?live=1` to see the current hourly cycle. The page refreshes every 15 seconds while visible. Pause updates freezes the view while the database clock continues. Resume fetches the current data. Simulation Lab has its own pauseable clock and runs at 10x speed.

The health route checks connectivity. `/api/replay` returns shared replay metrics. The older `/api/overview` endpoint returns a four-order connectivity sample. The overview page uses [the dashboard service](../src/services/dashboard.ts) for actual session metrics.

## Metric definitions

| Metric | Interpretation |
| --- | --- |
| First-fill latency | Time from submission to the first execution. Later fills do not add samples. |
| P50, P95 and P99 | Median, 95th and 99th percentiles. The chart uses the previous 60 seconds. A closing report uses the entire session. |
| Acknowledgement latency | Time from submission until the venue acknowledges the order. |
| Fill rate | Fully filled orders divided by submitted orders. A cancelled order with a partial execution contributes a latency sample but does not count as fully filled. |
| Throughput | Submitted orders or executed trades per second. One order can generate multiple executions. |
| Pending age | Time since submission for active orders awaiting their first fill. An empty pending set has no age. |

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

The database has 11 sessions including SIM-01. The ack fixture is reserved for tests. Simulation Lab offers a baseline and eight scenarios. The severe replay uses the corresponding six minutes of SIM-01. The public replay is read-only. These fixtures do not send notifications.
