import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Scale,
  Timer,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Header,
  Export,
  Unknown,
  review,
  type Query,
} from "@/components/review";
import { Print } from "@/components/review-controls";
import { amount } from "@/lib/session";
import { grafana } from "@/lib/grafana";

const count = (n: number) => n.toLocaleString("en-IN");
const tone = (n: number) => (n < 0 ? "red" : n > 0 ? "green" : "");
function Section({
  title,
  icon: Icon,
  rows,
  children,
}: {
  title: string;
  icon: LucideIcon;
  rows: [string, React.ReactNode][];
  children?: React.ReactNode;
}) {
  return (
    <Card className="min-w-0 gap-0 px-4 py-1 sm:px-5">
      <div className="row border-b py-3">
        <h2 className="flex items-center gap-2">
          <Icon className="text-muted-foreground" size={17} />
          {title}
        </h2>
        {children}
      </div>
      <dl className="divide-y">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="ml-auto text-right font-medium tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default async function Page(props: Query) {
  const result = await review(props);
  if (!result) return <Unknown />;
  const { r } = result,
    { m, v, issues } = r;
  const summary = [
    ["Orders submitted", count(m.submitted), ""],
    ["Fill rate", m.fill_rate.toFixed(2) + "%", ""],
    ["Net P&L", amount(v.net), tone(v.net)],
    [
      "Open discrepancies",
      count(issues.length),
      issues.length ? "amber" : "green",
    ],
  ];
  return (
    <>
      <Header r={r} title="Reports">
        <Print />
        <Export r={r} />
      </Header>
      <article
        aria-label="Session closing report"
        className="closing-report space-y-4"
      >
        <dl className="frame grid grid-cols-2 gap-1.5 xl:grid-cols-4">
          {summary.map(([label, value, color]) => (
            <div
              key={label}
              className="min-w-0 rounded-xl border bg-card p-3 shadow-xs sm:p-5"
            >
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd
                className={
                  "mt-1 break-words text-lg font-semibold tracking-tight tabular-nums sm:text-2xl " +
                  color
                }
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <div className="grid gap-4 md:grid-cols-2">
          <Section
            title="Order activity"
            icon={ClipboardList}
            rows={[
              ["Fully filled", count(m.filled)],
              ["Partially filled", count(m.partial)],
              ["Awaiting first fill", count(m.pending)],
              ["Cancelled", count(r.cancelled)],
              ["Rejected", count(m.rejected)],
              ["Total executions", count(r.executions)],
            ]}
          />
          <Section
            title="Profit and loss"
            icon={Wallet}
            rows={[
              ["Realized P&L", amount(v.realized)],
              ["Unrealized P&L", amount(v.unrealized)],
              ["Gross P&L", amount(r.gross)],
              ["Fees", amount(v.fees)],
              ["Maximum drawdown", amount(v.drawdown)],
              [
                "Loss limit",
                <Badge
                  key="limit"
                  variant="outline"
                  className={
                    "tone " + (r.lossLimit === "Clear" ? "green" : "red")
                  }
                >
                  {r.lossLimit}
                </Badge>,
              ],
            ]}
          >
            {r.id === "SIM-01" && (
              <a
                className="link inline-flex items-center gap-1 text-xs print:hidden"
                href={grafana.analytics}
                target="_blank"
                rel="noreferrer"
              >
                Post-trade Analytics
                <ArrowUpRight size={14} />
              </a>
            )}
          </Section>
          <Section
            title="Execution quality"
            icon={Timer}
            rows={[
              ["Orders with a first fill", count(m.first_fill_samples)],
              [
                "First-fill latency · P99",
                (m.first_fill_us[2] / 1000).toFixed(3) + " ms",
              ],
              ["Slowest first fill", (r.peak / 1000).toFixed(3) + " ms"],
              ["Slippage", m.slippage_bps.toFixed(3) + " bps"],
            ]}
          />
          <Section
            title="Reconciliation"
            icon={Scale}
            rows={[
              ["Matched executions", count(r.matched)],
              ...issues.map((i): [string, string] => [
                i.execution_id,
                i.flags
                  .map((f) =>
                    ["Quantity", "Price"].includes(f) ? f + " mismatch" : f,
                  )
                  .join(", "),
              ]),
              ...(!issues.length
                ? [["Comparison", "All records match"] as [string, string]]
                : []),
            ]}
          >
            <Link
              className="link inline-flex items-center gap-1 text-xs print:hidden"
              href={"/reconciliation?session=" + r.id}
            >
              Compare records
              <ArrowRight size={14} />
            </Link>
          </Section>
        </div>
        <footer className="space-y-1">
          <p>
            Valued at {r.valuationTime} IST using simulated closing midpoints.
            Net P&amp;L includes fees.
          </p>
        </footer>
      </article>
    </>
  );
}
