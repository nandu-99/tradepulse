import { expect, test, vi } from "vitest";
import { GET as overview } from "../src/app/api/overview/route";
import { GET as health } from "../src/app/api/health/route";
import { checkHealth, loadOverview } from "../src/services/overview";

vi.mock("../src/services/overview");

test("returns the summary unchanged", async () => {
  const sample = { submitted: 4, filled: 3, rejected: 1, fillRate: 75, rejectionRate: 25 };
  vi.mocked(loadOverview).mockResolvedValueOnce(sample);
  expect(await (await overview()).json()).toEqual(sample);
});

test("reports connectivity and disables caching", async () => {
  vi.mocked(checkHealth).mockResolvedValueOnce({ status: "ok", database: "connected" });
  const response = await health();
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.status).toBe(200);
});

test("keeps database errors private", async () => {
  for (const [loader, route] of [[checkHealth, health], [loadOverview, overview]] as const) {
    vi.mocked(loader).mockRejectedValueOnce(new Error("private details"));
    const response = await route();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Database unavailable" });
  }
});
