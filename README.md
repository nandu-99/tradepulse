# TradePulse

TradePulse is a trading operations demo built around one question. When orders slow down, can an operator find the affected trades, confirm recovery and reconcile the session?

The Python simulator generates every order, quote and execution. No broker account, market feed or real funds are involved.

[Open TradePulse](https://tradepulse-pi.vercel.app/) · [Architecture and test evidence](https://tradepulse-pi.vercel.app/architecture) · [Local setup](docs/setup.md)

## Follow one incident

Open **Take a tour** in the sidebar or follow these steps. The reference session is **SIM-01**, 24 December 2026, 10:00 to 11:00 IST. The completed session always contains the same incident.

1. **Spot the delay.** Open Execution Performance from the overview. Around 10:32, the 99th percentile (P99) of time to first fill rises from under 4 ms to about 49 ms. First-fill volume stays near 163 per minute.
2. **Inspect an order.** In Incidents, choose **Investigate LAT-01** and open **O-1042**. The first 40 shares filled after 48.6 ms. The remaining 60 filled 62 ms after submission.
3. **Verify the alert.** Open Architecture and find Run 2. Grafana waited for a sustained breach, sent a firing notification and later reported recovery. The page includes Slack, email and webhook evidence.
4. **Check the close.** In Reconciliation, inspect **E-07501-1** for order **O-7501**. The internal record shows 100 shares and the simulated venue shows 80. This is a separate test case. Reports provides CSV and Print / PDF.
5. **Try a scenario.** In Simulation Lab, choose a preset and press Start. Pause or reset it at any time. This replay runs in your tab and sends no notifications.

![Execution Performance showing the first-fill latency spike and steady volume](public/evidence/latency.png)

## What the session produced

| Measure | SIM-01 result |
| --- | ---: |
| Orders submitted | 10,000 |
| Fully filled | 9,679 (96.79%) |
| Rejected / cancelled | 50 / 271 |
| Executions matched | 11,077 of 11,078 |
| Gross profit and loss | -₹16,477.50 |
| Execution fees | ₹5,825.80 |
| Net profit and loss | -₹22,303.30 |

An order can fill in several trades, so executions can outnumber orders. Net profit and loss includes fees once. The simulator deliberately creates the delay and the quantity discrepancy. These figures say nothing about live trading performance.

## How it works

```mermaid
flowchart TD
  A[Python simulator] -->|Synthetic events| B[(Neon PostgreSQL)]
  B -->|Snapshots and closing metrics| C[Next.js on Vercel]
  B -->|Read-only SQL| D[Grafana Cloud dashboards]
  B -->|Operator signal| E[Grafana alert rule]
  E --> F[Slack and email]
  E -->|Signed webhook| G[Next.js event handler]
  G -->|Deduplicated events| B
```

- **Data** uses PostgreSQL views and functions for order state, rolling metrics and closing balances. Drizzle manages migrations. The simulator runs during setup.
- **Interface** uses Next.js, TypeScript, Tailwind CSS, shadcn/ui, Recharts and Driver.js. The app reads shared session data and uses compact fixture exports for private scenarios.
- **Monitoring** separates the completed session, the shared hourly replay and the operator's eight-minute test. Only the operator test feeds the real severe-delay alert. The rule is normally paused.

## Public Grafana dashboards

| Dashboard | What to check | Import file |
| --- | --- | --- |
| [Trading Operations](https://mellowpatio941.grafana.net/public-dashboards/e37bedc60b4f47f5b946787dccd3c858) | Order outcomes and recent trades | [operations.json](grafana/operations.json) |
| [Execution Performance](https://mellowpatio941.grafana.net/public-dashboards/efe30eafb9174fd08eb7708b38fc42f4) | Latency, sample count and throughput | [reference.json](grafana/reference.json) |
| [Post-trade Analytics](https://mellowpatio941.grafana.net/public-dashboards/f5edec438d9641ba96c584025da39e93) | P&L, fees and drawdown | [analytics.json](grafana/analytics.json) |
| [Shared Replay](https://mellowpatio941.grafana.net/public-dashboards/2c5eec49bcac4aca9e1c7a618f41402a) | Current cycle, which restarts each hour | [shared.json](grafana/shared.json) |

## Run locally

Use Node.js 22.13 or later, npm, Python 3.10 or later and an empty PostgreSQL database. The simulator uses the Python standard library. The database owner must be able to create roles. See [setup and deployment](docs/setup.md) before using an existing database.

```sh
npm ci
cp -n .env.example .env.local
```

Set only `DIRECT_URL` to the owner connection for your new database. Leave `DATABASE_URL=` empty so setup can populate the restricted reader. Add the four public dashboard links from the table above or use links to your own imports.

```sh
npm run db:setup
npm run db:replay
npm run dev
```

Open [localhost:3000](http://localhost:3000). A reviewer using the hosted app can skip all setup.

## Verification and documentation

| Guide | Contents |
| --- | --- |
| [Setup and deployment](docs/setup.md) | Environment variables, reader roles, Vercel and release checks |
| [Replay and metrics](docs/replay.md) | Simulation clock, scenarios, latency and order cutoffs |
| [Monitoring](docs/monitoring.md) | Rule setup, notification evidence and troubleshooting |
| [Post-trade review](docs/post-trade.md) | P&L, comparison rules, CSV and operator acknowledgement |
| [Testing](docs/testing.md) | Automated tests, database regressions and browser checks |

The app has one simulated venue. Its public incident history shows preset outcomes. Only LAT-01 has external delivery evidence. A webhook confirms that TradePulse received an event. Slack and email delivery are verified separately.
