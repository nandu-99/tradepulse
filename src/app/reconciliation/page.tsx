import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import Link from "next/link";
import { Panel, Status } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import {
  Grid,
  Stats,
  Header,
  Export,
  Unknown,
  review,
  type Query,
} from "@/components/review";
import { amount, clock } from "@/lib/session";
export default async function Page(props: Query) {
  const result = await review(props);
  if (!result) return <Unknown />;
  const { q, r } = result,
    { id, issues } = r;
  const flags = [
    "All",
    "Quantity",
    "Price",
    "Internal only",
    "Exchange only",
    "Duplicate",
  ];
  const current = flags.find((f) => f === q.type) ?? "All";
  const list = (f: string) =>
    issues.filter((i) => f === "All" || i.flags.includes(f));
  return (
    <>
      <Header r={r} title="Reconciliation">
        <Export r={r} comparison />
      </Header>
      <Stats
        values={[
          ["Matched", r.matched],
          ["Open discrepancies", issues.length],
          ["Internal only", list("Internal only").length],
          ["Exchange only", list("Exchange only").length],
        ]}
      />
      <Panel>
        <h2>Compare execution records</h2>
        <p>
          We compare each execution ID within the session and simulated venue.
          Only unique internal fills count toward P&L. The export includes all
          discrepancies.
        </p>
        <ButtonGroup
          aria-label="Discrepancy type"
          className="switch flex-wrap self-start"
        >
          {flags.map((f) => (
            <Button asChild variant="ghost" size="sm" key={f}>
              <Link
                href={`?session=${id}&type=${encodeURIComponent(f)}`}
                aria-current={current === f ? "page" : undefined}
              >
                {f} · {list(f).length}
              </Link>
            </Button>
          ))}
        </ButtonGroup>
        {!list(current).length && <p>No discrepancies for this selection.</p>}
        {list(current).map((i) => {
          const rows = [...(i.records ?? []), i.exchange].flatMap((x, n) =>
            x
              ? [
                  [
                    n === (i.records?.length ?? 0) ? "Exchange" : "Internal",
                    id === "SIM-01" ? (
                      <Link
                        key={x.order}
                        className="link"
                        href={"/orders/" + x.order}
                      >
                        {x.order}
                      </Link>
                    ) : (
                      x.order
                    ),
                    clock(x.at + (id === "SIM-01" ? 0 : 1860000000), true),
                    x.qty,
                    amount(x.price),
                    amount(x.fee),
                  ],
                ]
              : [],
          );
          return (
            <section
              id={
                id === "SIM-01" && i.execution_id === "E-07501-1"
                  ? "closing-mismatch"
                  : undefined
              }
              className="space-y-3 border-t pt-4"
              key={i.execution_id}
            >
              <div className="row">
                <strong>
                  {i.venue} · {i.execution_id}
                </strong>
                <Badge variant="outline" className="tone amber">
                  {i.flags.join(" + ")}
                </Badge>
              </div>
              {r.acknowledged.some(
                (row) =>
                  row.venue === i.venue && row.execution_id === i.execution_id,
              ) && (
                <div className="flex flex-wrap gap-2 items-center">
                  <Status value="Acknowledged" />
                  <p>
                    The operator reviewed this discrepancy. It remains open.
                  </p>
                </div>
              )}
              <Grid
                columns={[
                  "Source",
                  "Order",
                  "Time IST",
                  "Shares",
                  "Price",
                  "Fee",
                ]}
                rows={rows}
              />
              {i.exchange && i.records && i.flags.includes("Quantity") && (
                <p>
                  Internal quantity is{" "}
                  {Math.abs(i.records[0].qty - i.exchange.qty)} shares{" "}
                  {i.records[0].qty > i.exchange.qty ? "higher" : "lower"} than
                  the exchange quantity.
                </p>
              )}
            </section>
          );
        })}
      </Panel>
    </>
  );
}
