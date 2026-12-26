import { grafana } from "@/lib/grafana";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Title, Panel, Status } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/form-select";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { clock, ms, end } from "@/lib/session";
import {
  columns,
  query,
  cutoff,
  search,
  type Params,
} from "@/lib/order-search";
import { orders } from "@/services/dashboard";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const q = query(await searchParams),
    cut = cutoff(q),
    data = await orders(cut);
  const { items, total, pages, page, size, sort, dir } = search(data, q);
  const incident = q.get("incident") === "LAT-01";
  function href(values: Record<string, string>) {
    const next = new URLSearchParams(q);
    for (const [k, v] of Object.entries(values)) next.set(k, v);
    return "/orders?" + next;
  }
  return (
    <>
      <Title
        title={incident ? "Affected orders" : "Orders"}
        subtitle={`SIM-01 · 24 Dec 2026 · Orders through ${clock(cut)} IST · ${total.toLocaleString("en-US")} matches`}
      >
        {incident && (
          <Link className="link" href="/incidents?incident=LAT-01">
            Back to LAT-01
          </Link>
        )}
        {cut !== end && (
          <a
            href={grafana.replay}
            target="_blank"
            rel="noreferrer"
            className="link"
          >
            Shared Replay in Grafana ↗
          </a>
        )}
      </Title>
      <Panel>
        {incident && (
          <p>
            Orders that took more than 40 ms to receive their first fill between
            10:32 and 10:36 IST.{" "}
            <Link className="link" href="/orders/O-1042?incident=LAT-01">
              Inspect O-1042
            </Link>
          </p>
        )}
        <form
          key={q.toString()}
          className="flex flex-wrap items-end gap-2"
          action="/orders"
        >
          {["cut", "incident", "sort", "dir"].map(
            (k) =>
              q.has(k) && (
                <input key={k} type="hidden" name={k} value={q.get(k)!} />
              ),
          )}
          <Input
            name="q"
            type="search"
            aria-label="Search order ID"
            defaultValue={q.get("q") ?? ""}
            placeholder="Search order ID…"
            className="w-full sm:max-w-52"
          />
          {(["symbol", "strategy", "status"] as const).map((k) => (
            <FormSelect
              key={k}
              name={k}
              label={
                { symbol: "Symbol", strategy: "Strategy", status: "Status" }[k]
              }
              className="w-full sm:w-auto sm:min-w-36"
              defaultValue={q.get(k) ?? ""}
              options={[
                [
                  "",
                  {
                    symbol: "All symbols",
                    strategy: "All strategies",
                    status: "All statuses",
                  }[k],
                ],
                ...Array.from(new Set(data.map((o) => o[k])))
                  .sort()
                  .map((v): [string, string] => [v, v]),
              ]}
            />
          ))}
          {["from", "to"].map((k) => (
            <label key={k} className="text-xs text-muted-foreground">
              {k === "from" ? "From" : "Until"} (IST)
              <Input
                type="time"
                step="1"
                min="10:00:00"
                max="11:00:00"
                name={k}
                defaultValue={q.get(k) ?? ""}
              />
            </label>
          ))}
          <FormSelect
            name="size"
            label="Rows per page"
            defaultValue={String(size)}
            options={[10, 25, 50].map((n) => [String(n), n + " rows"])}
          />
          <Button>Apply</Button>
          <Button asChild variant="outline">
            <Link
              href={
                "/orders?" +
                new URLSearchParams(
                  [...q].filter(([key]) => key === "incident" || key === "cut"),
                )
              }
            >
              Clear filters
            </Link>
          </Button>
        </form>
        <div
          id={
            incident && items.length === 1 && items[0].id === "O-1042"
              ? "affected-orders"
              : undefined
          }
          className="min-w-0"
        >
          <Table>
            <TableHeader>
              <TableRow>
                {Object.entries(columns).map(([k, label]) => {
                  const Icon =
                    k !== sort
                      ? ChevronsUpDown
                      : dir === 1
                        ? ArrowUp
                        : ArrowDown;
                  return (
                    <TableHead
                      key={k}
                      aria-sort={
                        k !== sort
                          ? "none"
                          : dir === 1
                            ? "ascending"
                            : "descending"
                      }
                    >
                      <Link
                        prefetch={false}
                        className="flex items-center gap-1"
                        href={href({
                          sort: k,
                          dir: k === sort && dir === 1 ? "desc" : "asc",
                          page: "1",
                        })}
                      >
                        {label}
                        <Icon size={14} />
                      </Link>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link
                      className="link"
                      prefetch={false}
                      href={"/orders/" + o.id + "?" + q}
                    >
                      {o.id}
                    </Link>
                  </TableCell>
                  <TableCell>{clock(o.at, true)}</TableCell>
                  <TableCell>{o.symbol}</TableCell>
                  <TableCell>{o.strategy}</TableCell>
                  <TableCell className="capitalize">{o.side}</TableCell>
                  <TableCell>
                    {o.filled} / {o.qty}
                    <Progress
                      aria-label="Quantity filled"
                      className="mt-1 h-1 w-16"
                      value={o.filled}
                      max={o.qty}
                    />
                  </TableCell>
                  <TableCell className={(o.delay ?? 0) > 40000 ? "amber" : ""}>
                    {ms(o.delay)}
                  </TableCell>
                  <TableCell>
                    <Status value={o.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!items.length && <p>No orders match these filters.</p>}
        <div className="row">
          <p>
            Page {page} of {pages}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button variant="outline" asChild>
                <Link href={href({ page: String(page - 1) })}>
                  <ChevronLeft />
                  Previous
                </Link>
              </Button>
            )}
            {page < pages && (
              <Button variant="outline" asChild>
                <Link href={href({ page: String(page + 1) })}>
                  Next
                  <ChevronRight />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </Panel>
    </>
  );
}
