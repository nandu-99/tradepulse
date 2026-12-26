# Monitoring and alert delivery

A reviewer can investigate the entire incident using the [reference dashboard and evidence](../README.md#follow-one-incident). Opening a dashboard or starting Simulation Lab never activates the operator rule.

## What happened in Run 2

The simulator delayed first fills from 10:32 to 10:36 IST on 24 December 2026. The rolling metric remained elevated through the 10:36:50 sample. The controlled replay used the eight minutes from 10:31 to 10:39. Grafana evaluated this replay on **26 December 2026**. These two clocks explain why the chart and the notifications show different times.

| Grafana time in IST | State | First-fill P99 | Evidence |
| --- | --- | ---: | --- |
| 12:45:30 | Pending | 48.78 ms | First qualifying breach in rule history |
| 12:46:30 | Firing | 48.72 ms | [Slack](../public/evidence/slack-firing.png) and [email](../public/evidence/email-firing.png) |
| 12:50:30 | Resolved | 3.79 ms | [Slack](../public/evidence/slack-resolved.png) and [email](../public/evidence/email-resolved.png) |

The [operator log](../public/evidence/webhooks.png) shows two events for Run 2. The UTC timestamps 07:16:30 and 07:20:30 are the Grafana event times. Delivery time can differ. Query A returns the latency in milliseconds. Condition C is 1 above 40 ms and 0 otherwise. Check the rule state separately because C can already be 1 during the pending minute.

## Dashboard setup

Import the [four dashboard files](../README.md#public-grafana-dashboards) into Grafana and select the restricted PostgreSQL data source for each. Keep the saved reference hour. Shared Replay starts at the current hour and needs a complete ten-second bucket before its first point. Empty latency samples and pending ages appear as unavailable.

Review the synthetic data before sharing. Publish each dashboard separately, test it signed out and set the matching [Vercel variables](setup.md#vercel-production). Keep alert settings and operator access private.

## Operator setup

1. Check that the local control script targets your own deployment. The server and CLI must use the same operator token. Run `npm run monitor -- status` to read the latest five runs.
2. In Grafana configure **TradePulse Alerts** with a dedicated Slack test channel, a test email recipient and a signed webhook. Use the deployed route implemented in [the webhook handler](../src/app/api/grafana/webhook/route.ts). Keep the Slack integration secret in Grafana.
3. Use POST, the default JSON payload, HMAC-SHA256 with `GRAFANA_WEBHOOK_SECRET`, signature header `X-Grafana-Alerting-Signature` and timestamp header `X-TradePulse-Timestamp`. Send a single alert per group. Enable resolved messages for all three integrations.
4. Use the [rule checklist](../grafana/severe.md). The query reads the operator signal, which returns zero when idle and withholds latency when there are fewer than 30 first fills. A missing result or query error keeps the previous state. Check query health separately.

## Optional controlled delivery test

**This test sends external notifications.** Get approval and confirm test destinations first. Leave the rule paused during ordinary reviews.

1. Enable rule evaluation and run `npm run monitor -- start` once. Save the run ID. The database permits one active run at a time.
2. Check Grafana History for Normal → Pending → Alerting → Normal. Checks run every 30 seconds. A one-minute pending period filters out short spikes. The alert clears on the first qualifying normal evaluation.
3. Compare Slack and email with `npm run monitor -- status` for the same run. Expect one firing and one recovery in each destination. The database deduplicates webhook retries. An ended run without confirmed recovery is inconclusive.
4. Allow the full eight minutes, then pause evaluation. To interrupt an active test use `npm run monitor -- stop <run-id>`, replacing the placeholder with its numeric ID. Stopping early can interrupt recovery.

## Troubleshooting

| Result | Check |
| --- | --- |
| 401 | Verify the operator credential or the webhook signature, timestamp and five-minute clock tolerance. |
| 409 | Check for an existing active run. |
| 413 | The webhook body exceeds 64 KiB. |
| 422 | Verify grouping, run ID, severity label and event times. A generic contact-point test lacks the expected run. |
| 429 | Wait for Retry-After. Each server instance allows 10 starts, 10 stops and 60 status calls per minute in separate windows. |
| 503 | Check server configuration, database connectivity and role grants. |

The application stores Grafana transitions. If a Slack or email receipt is missing, check the destination and Grafana notification history before claiming delivery.
