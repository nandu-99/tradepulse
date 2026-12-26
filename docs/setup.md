# Setup and deployment

## First installation

Use the [quick start](../README.md#run-locally) in a clean checkout. Use a dedicated, empty database on Neon or a local PostgreSQL server. PostgreSQL 14 was used for the local regression suite. The setup script accepts a direct Neon host or a local host. Do not use a pooled owner connection.

1. Set `DIRECT_URL` in the ignored `.env.local` file. Keep the empty `DATABASE_URL=` line. Run `npm run db:setup`.
2. Setup applies [migrations](../src/db/migrations), creates the application, Grafana and monitor roles, and installs the post-trade and acknowledgement SQL. It generates private reader and operator files and fills the blank application connection. Keep those files with the database they belong to. Deleting them does not reset existing role passwords.
3. Run `npm run db:replay` to generate and validate 11 sessions. Repeating this command with identical fixtures imports zero new sessions. The script rejects a different fixture under the same session ID.
4. Run `npm run dev`. Check `/api/health` and the 10,000-order reference session on the overview. The public interface requires the application reader only. For local alert handler tests, use the mock-based test suite.

Keep the generated files private. The Next.js server loads `.env.local`. The operator CLI explicitly loads `.env.monitor`. The dashboard checker explicitly loads `.env.readers`. Never commit any of these files.

## Vercel Production

In the TradePulse project, open **Settings → Environment Variables**. Add or verify the following eight names for **Production**. Copy individual values from the indicated local files. The four public links are intended to appear in the rendered pages. Use the exact names below without a client-side prefix.

| Variable | Local source | Used for |
| --- | --- | --- |
| `DATABASE_URL` | `.env.local` | Restricted application reader, pooled for Neon |
| `GRAFANA_OPERATIONS_PUBLIC_URL` | `.env.local` | Trading Operations |
| `GRAFANA_REFERENCE_PUBLIC_URL` | `.env.local` | Execution Performance |
| `GRAFANA_ANALYTICS_PUBLIC_URL` | `.env.local` | Post-trade Analytics |
| `GRAFANA_SHARED_PUBLIC_URL` | `.env.local` | Shared Replay |
| `MONITOR_DATABASE_URL` | `.env.monitor` | Restricted monitor role for run control and webhook events |
| `OPERATOR_TOKEN` | `.env.monitor` | Must match the private control CLI |
| `GRAFANA_WEBHOOK_SECRET` | `.env.monitor` | Must match the Grafana signing key |

Keep `DIRECT_URL` local to database setup and maintenance. Keep `GRAFANA_URL`, the PostgreSQL reader connection, in the Grafana data source and local checker. Grafana handles Slack and email. Reports are downloaded manually. No messaging credentials, SMTP configuration or provider API keys belong in the app.

Set the dashboard links **before building**. Architecture is generated at build time. Missing links fall back to workspace dashboards that can require sign-in. Save changes before pushing the production branch, or create a new deployment afterwards. [Vercel environment variable guide](https://vercel.com/docs/environment-variables/managing-environment-variables)

## Existing installation

For the existing TradePulse deployment, retain working credentials. Database setup is independent of the Next.js build. Do not run setup or seeding in Vercel's build command.

The optional [acknowledgement migration](../scripts/acknowledgements.sql) needs the comparison view and the monitor role. The database owner can apply it once in a transaction after checking the target database. Until installed, the public comparison and exports still work. The private review command needs this migration. See [operator review](post-trade.md#operator-review).

## Release check

Use the project connected to the repository's `main` branch, with Next.js and `npm run build`. Confirm the deployed commit in Vercel. Open a signed-out window.

- The overview shows SIM-01. A page headed Database check indicates an older deployment.
- Open the four cards. Each public dashboard should load without a login. Check the reference spike and the separate hourly replay.
- Follow the tour through O-1042, reconciliation, reports and Architecture. Check both CSV exports and all six print images.
- Use the private Simulation Lab for the public walkthrough. Leave the real rule paused. Verify the hosted app independently of the development machine.
- If operating a fork, review the explicit deployment target in [monitor.mjs](../scripts/monitor.mjs) before running any operator command. Never send your token to another deployment.
