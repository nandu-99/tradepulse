import Link from "next/link";
import { notFound } from "next/navigation";
import { orders, firstExecution } from "@/services/dashboard";
import { affected, amount, clock, ms } from "@/lib/session";
import { query, cutoff, type Params } from "@/lib/order-search";
import { Panel, Title, Status } from "@/components/common";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  const { id } = await params,
    q = query(await searchParams);
  const o = (await orders(cutoff(q))).find((row) => row.id === id);
  if (!o) notFound();
  const first = await firstExecution(o);
  const events = [
    {
      name: "Submitted",
      at: o.at,
      detail: o.qty + " shares at limit " + amount(o.limit / 100),
    },
  ];
  if (o.ack !== null)
    events.push({ name: "Acknowledged", at: o.at + o.ack, detail: ms(o.ack) });
  if (first && o.delay !== null) {
    events.push({
      name: first.qty === o.qty ? "Filled" : "Partial fill",
      at: o.at + o.delay,
      detail: first.qty + " shares at " + amount(first.price / 100),
    });
    const rest = o.filled - first.qty;
    if (rest && o.done !== null)
      events.push({
        name: "Filled",
        at: o.at + o.done,
        detail:
          rest +
          " shares at " +
          amount((o.price! * o.filled - first.price * first.qty) / rest / 100),
      });
  }
  return (
    <>
      <Link className="link" href={"/orders?" + q}>
        Back to orders
      </Link>
      <Title
        title={o.id + " · " + o.symbol}
        subtitle={`SIM-01 · 24 Dec 2026 · ${o.strategy} · ${o.side} ${o.qty} shares`}
      >
        <Status value={o.status} />
      </Title>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel>
          <h2>Execution details</h2>
          <dl className="divide-y">
            {[
              ["Limit price", amount(o.limit / 100)],
              ["Shares filled / ordered", o.filled + " / " + o.qty],
              [
                "Average execution price",
                o.price === null ? "N/A" : amount(o.price / 100),
              ],
              ["Fees", amount(o.filled / 100)],
              ["Time to first fill", ms(o.delay)],
              ["Time to full fill", ms(o.done)],
            ].map(([k, v]) => (
              <div className="row py-3" key={k}>
                <dt className="text-muted-foreground">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {affected(o) && (
            <Link className="link" href="/incidents?incident=LAT-01">
              View delay incident LAT-01
            </Link>
          )}
        </Panel>
        <Panel
          id={o.id === "O-1042" && o.done !== null ? "order-events" : undefined}
        >
          {o.id === "O-7501" && o.done !== null && (
            <Link href="/reconciliation" className="link">
              Review closing quantity discrepancy
            </Link>
          )}
          <h2>Order timeline · IST</h2>
          <ol className="ml-2 border-l">
            {events.map((e) => (
              <li key={e.name} className="relative pb-7 pl-5">
                <span className="absolute top-1.5 -left-1.5 size-3 rounded-full bg-emerald-500 ring-4 ring-card" />
                <div className="row">
                  <strong>{e.name}</strong>
                  <small>{clock(e.at, true)}</small>
                </div>
                <p>{e.detail}</p>
              </li>
            ))}
          </ol>
          {affected(o) && (
            <Link className="link" href="/simulation">
              Replay the delay in Simulation Lab
            </Link>
          )}
          {["rejected", "cancelled"].includes(o.status) && (
            <p>
              Final state · {o.status} {o.reason?.replaceAll("_", " ")}
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
