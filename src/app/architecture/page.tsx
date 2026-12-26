import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Print } from "@/components/review-controls";
import { grafana } from "@/lib/grafana";
import { Capture, Contents } from "./reader";

export const metadata = { title: "Architecture | TradePulse" };

const chapters = {
  overview: "Project overview",
  system: "System architecture",
  stack: "Technology choices",
  simulation: "Trading simulation",
  monitoring: "Monitoring",
  alert: "Alert rule",
  evidence: "Alert evidence",
  closing: "Post-trade review",
  tests: "Testing",
  limits: "Design limits",
};
function Chapter({
  id,
  children,
}: {
  id: keyof typeof chapters;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-5 space-y-4 border-t py-7 first:border-0 first:pt-0"
    >
      <h2 className="break-after-avoid text-xl">{chapters[id]}</h2>
      {children}
    </section>
  );
}

function Flow() {
  const connector = (
    <ArrowDown
      aria-hidden="true"
      className="mx-auto my-2 text-muted-foreground"
      size={19}
    />
  );
  const node = "flex flex-col justify-center rounded-lg px-2 py-3";
  return (
    <figure
      aria-label="Trading data and alert flow"
      className="break-inside-avoid"
    >
      <Card className="gap-0 rounded-2xl p-3 text-center text-sm leading-5 shadow-none sm:p-4 sm:text-base sm:leading-6 [&_span]:text-xs [&_span]:text-muted-foreground sm:[&_span]:text-sm">
        <div className={node + " bg-blue-500/[0.07] dark:bg-blue-500/10"}>
          <strong>Python Trading Simulator</strong>
          <span>Orders · Quotes · Executions</span>
        </div>
        {connector}
        <div className={node + " border"}>
          <strong>Neon PostgreSQL</strong>
          <span>Event storage · SQL calculations · Views</span>
        </div>
        {connector}
        <div className="grid grid-cols-2 gap-2">
          <div className={node + " bg-blue-500/[0.06] dark:bg-blue-500/10"}>
            <strong>Next.js</strong>
            <span>Investigation and reports</span>
          </div>
          <div
            className={node + " bg-emerald-500/[0.07] dark:bg-emerald-500/10"}
          >
            <strong>Grafana Cloud</strong>
            <span>Dashboards and alert rules</span>
          </div>
        </div>
        {connector}
        <div className={node + " border"}>
          <strong>Alert notification and recovery</strong>
          <span>Slack · Email · Signed webhook · Neon event log</span>
        </div>
      </Card>
    </figure>
  );
}

const checks = [
  [
    "Simulator",
    "Positions, reversals and simulated exchange records.",
    "5/5 passed",
  ],
  [
    "Monitoring",
    "First-fill timing, alert thresholds, order filters and Grafana links.",
    "5/5 passed",
  ],
  [
    "Scenarios",
    "Alert states across nine replays, incident filters and replay links.",
    "11/11 passed",
  ],
  [
    "Post-trade",
    "Closing balances, duplicate fills, reconciliation, operator review and CSV exports.",
    "5/5 passed",
  ],
  [
    "API and webhooks",
    "Operator limits, signed events, message size, timestamps and safe errors.",
    "11/11 passed",
  ],
  [
    "Interface",
    "Navigation, dropdowns, replay controls, refresh, tour and evidence viewer.",
    "6/6 passed",
  ],
  [
    "Run 2 delivery",
    "Slack and Gmail received both messages. Neon recorded firing and recovery.",
    "Verified",
  ],
];

function TestResults() {
  return (
    <div className="break-inside-avoid overflow-hidden rounded-xl border">
      <Table
        aria-label="Test results"
        className="table-fixed text-xs leading-5 sm:text-sm [&_th]:whitespace-normal [&_td]:whitespace-normal [&_td]:px-2! [&_td]:py-2! [&_th]:px-2! sm:[&_td]:px-3! sm:[&_th]:px-3!"
      >
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="w-[29%] sm:w-[24%]">
              Test category
            </TableHead>
            <TableHead scope="col">What it verifies</TableHead>
            <TableHead scope="col" className="w-[5.5rem] text-center sm:w-28">
              Result
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {checks.map(([category, description, result]) => (
            <TableRow key={category}>
              <TableCell className="font-medium wrap-anywhere">
                {category}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {description}
              </TableCell>
              <TableCell className="text-center">
                <Badge
                  variant="outline"
                  className="green border-current/20 bg-emerald-500/5 px-1.5 text-[11px] sm:text-xs"
                >
                  {result}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const dashboards = [
  [
    "operations",
    "Trading Operations",
    "Check order counts, rejection reasons and quote freshness.",
  ],
  [
    "performance",
    "Execution Performance",
    "Compare first-fill latency with the number of orders processed.",
  ],
  [
    "analytics",
    "Post-trade Analytics",
    "Review profit, fees and drawdown by session, then compare strategies.",
  ],
  [
    "replay",
    "Shared Replay",
    "Watch the current hour unfold. The database clock restarts this replay each hour.",
  ],
] as const;

function History() {
  return (
    <div
      id="run-history"
      className="break-inside-avoid rounded-xl border bg-card p-4 sm:p-5"
    >
      <h3 className="font-semibold">Run 2 · Grafana History</h3>
      <p>26 Dec 2026 · Actual test times in IST</p>
      <ol className="mt-4">
        {[
          [
            "12:45:30",
            "Pending",
            "48.78",
            "amber",
            "The first check above 40 ms started the timer.",
          ],
          [
            "12:46:30",
            "Firing",
            "48.72",
            "red",
            "The delay persisted for one minute.",
          ],
          [
            "12:50:30",
            "Normal",
            "3.79",
            "green",
            "Grafana cleared the alert after four minutes of firing.",
          ],
        ].map(([time, state, value, color, reason]) => (
          <li
            key={state}
            className="relative ml-1 border-l pb-4 pl-5 last:border-transparent last:pb-0"
          >
            <span
              className={
                color +
                " absolute top-1.5 -left-[5px] size-[9px] rounded-full bg-current"
              }
            />
            <div className="flex flex-wrap gap-x-4">
              <time>{time}</time>
              <strong className={color}>{state}</strong>
              <span className="ml-auto">{value} ms</span>
            </div>
            <p>{reason}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Architecture() {
  return (
    <>
      <header className="row border-b pb-5">
        <div>
          <h1>Architecture</h1>
          <p>TradePulse · From order submission to incident recovery</p>
        </div>
        <div className="print:hidden">
          <Print />
        </div>
      </header>
      <div className="grid items-start gap-7 pt-3 xl:grid-cols-[minmax(0,1fr)_210px] xl:gap-12 print:block">
        <Contents entries={Object.entries(chapters)} />
        <article className="min-w-0 text-[15px] [&>section:not(#evidence)]:max-w-[84ch] print:[&>section:not(#evidence)]:max-w-none leading-7 [&_p]:text-[15px] [&_p]:leading-6 [&_strong]:font-semibold print:max-w-none print:text-black print:[&_p]:text-sm">
          <Chapter id="overview">
            <div className="text-lg leading-7">
              Orders were still arriving at a steady pace. Why were traders
              waiting longer for their first fill?
            </div>
            <p>
              I built TradePulse to investigate that question with 10,000
              simulated orders. I introduced a delay, followed one order through
              both of its trades, then replayed the delay to check that Grafana
              could detect it and notify the team.
            </p>
            <p>
              The orders and exchange are simulated. Grafana evaluated a real
              rule and delivered real notifications to test destinations.
            </p>
            <div className="flex flex-wrap gap-x-6 text-sm print:hidden">
              <a className="link" href="#evidence">
                Jump to Run 2 evidence ↓
              </a>
              <Link className="link" href="/orders/O-1042">
                Inspect order O-1042 →
              </Link>
            </div>
          </Chapter>
          <Chapter id="system">
            <Flow />
            <p>
              Next.js and Grafana read the same trading events from Neon.
              Grafana checks the alert rule even when the dashboard is closed.
              When the alert fires or clears, Grafana sends Slack and email
              notifications and calls the Next.js webhook. TradePulse verifies
              the signature and records the event in Neon.
            </p>
          </Chapter>
          <Chapter id="stack">
            <dl className="divide-y">
              {[
                [
                  "Python",
                  "Generates repeatable orders and exchange records. A separate ledger checks the calculations before replay.",
                ],
                [
                  "Neon PostgreSQL",
                  "Joins orders to executions and calculates rolling metrics in SQL. Separate database roles limit what the app and Grafana can read.",
                ],
                [
                  "Next.js and TypeScript",
                  "Serve the investigation pages and API routes on Vercel. Database credentials stay on the server.",
                ],
                [
                  "Grafana Cloud",
                  "Hosts the four dashboards, evaluates the rule and sends notifications. TradePulse links directly to each dashboard.",
                ],
              ].map(([name, why]) => (
                <div
                  key={name}
                  className="grid gap-1 py-3 sm:grid-cols-[11rem_1fr]"
                >
                  <dt className="font-semibold">{name}</dt>
                  <dd>{why}</dd>
                </div>
              ))}
            </dl>
          </Chapter>
          <Chapter id="simulation">
            <p>
              SIM-01 covers 10:00–11:00 IST on 24 Dec 2026. The simulator
              delayed first fills from 10:32 to 10:36. A fill is the part of an
              order that actually trades.
            </p>
            <div className="break-inside-avoid rounded-xl border p-4">
              <Link href="/orders/O-1042" className="link">
                O-1042 · RELIANCE
              </Link>
              <ol className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  ["Submitted", "100 shares requested"],
                  ["+48.6 ms", "40 shares filled"],
                  ["+62 ms", "60 more shares filled"],
                ].map(([t, label]) => (
                  <li className="border-l-2 pl-3" key={t}>
                    <strong>{t}</strong>
                    <p>{label}</p>
                  </li>
                ))}
              </ol>
            </div>
            <p>
              Both times start at submission. The order contributes one
              first-fill sample of 48.6 ms and two execution records.
            </p>
            <p>
              In{" "}
              <Link className="link" href="/simulation">
                Simulation Lab
              </Link>
              , compare a normal session with eight scenarios. Try slow fills or
              a severe delay, then explore a rejection spike, stale quotes,
              duplicate executions, a quantity mismatch, a loss threshold or a
              volume spike. These browser replays send no notifications.
            </p>
          </Chapter>
          <Chapter id="monitoring">
            <p>
              Start with throughput, the number of orders per second. Then
              compare P50, the median wait, with P99, the wait at or below which
              99% of first fills occurred. Even with steady throughput, P99 rose
              from under 4 ms to about 49 ms.
            </p>
            <Capture
              file="latency"
              title="Grafana · First-fill latency and throughput"
              caption="SIM-01 on 24 Dec. The latency spike crosses the red 40 ms line while first-fill volume stays steady."
              width={2864}
              height={1446}
            />
            <div className="divide-y">
              {dashboards.map(([key, name, description]) => (
                <a
                  href={grafana[key]}
                  target="_blank"
                  rel="noreferrer"
                  key={key}
                  className="group block py-3"
                >
                  <strong className="inline-flex items-center gap-2 group-hover:underline">
                    {name}
                    <ArrowUpRight size={15} />
                  </strong>
                  <p>{description}</p>
                </a>
              ))}
            </div>
          </Chapter>
          <Chapter id="alert">
            <h3 className="font-semibold">LAT-01 · Severe first-fill delay</h3>
            <p>
              For this test, an authenticated operator replayed eight minutes of
              SIM-01, from 10:31 to 10:39. The Grafana rule reads the run ID and
              P99 from the PostgreSQL view{" "}
              <code className="break-all text-sm">
                tradepulse.operator_signal
              </code>
              .
            </p>
            <ol className="list-decimal space-y-2 pl-5 marker:text-muted-foreground">
              <li>
                Every 30 seconds, check the last 60 seconds of first fills
                across all symbols. Require at least 30 samples so a handful of
                trades cannot trigger the rule.
              </li>
              <li>
                Enter <strong>Pending</strong> when P99 exceeds 40 ms. Fire only
                if it stays above that threshold for one minute. A brief spike
                can clear during this wait.
              </li>
              <li>
                Return to <strong>Normal</strong> on the first valid check at or
                below 40 ms. Slow fills can stay in the rolling window for a
                minute after the delay ends.
              </li>
            </ol>
            <p>
              The operator test is complete. Rule evaluation is paused between
              demonstrations to avoid repeated database queries.
            </p>
          </Chapter>
          <Chapter id="evidence">
            <History />
            <p>
              Both Slack and Gmail received the firing and recovery messages for
              Run 2. In these screenshots, A is P99 in milliseconds. C is the
              threshold result, with 1 for above 40 ms and 0 for clear.
            </p>
            <div className="grid items-start gap-4 md:grid-cols-2 print:block">
              {(
                [
                  ["slack-firing", "Slack · Firing", 2086, 478],
                  ["slack-resolved", "Slack · Resolved", 2082, 428],
                  ["email-firing", "Gmail · Firing", 2456, 1324],
                  ["email-resolved", "Gmail · Resolved", 2462, 1338],
                ] as const
              ).map(([file, title, width, height]) => (
                <Capture
                  key={file}
                  file={file}
                  title={title}
                  width={width}
                  height={height}
                  caption={
                    file.endsWith("firing")
                      ? "Run 2 · First-fill P99 reached 48.72 ms."
                      : "Run 2 · First-fill P99 returned to 3.79 ms."
                  }
                />
              ))}
            </div>
            <h3 className="font-semibold">
              How the backend confirmed recovery
            </h3>
            <p>
              The webhook endpoint checks the HMAC signature and timestamp
              before accepting a message. The database ignores duplicate events.
              Both test runs show two events each, one firing and one recovery,
              with a final status of resolved.
            </p>
            <Capture
              file="webhooks"
              title="Terminal · Both monitored runs"
              caption="The terminal uses UTC. For Run 2, 07:16:30 and 07:20:30 UTC match the Grafana event times above. Each timestamp marks a state change."
              width={2630}
              height={588}
            />
          </Chapter>
          <Chapter id="closing">
            <p>
              Of 10,000 submitted orders, 9,679 filled completely, 50 were
              rejected and 271 were cancelled. That gives a 96.79% fill rate.
              One order can trade several times, so the session produced 11,078
              executions.
            </p>
            <p>
              <Link href="/reconciliation" className="link">
                Reconciliation
              </Link>{" "}
              matched 11,077 executions against the simulated exchange. For
              order O-7501, execution E-07501-1 showed 100 shares internally and
              80 at the venue. The 20-share difference remains open even though
              the latency alert cleared.
            </p>
            <p>
              The ledger uses weighted-average cost and values open positions at
              closing midpoints. Gross profit and loss (P&amp;L) was
              −₹16,477.50. Subtracting ₹5,825.80 in fees once gives{" "}
              <strong>−₹22,303.30 net</strong>. The{" "}
              <Link className="link" href="/reports">
                closing report
              </Link>{" "}
              includes the discrepancy and supports CSV and PDF export.
            </p>
          </Chapter>
          <Chapter id="tests">
            <p>
              <strong>43 automated tests passed.</strong> I ran{" "}
              <code className="text-sm">npm test</code> for the 38 application
              tests and <code className="text-sm">npm run test:simulator</code>{" "}
              for the five Python tests.
            </p>
            <p>
              I checked delivery separately. For{" "}
              <a className="link" href="#evidence">
                Run 2
              </a>
              , I compared Grafana History with the Slack and Gmail messages and
              the events returned by{" "}
              <code className="text-sm">npm run monitor -- status</code>.
            </p>
            <TestResults />
          </Chapter>
          <Chapter id="limits">
            <p>
              Repeatable data makes it possible to investigate the same order
              twice. The measured delays come from the simulation. They cannot
              predict live broker latency or strategy performance.
            </p>
            <p>
              Only the severe first-fill rule has been tested with external
              notifications. A live deployment would need continuous monitoring,
              a separate check for missing data and a named person responsible
              for each escalation.
            </p>
            <a href="#overview" className="link print:hidden">
              Back to overview ↑
            </a>
          </Chapter>
        </article>
      </div>
    </>
  );
}
