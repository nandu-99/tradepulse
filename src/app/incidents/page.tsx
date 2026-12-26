import Link from "next/link";
import { Play, ArrowUpRight } from "lucide-react";
import { orders } from "@/services/dashboard";
import { series, affected, second, end } from "@/lib/session";
import { Panel, Title, Status } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Timeline } from "@/components/timeline";
import { grafana } from "@/lib/grafana";
import { History } from "./history";
import type { Query } from "@/components/review";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: Query) {
  const q = await searchParams;
  if (q.incident !== "LAT-01") {
    return (
      <History
        severity={
          q.severity === "Critical" || q.severity === "Warning"
            ? q.severity
            : ""
        }
        status={
          q.status === "Firing" || q.status === "Resolved" ? q.status : ""
        }
      />
    );
  }
  const data = await orders(),
    points = series(data, end).filter(
      (p) => p.t >= 1860 * second && p.t <= 2340 * second,
    );
  return (
    <>
      <Title
        title="Incident LAT-01"
        subtitle="SIM-01 · 24 Dec 2026 · Full session"
      >
        <Link className="link" href="/incidents">
          All incidents
        </Link>
        <Button asChild>
          <Link href="/simulation">
            <Play />
            Replay incident
          </Link>
        </Button>
      </Title>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <div className="row">
            <h2>LAT-01 · Severe first-fill delay</h2>
            <Status value="Resolved" />
          </div>
          <p>
            Critical alert · P99 must stay above 40 ms for one minute. Each
            check needs at least 30 first fills in the previous 60 seconds.
          </p>
          <a
            className="link"
            href={grafana.performance}
            target="_blank"
            rel="noreferrer"
          >
            Execution Performance in Grafana ↗
          </a>
          <p>
            The simulator delayed first fills from 10:32 to 10:36 IST. Each
            calculation still included the previous 60 seconds, so the delay
            stayed visible until 10:37.
          </p>
          <div className="row border-t pt-4">
            <Button asChild variant="outline">
              <Link href="/orders?incident=LAT-01">
                {data.filter(affected).length} affected orders <ArrowUpRight />
              </Link>
            </Button>
            <Link href="/orders/O-1042?incident=LAT-01" className="link">
              Inspect O-1042 · RELIANCE
            </Link>
          </div>
        </Panel>
        <Panel id="alert-timeline">
          <div className="space-y-3">
            <h2>Simulated alert timeline</h2>
            <p>Evaluated every 30 seconds on the replay clock.</p>
            <Timeline points={points} />
          </div>
        </Panel>
      </div>
      <Panel>
        <h2>Slack and email delivery test · Run 2</h2>
        <p>
          On 26 Dec 2026, Grafana sent the alert and recovery to Slack, email
          and TradePulse. These are Grafana event times.{" "}
          <Link className="link" href="/architecture#evidence">
            View delivery evidence
          </Link>
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ["Firing", "12:46:30", "48.72"],
            ["Resolved", "12:50:30", "3.79"],
          ].map(([status, time, value]) => (
            <div className="row rounded-lg border p-4" key={status}>
              <Status value={status} />
              <span>Grafana · {time} IST</span>
              <strong>{value} ms</strong>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
