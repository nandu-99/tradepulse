import { expect, test } from "vitest";
import {
  affected,
  series,
  second,
  transitions,
  type Order,
} from "../src/lib/session";
import { query, search } from "../src/lib/order-search";
const row = {
  id: "O-1042",
  at: 2047 * second,
  delay: 48600,
  symbol: "RELIANCE",
  status: "filled",
} as Order;
test("first fill determines inclusion and the minute excludes its lower boundary", () => {
  expect(affected(row)).toBe(true);
  expect(affected({ ...row, at: 2160 * second - 100 })).toBe(false);
  expect(affected({ ...row, delay: null })).toBe(false);
  const data = [
    { ...row, at: second * 10 - 20, delay: 20 },
    { ...row, at: second * 60, delay: 50000 },
  ];
  const points = series(data, 70 * second);
  expect(points.at(-1)).toMatchObject({ samples: 1, p99: 50 });
  expect(points.at(-2)).toMatchObject({ samples: 1, p99: 0.02 });
});
test("only sustained breaches with enough observations trigger a single alert and recovery", () => {
  const ticks = [41, 41, 41, 41, 41, 40].map((p99, i) => ({
    t: (i + 1) * 30 * second,
    p99,
    samples: i ? 30 : 29,
    rate: 2,
  }));
  expect(transitions(ticks).map((e) => [e.state, e.t / second])).toEqual([
    ["Pending", 60],
    ["Firing", 120],
    ["Resolved", 180],
  ]);
});
test("filters preserve incident scope and sort without reordering the cached session", () => {
  const data = [
    row,
    { ...row, id: "O-1043", delay: 3000 },
    { ...row, id: "O-1044", delay: 42000 },
  ];
  const result = search(
    data,
    query({
      incident: "LAT-01",
      from: "10:34",
      to: "10:35",
      symbol: "RELIANCE",
      sort: "delay",
      dir: "asc",
    }),
  );
  expect(result.items.map((o) => o.id)).toEqual(["O-1044", "O-1042"]);
  expect(data[0]).toBe(row);
});
