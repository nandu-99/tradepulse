import Link from "next/link";
import { Panel, Title, Status } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/form-select";
import { clock } from "@/lib/session";
import { history, signalValue } from "@/lib/incidents";
import { presets } from "@/lib/scenarios";
import { labSeries } from "@/services/dashboard";

export async function History({
  severity,
  status,
}: {
  severity: string;
  status: string;
}) {
  const entries = history(await labSeries(), severity, status);
  return (
    <>
      <Title
        title="Incident history"
        subtitle="Simulation · 24 Dec 2026 · All times in IST"
      >
        <Button asChild>
          <Link href="/incidents?incident=LAT-01">Investigate LAT-01</Link>
        </Button>
      </Title>
      <Panel>
        <div className="row">
          <h2>Simulated incidents · {entries.length}</h2>
          <form
            key={severity + ":" + status}
            className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:w-auto sm:flex-wrap"
            action="/incidents"
          >
            <FormSelect
              className="w-full gap-1 px-2 text-xs sm:w-fit sm:px-3 sm:text-sm"
              label="Severity"
              name="severity"
              defaultValue={severity}
              options={[
                ["", "All severities"],
                ["Critical", "Critical"],
                ["Warning", "Warning"],
              ]}
            />
            <FormSelect
              className="w-full gap-1 px-2 text-xs sm:w-fit sm:px-3 sm:text-sm"
              label="Status"
              name="status"
              defaultValue={status}
              options={[
                ["", "All statuses"],
                ["Firing", "Firing"],
                ["Resolved", "Resolved"],
              ]}
            />
            <Button
              className={severity || status ? "" : "col-span-2"}
              type="submit"
            >
              Apply
            </Button>
            {(severity || status) && (
              <Link className="link justify-self-center" href="/incidents">
                Clear filters
              </Link>
            )}
          </form>
        </div>
        <p>
          Each row shows a separate replay. Status reflects the end of that
          replay. Only LAT-01 was also tested with real Slack and email
          delivery.
        </p>
        {!entries.length && (
          <p role="status">No incidents match these filters.</p>
        )}
        {entries.map(({ key, level, state, events, firing }) => {
          const [title, metric, , limit, wait] = presets[key];
          return (
            <section key={key} className="border-t pt-4 space-y-2">
              <div className="row">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">
                    {key === "severe"
                      ? "LAT-01 · Severe first-fill delay"
                      : title}
                  </h3>
                  <span className={level === "Critical" ? "red" : "amber"}>
                    {level}
                  </span>
                  <Status value={state} />
                </div>
                <div className="flex gap-4">
                  {key === "severe" && (
                    <Link className="link" href="/incidents?incident=LAT-01">
                      View evidence
                    </Link>
                  )}
                  <Link className="link" href={"/simulation?scenario=" + key}>
                    Replay
                  </Link>
                </div>
              </div>
              <p>
                {metric} reached{" "}
                <strong className="text-foreground">
                  {signalValue(key, firing.value)}
                </strong>{" "}
                at {clock(firing.t)} · Rule triggers{" "}
                {key === "loss" ? "below" : "above"} {signalValue(key, limit)}
                {wait ? " for one minute" : ""}
              </p>
              <ol className="flex flex-wrap gap-x-5 gap-y-1 text-sm tabular-nums">
                {events.map((e) => (
                  <li key={e.t}>
                    {e.state} · {clock(e.t)}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </Panel>
    </>
  );
}
