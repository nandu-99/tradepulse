# Phase 3 - Monitoring and alert test

## 1. Import the dashboards

Use Grafana's dashboard import screen twice. Choose the existing Neon PostgreSQL source for DS_NEON each time.

- [Reference session](../grafana/reference.json) shows the completed hour on 24 December 2026, from 10:00 to 11:00 IST. Keep the saved time range. First-fill P99 crosses 40 ms at the 10:32:10 sample and is still above it at 10:36:50. The last minute of slow fills takes time to leave the rolling window.
- [Shared replay](../grafana/shared.json) shows only the current cycle. The charts start after the first complete ten-second bucket. No first fill means no latency observation. No pending orders means the age is N/A.

The two dashboards read synthetic orders. Neither can start an operator run. Only publish the reference dashboard after checking its contents. Test the external link in an incognito window. Keep the operator and alert configuration private.

## 2. Deploy the routes

The local setup generated .env.monitor with file mode 600. Keep this file private. Never paste its contents into chat or screenshots. Use Vercel's project settings to add these server-only values to Production before deploying the new code through the usual GUI workflow.

| Variable | Purpose |
| --- | --- |
| MONITOR_DATABASE_URL | Restricted Neon account for the operator and webhook |
| OPERATOR_TOKEN | Authenticates the local control script |
| GRAFANA_WEBHOOK_SECRET | Shared signing key for Grafana |

Keep DATABASE_URL unchanged. Never upload DIRECT_URL, .env.readers or .env.monitor. Copy the individual values only. After deployment, run `npm run monitor -- status` locally. An empty list is expected before the first run. A 404 usually means the new routes have not been deployed.

## 3. Set up the test destinations

Use a private Slack test channel and your own email. In Grafana Alerting create one contact point named **TradePulse test**. Add Slack and email, then test those integrations individually. For Slack use a Slack app incoming webhook for that channel. Store its URL only in Grafana. Add the third integration using these settings.

| Webhook option | Value |
| --- | --- |
| Method | POST |
| URL | https://tradepulse-pi.vercel.app/api/grafana/webhook |
| HMAC secret | The exact GRAFANA_WEBHOOK_SECRET value from .env.monitor |
| Signature header | X-Grafana-Alerting-Signature |
| Timestamp header | X-TradePulse-Timestamp |
| Payload | Default Grafana JSON, one alert per group |

A generic contact point test has no valid run ID and will return 422 on the webhook. Use a real controlled run for this integration. A 401 indicates a signature or timestamp problem. A 503 indicates missing configuration or database trouble.

## 4. Configure the rule and run once

Follow the [severe delay rule](../grafana/severe.md). Preview query A first. Expect idle and 0. Enable evaluation only for the demonstration.

1. Run `npm run monitor -- start` locally once. Keep the returned run_id. A second start while active returns 409.
2. The eight-minute run reads 10:31-10:39 IST from SIM-01. Expect a minute of normal data, four minutes of slow fills, about a minute for the rolling window to clear, then about two minutes of normal data.
3. Inspect Grafana rule history for Pending, Alerting and Normal. With a 30-second evaluation interval and a one-minute pending period, expect firing around minute two and recovery around minute six. Notification grouping may add delay.
4. Run `npm run monitor -- status`. Expect one resolved row with two webhook events. Check that both Slack and email each contain one firing and one recovery for that same run. Record timestamps separately. Webhook receipts only prove that Grafana contacted the app.
5. Let the run expire and pause the Grafana rule to avoid background queries. To interrupt a run use `npm run monitor -- stop 123` with the actual run ID. A stopped or expired run without confirmed recovery is marked ended.

## Verification

- `npm run monitor:check` reads the panel queries and rule signal using the configured Grafana database role.
- `npm test` exercises the HTTP validation and signed webhook handler.
- Run tests/monitor.sql only in a disposable seeded database as a local admin. It changes the simulated clock inside a rolled-back transaction.
- To simulate a query failure in Grafana, use an unsaved preview of a separate query. Never edit the active test rule to force an error.

See Grafana's [table alert guide](https://grafana.com/docs/grafana/latest/alerting/examples/table-data/), [Slack setup](https://grafana.com/docs/grafana/latest/alerting/configure-notifications/manage-contact-points/integrations/configure-slack/) and [webhook settings](https://grafana.com/docs/grafana/latest/alerting/configure-notifications/manage-contact-points/integrations/webhook-notifier/).
