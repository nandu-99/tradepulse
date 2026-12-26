import { afterEach, expect, test, vi } from "vitest";
import { alerts, type Preset } from "../src/lib/scenarios";
import lab from "../src/services/lab.json";
import reports from "../src/services/reports.json";
import { GET } from "../src/app/api/reports/csv/route";
import { report, session, csv } from "../src/services/report";
const execute = vi.hoisted(() => vi.fn());
vi.mock("../src/db/client", () => ({ database: () => ({ execute }) }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  execute.mockReset();
});
for (const key of Object.keys(lab) as Preset[]) {
  test(key + " produces expected alert transitions", () => {
    const states = alerts(key, lab[key]).map((e) => e.state);
    expect(states).toEqual(
      key === "baseline"
        ? []
        : ["duplicate", "mismatch", "loss"].includes(key)
          ? ["Firing"]
          : ["slow", "severe", "volume"].includes(key)
            ? ["Pending", "Firing", "Resolved"]
            : ["Firing", "Resolved"],
    );
  });
}
test("Closing books agree with the equity curve, including the duplicate", () => {
  for (const r of Object.values(reports)) {
    expect(
      r.books.reduce((n, b) => n + b.realized + b.unrealized - b.fees, 0),
    ).toBeCloseTo(r.curve.at(-1)!.net, 2);
  }
  expect(reports.duplicate.books).toEqual(reports.baseline.books);
  expect(reports.mismatch.issues.flatMap((x) => x.flags)).toEqual([
    "Quantity",
    "Price",
    "Internal only",
    "Exchange only",
  ]);
  expect(reports["SIM-01"].issues[0].records[0].qty).toBe(100);
  expect(reports["SIM-01"].issues[0].exchange.qty).toBe(80);
});
const m = {
  submitted: 10000,
  filled: 9680,
  rejected: 50,
  pending: 0,
  partial: 0,
  fill_rate: 96.8,
  first_fill_us: [2100, 47000, 48000],
  first_fill_samples: 9800,
  slippage_bps: 0.2,
  valuation: {
    net: -22303.3,
    fees: 6000,
    drawdown: 23000,
    realized: -16303.3,
    unrealized: 0,
  },
};
test("SQL report and export preserve both sides", async () => {
  execute
    .mockResolvedValueOnce({ rows: [{ m, installed: true }] })
    .mockResolvedValueOnce({ rows: [{ details: reports["SIM-01"] }] });
  const r = await report("SIM-01");
  expect(csv(r)).toContain('"Net P&L (INR)","-22303.30"');
  expect(csv(r, true)).toContain('"Internal","O-7501"');
  expect(csv(r, true)).toContain('"Exchange","O-7501"');
});
test("No exports for invalid sessions or out-of-sync valuations", async () => {
  expect(session("__proto__")).toBeNull();
  expect(
    (await GET(new Request("https://example.org/?session=operator"))).status,
  ).toBe(400);
  expect(execute).not.toHaveBeenCalled();
  execute.mockResolvedValue({ rows: [{ m: { ...m, valuation: { net: 7 } } }] });
  expect((await GET(new Request("https://example.org/"))).status).toBe(503);
});
test("session summary downloads as CSV without sending notifications", async () => {
  execute.mockResolvedValue({ rows: [{ m }] });
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const response = await GET(
    new Request("https://example.org/?session=SIM-01"),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("content-disposition")).toContain(
    "Simulation-SIM-01-report.csv",
  );
  expect(await response.text()).toContain('"Net P&L (INR)","-22303.30"');
  expect(send).not.toHaveBeenCalled();
});
test("operator acknowledgement preserves the open discrepancy and totals", async () => {
  const reviewed = { venue: "SIMEX", execution_id: "E-07501-1" };
  execute
    .mockResolvedValueOnce({ rows: [{ m, reviews: true }] })
    .mockResolvedValueOnce({ rows: [reviewed] });
  const r = await report("SIM-01");
  expect(r.acknowledged).toEqual([reviewed]);
  expect(r.issues).toEqual(reports["SIM-01"].issues);
  expect(csv(r)).toContain('"Open discrepancies","1"');
});
