import { ButtonGroup } from "@/components/ui/button-group";
import Link from "next/link";
import { Activity, ArrowUpRight, Radio, Layers, Wallet } from "lucide-react";
import { Title, Panel, Status } from "./common";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { Performance } from "./chart";
import { AutoRefresh } from "./auto-refresh";
import { grafana } from "@/lib/grafana";
import { clock, ms, transitions } from "@/lib/session";
import type { overview } from "@/services/dashboard";

const count = (n: number) => n.toLocaleString("en-US");
const cards = [
  {
    key: "operations",
    title: "Trading Operations",
    icon: Layers,
    bg: "#111",
    description:
      "See how many orders were filled, cancelled or rejected, and check the latest trades.",
  },
  {
    key: "performance",
    title: "Execution Performance",
    icon: Activity,
    bg: "#5035f9",
    description:
      "Find delays between placing an order and its first trade. Look for the spike at 10:32 IST.",
  },
  {
    key: "analytics",
    title: "Post-trade Analytics",
    icon: Wallet,
    bg: "#e99c00",
    description:
      "Compare profit, loss and fees across stocks and trading strategies.",
  },
  {
    key: "replay",
    title: "Shared Replay",
    icon: Radio,
    bg: "#0093b3",
    description:
      "Watch orders and execution times change as the simulated session runs again.",
  },
] as const;
function Distribution({
  groups,
  total,
}: {
  groups: { name: string; n: number; color: string }[];
  total: number;
}) {
  return (
    <Panel>
      <h2>Order distribution</h2>
      <div className="flex flex-wrap items-center justify-around gap-4">
        <svg viewBox="0 0 120 120" className="w-32" aria-hidden="true">
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke="var(--line)"
            strokeWidth="11"
          />
          {groups.map((g, i) => {
            const start = total
              ? (groups.slice(0, i).reduce((sum, item) => sum + item.n, 0) *
                  100) /
                total
              : 0;
            const size = total ? (g.n * 100) / total : 0;

            return size > 0 ? (
              <circle
                key={g.name}
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke={g.color}
                strokeWidth="11"
                pathLength="100"
                transform="rotate(-90 60 60)"
                strokeDasharray={
                  Math.max(size - Math.min(0.35, size * 0.1), 0) + " 100"
                }
                strokeDashoffset={-start}
              />
            ) : null;
          })}
          <text
            x="60"
            y="56"
            textAnchor="middle"
            fill="var(--muted)"
            fontSize="11"
          >
            Orders
          </text>
          <text
            x="60"
            y="74"
            textAnchor="middle"
            fill="currentColor"
            fontSize="16"
            fontWeight="600"
          >
            {count(total)}
          </text>
        </svg>
        <div className="min-w-40 flex-1 space-y-2 text-sm">
          {groups.map((g) => (
            <div key={g.name} className="row">
              <span className="flex items-center gap-2">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: g.color }}
                />
                {g.name}
              </span>
              <strong>{count(g.n)}</strong>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
type Props = Awaited<ReturnType<typeof overview>> & { live: boolean };
export function Dashboard({
  metrics: m,
  points,
  recent,
  live,
  observedAt,
}: Props) {
  const observed = new Date(observedAt).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
  });
  const link = live ? "?cut=" + m.cursor_us : "";
  const groups = [
    { name: "Filled", n: m.filled, color: "#00ac60" },
    {
      name: "Cancelled",
      n: m.submitted - m.filled - m.rejected - m.partial - m.pending,
      color: "#2978ed",
    },
    { name: "Rejected", n: m.rejected, color: "#ed5966" },
    { name: "Partial", n: m.partial, color: "#8957ff" },
    { name: "Awaiting first fill", n: m.pending, color: "#efa800" },
  ];
  const events = transitions(points);
  const last = events.at(-1);
  return (
    <>
      <Title
        title="Trading overview"
        subtitle={`Simulation SIM-01 · 24 Dec 2026 · 10:00 - ${clock(m.cursor_us)} IST · Refreshed ${observed} IST`}
      >
        {live && <AutoRefresh observed={observedAt} />}
        <Button asChild variant="outline">
          <Link href="/reports">Session report</Link>
        </Button>
      </Title>
      <section aria-labelledby="grafana-heading" className="space-y-2">
        <div className="row">
          <h2 id="grafana-heading">Grafana dashboards</h2>
          <p>Each dashboard opens in a new tab.</p>
        </div>
        <div
          id="session-summary"
          className="frame grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4"
        >
          {cards.map(({ key, title, icon: Icon, bg, description }) => (
            <a
              key={key}
              id={"grafana-" + key}
              href={grafana[key]}
              target="_blank"
              rel="noreferrer"
              className="group min-w-0 rounded-xl"
            >
              <Card className="h-full gap-3 p-4 transition-[background-color,border-color,box-shadow] group-hover:border-foreground/20 group-hover:bg-muted/50 group-hover:shadow-sm group-focus-visible:border-foreground/30">
                <div className="flex items-center gap-2.5">
                  <span
                    className="icon-tile shrink-0"
                    style={{ backgroundColor: bg }}
                  >
                    <Icon size={18} />
                  </span>
                  <h3 className="text-sm font-semibold leading-snug">
                    {title}
                  </h3>
                  <ArrowUpRight
                    aria-hidden="true"
                    size={16}
                    className="ml-auto shrink-0 text-muted-foreground group-hover:text-foreground"
                  />
                </div>
                <p className="leading-relaxed">{description}</p>
                <span className="mt-auto text-xs font-medium text-muted-foreground">
                  {key === "replay"
                    ? "Updates every 30 seconds"
                    : "Completed session"}
                </span>
                <span className="sr-only">Opens Grafana in a new tab</span>
              </Card>
            </a>
          ))}
        </div>
      </section>
      <div className="row">
        <h2>Session activity</h2>
        <ButtonGroup aria-label="Session activity" className="switch">
          <Button asChild variant="ghost" size="sm">
            <Link href="/" aria-current={!live ? "page" : undefined}>
              Full session
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link href="/?live=1" aria-current={live ? "page" : undefined}>
              Shared replay
            </Link>
          </Button>
        </ButtonGroup>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <Panel>
          <Performance points={points} />
          <div className="row mt-auto border-t pt-4">
            <div>
              <h2>Severe first-fill delay</h2>
              <p>LAT-01 · Full session · 10:32 - 10:37 IST</p>
            </div>
            <Button asChild>
              <Link href="/incidents?incident=LAT-01">
                Review incident
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </Panel>
        <div className="grid min-w-0 gap-4">
          <Distribution groups={groups} total={m.submitted} />
          <Panel>
            <div className="row">
              <h2>Awaiting first fill</h2>
              <strong className="text-xl">{count(m.pending)}</strong>
            </div>
            <div className="row border-t pt-3">
              <div>
                <p>Pending age · P95</p>
                <strong>{ms(m.pending_p95_us)}</strong>
              </div>
              <div>
                <p>Oldest pending</p>
                <strong>{ms(m.pending_max_us)}</strong>
              </div>
            </div>
          </Panel>
        </div>
      </div>
      <Panel>
        <div className="row">
          <h2>Incident activity</h2>
          <Link href="/incidents" className="link">
            All incidents
          </Link>
        </div>
        {last ? (
          <div className="row">
            <div>
              <strong>LAT-01 · Severe first-fill delay</strong>
              <p>
                {clock(last.t)} IST · P99 {last.value.toFixed(2)} ms
              </p>
            </div>
            <Status value={last.state} />
          </div>
        ) : (
          <p>No alerts observed so far.</p>
        )}
      </Panel>
      <Panel>
        <div className="row">
          <h2>Recent orders</h2>
          <Link className="link" href={"/orders" + link}>
            View all orders
          </Link>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              {[
                "Order",
                "Time (IST)",
                "Symbol",
                "Strategy",
                "Side",
                "Filled / ordered",
                "First fill",
                "Status",
              ].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {recent.map((o) => (
              <TableRow key={o.id}>
                <TableCell>
                  <Link className="link" href={"/orders/" + o.id + link}>
                    {o.id}
                  </Link>
                </TableCell>
                <TableCell>{clock(o.at)}</TableCell>
                <TableCell>{o.symbol}</TableCell>
                <TableCell>{o.strategy}</TableCell>
                <TableCell className="capitalize">{o.side}</TableCell>
                <TableCell>
                  {o.filled} / {o.qty}
                </TableCell>
                <TableCell>{ms(o.delay)}</TableCell>
                <TableCell>
                  <Status value={o.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!recent.length && <p>No orders submitted yet.</p>}
      </Panel>
    </>
  );
}
