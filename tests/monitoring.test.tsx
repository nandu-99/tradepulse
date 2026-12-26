// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { test, vi, expect } from "vitest";
import { Dashboard } from "../src/components/overview";
import { grafana } from "../src/lib/grafana";
import { second, series, type Order } from "../src/lib/session";
vi.mock("next/link", () => ({ default: "a" }));
test("monitoring uses the same first fills for each percentile", () => {
  const points = series(
    [1000, 3000].map((delay) => ({ at: second, delay }) as Order),
    70 * second,
  );
  expect(points[0]).toMatchObject({ p50: 2, p95: 2.9, p99: 2.98, samples: 2 });
  expect(points.at(-1)).toMatchObject({
    p50: null,
    p95: null,
    p99: null,
    samples: 0,
  });
});
test("all four dashboard links open Grafana separately", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const el = document.createElement("div"),
    root = createRoot(el);
  try {
    act(() =>
      root.render(
        <Dashboard
          live={false}
          observedAt={0}
          recent={[]}
          points={[]}
          metrics={{
            cursor_us: 3600000000,
            submitted: 10000,
            filled: 9679,
            rejected: 50,
            partial: 0,
            pending: 0,
            pending_p95_us: null,
            pending_max_us: null,
            fill_rate: 96.79,
            valuation: { net: -22303.3, stale: false },
            rolling: { orders_per_s: 2.78, p99_us: 3700, samples: 163 },
          }}
        />,
      ),
    );
    expect(el.querySelector("#session-summary")?.textContent).toContain(
      "Trading Operations",
    );
    expect(el.textContent).toContain("Recent orders");
    expect(el.textContent).toContain("Order distribution");
    const links = Array.from(
      el.querySelectorAll("#session-summary a[target=_blank]"),
    );
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      grafana.operations,
      grafana.performance,
      grafana.analytics,
      grafana.replay,
    ]);
    expect(links.map((a) => a.querySelector("h3")?.textContent)).toEqual([
      "Trading Operations",
      "Execution Performance",
      "Post-trade Analytics",
      "Shared Replay",
    ]);
    for (const a of links)
      expect(a.querySelector("p")?.textContent?.length).toBeGreaterThan(30);
    expect(el.querySelector("#grafana-performance")?.textContent).toContain(
      "Execution Performance",
    );
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
