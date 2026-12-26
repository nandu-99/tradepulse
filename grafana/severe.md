# Severe first-fill delay

Use these settings for a Grafana-managed rule. This file is a GUI checklist. Only the dashboard JSON files go through dashboard import.

| Setting | Value |
| --- | --- |
| Name | TradePulse simulation - Severe first-fill delay |
| Query A | PostgreSQL, Code, Table. Paste [severe.sql](severe.sql). |
| Condition C | Threshold on A, IS ABOVE 40. Set C as the alert condition. |
| Evaluation group | tradepulse-demo, every 30 seconds |
| Pending period | 1 minute |
| Keep firing for | 0 seconds |
| No data | Keep Last State |
| Error or timeout | Keep Last State |
| Label | tradepulse_rule = severe |
| Dashboard and panel | TradePulse - Simulation - Execution performance, panel 7, First fill latency - rolling minute |
| Contact point | TradePulse Alerts |
| Group by | grafana_folder, alertname, run_key |
| Group wait / interval / repeat | 10 seconds / 30 seconds / 4 hours |

Query A returns one string label and one number in milliseconds. Use a threshold expression that preserves the run_key label. A classic condition drops labels. The inactive result is idle and zero. With fewer than 30 first fills the active query returns no row. Inspect rule health for missing data and database failures. Neither establishes recovery.

Summary annotation

```text
TradePulse simulation | LAT-01 / run {{ $labels.run_key }} | First-fill P99 {{ printf "%.2f" $values.A.Value }} ms
```

Description annotation

```text
SIM-01 | All symbols | Rolling 60 seconds | Critical above 40 ms for 1 minute with at least 30 first fills. The linked dashboard shows the original simulated hour. Review 10:32-10:37 IST.
```

Optional custom Slack and email template for future runs. Run 2 used Grafana’s default formatting. Keep Grafana's default JSON body on the webhook.

```text
{{ range .Alerts }}
{{ .Status }} | TradePulse simulation | LAT-01 / run {{ .Labels.run_key }}
{{ .Annotations.summary }}
{{ .Annotations.description }}
Fired {{ .StartsAt }}{{ if eq .Status "resolved" }} | Ended {{ .EndsAt }}{{ end }}
Rule {{ .GeneratorURL }}
Reference {{ .DashboardURL }}
{{ end }}
```

Keep resolved notifications enabled for all three integrations. The linked dashboard is historical. The operator run advances in real time. Use Grafana rule history for actual pending times and check both inboxes for delivery.
