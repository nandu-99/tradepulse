import { createHmac } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { POST as hook } from "../src/app/api/grafana/webhook/route";
import { POST as run } from "../src/app/api/monitored-runs/route";
import { control, record } from "../src/services/monitor";

vi.mock("../src/services/monitor");
const key = "x".repeat(64);
const alert = {
  labels: { run_key: "1", tradepulse_rule: "severe" },
  status: "firing",
  startsAt: "2026-12-24T04:33:00Z",
  values: { A: 48.5 },
};

function signed(alerts: unknown[], age = 0, secret = key) {
  vi.stubEnv("GRAFANA_WEBHOOK_SECRET", key);
  const timestamp = String(Math.floor(Date.now() / 1000) - age);
  const body = JSON.stringify({ alerts });
  const signature = createHmac("sha256", secret)
    .update(timestamp + ":" + body)
    .digest("hex");
  return new Request("https://example.org", {
    method: "POST",
    body,
    headers: {
      "x-tradepulse-timestamp": timestamp,
      "x-grafana-alerting-signature": signature,
    },
  });
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test("rejects invalid, stale and future signatures", async () => {
  for (const request of [
    signed([alert], 0, "wrong"),
    signed([alert], 301),
    signed([alert], -302),
  ]) {
    expect((await hook(request)).status).toBe(401);
  }
  expect(record).not.toHaveBeenCalled();
});
test("invalid group, data error and missing recovery time never enter history", async () => {
  for (const group of [
    [alert, alert],
    [{ ...alert, labels: { alertname: "DatasourceError" } }],
    [{ ...alert, status: "resolved" }],
  ]) {
    expect((await hook(signed(group))).status).toBe(422);
  }
  expect(record).not.toHaveBeenCalled();
});
test("accepts a signed single-run transition", async () => {
  vi.mocked(record).mockResolvedValueOnce(true);
  expect((await hook(signed([alert]))).status).toBe(204);
  expect(record).toHaveBeenCalledWith({
    run: "1",
    status: "firing",
    start: "2026-12-24T04:33:00.000Z",
    end: null,
    value: 48.5,
  });
});
test("operators require authentication and cannot choose a preset", async () => {
  vi.stubEnv("OPERATOR_TOKEN", key);
  expect(
    (await run(new Request("https://example.org?action=start"))).status,
  ).toBe(401);
  expect(
    (
      await run(
        new Request("https://example.org?action=loss", {
          headers: { authorization: "Bearer " + key },
        }),
      )
    ).status,
  ).toBe(400);
  expect(control).not.toHaveBeenCalled();
});

test("rejects oversized webhook bodies with or without a declared size", async () => {
  const large = signed([{ ...alert, description: "x".repeat(65536) }]);
  const declared = signed([alert]);
  declared.headers.set("content-length", "65537");
  for (const request of [large, declared])
    expect((await hook(request)).status).toBe(413);
  expect(record).not.toHaveBeenCalled();
});

test("accepts recovery only after the matching start time", async () => {
  const recovery = {
    ...alert,
    status: "resolved",
    endsAt: "2026-12-24T04:32:00Z",
  };
  expect((await hook(signed([recovery]))).status).toBe(422);
  vi.mocked(record).mockResolvedValueOnce(true);
  expect(
    (await hook(signed([{ ...recovery, endsAt: "2026-12-24T04:37:00Z" }])))
      .status,
  ).toBe(204);
  expect(record).toHaveBeenCalledTimes(1);
});

test("missing configuration and failed writes keep internal details private", async () => {
  const unsigned = signed([alert]);
  vi.stubEnv("GRAFANA_WEBHOOK_SECRET", "");
  expect((await hook(unsigned)).status).toBe(503);
  vi.mocked(record).mockRejectedValueOnce(Error("internal details"));
  const response = await hook(signed([alert]));
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("");
});

test("operator limits expire and a burst of starts cannot prevent stopping", async () => {
  vi.stubEnv("OPERATOR_TOKEN", key);
  const call = (action: string) =>
    run(
      new Request("https://example.org?action=" + action, {
        headers: { authorization: "Bearer " + key },
      }),
    );
  vi.useFakeTimers();
  try {
    vi.mocked(control).mockResolvedValue({ run_id: 1 });
    for (let n = 0; n < 10; n++) expect((await call("start")).status).toBe(200);
    const limited = await call("start");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await call("stop&id=1")).status).toBe(200);
    vi.advanceTimersByTime(60000);
    expect((await call("start")).status).toBe(200);
    expect(control).toHaveBeenCalledTimes(12);
  } finally {
    vi.useRealTimers();
  }
});
