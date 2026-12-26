import { Title, Panel } from "./common";
import { FormSelect } from "./form-select";
import { Button } from "./ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
import { report, session, sessions, type Report } from "@/services/report";
import { grafana } from "@/lib/grafana";
import { Download } from "lucide-react";
import Link from "next/link";
export type Query = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export async function review({ searchParams }: Query) {
  const q = await searchParams,
    id = session(q.session);
  return id ? { r: await report(id), q } : null;
}
export function Unknown() {
  return (
    <Panel>
      <h1>Unknown simulation</h1>
      <Link className="link" href="?session=SIM-01">
        Open the reference session
      </Link>
    </Panel>
  );
}
export function Header({
  r,
  title,
  children,
}: {
  r: Report;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      <Title
        title={title}
        subtitle={`Simulation · ${r.id} · 24 Dec 2026 · ${r.range} IST · Completed`}
      >
        <div
          id={
            title === "Reports" && r.id === "SIM-01"
              ? "report-actions"
              : undefined
          }
          className="flex flex-wrap gap-2 print:hidden"
        >
          {children}
        </div>
      </Title>
      <div className="row print:hidden">
        <form className="flex flex-wrap gap-2" key={r.id}>
          {title === "Reports" && (
            <label
              htmlFor="review-session"
              className="self-center text-sm font-medium"
            >
              Session
            </label>
          )}
          <FormSelect
            name="session"
            id="review-session"
            label="Completed session"
            options={Object.entries(sessions)}
            defaultValue={r.id}
            className="w-60 max-w-full"
          />
          <Button variant="outline">Apply</Button>
        </form>
        {title !== "Reports" && (
          <div className="flex flex-wrap gap-4">
            {r.id === "SIM-01" && (
              <a
                href={grafana.analytics}
                className="link"
                target="_blank"
                rel="noreferrer"
              >
                Post-trade Analytics ↗
              </a>
            )}
            {["Reconciliation", "Reports"]
              .filter((x) => x !== title)
              .map((x) => (
                <Link
                  className="link"
                  key={x}
                  href={"/" + x.toLowerCase() + "?session=" + r.id}
                >
                  {x}
                </Link>
              ))}
          </div>
        )}
      </div>
    </>
  );
}
export function Export({
  r,
  comparison = false,
}: {
  r: Report;
  comparison?: boolean;
}) {
  return (
    <Button asChild>
      <a
        href={`/api/reports/csv?session=${r.id}&kind=${comparison ? "comparison" : "report"}`}
      >
        <Download />
        {comparison ? "Export discrepancies" : "Download CSV"}
      </a>
    </Button>
  );
}
export function Stats({ values }: { values: [string, string | number][] }) {
  return (
    <div className="frame grid grid-cols-2 gap-1 xl:grid-cols-4">
      {values.map(([label, value]) => (
        <div className="rounded-xl border bg-card p-4 shadow-xs" key={label}>
          <p>{label}</p>
          <strong className="mt-2 block break-words text-lg tracking-tight sm:text-xl">
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </strong>
        </div>
      ))}
    </div>
  );
}
export function Grid({
  columns,
  rows,
}: {
  columns: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c}>{c}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={i}>
            {row.map((x, j) => (
              <TableCell className="tabular-nums" key={j}>
                {x}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
