import { affected, end, second, type Order } from "./session";
export type Params = Record<string, string | string[] | undefined>;
export function query(params: Params) {
  const q = new URLSearchParams();
  for (const key of [
    "cut",
    "incident",
    "q",
    "symbol",
    "strategy",
    "status",
    "from",
    "to",
    "sort",
    "dir",
    "page",
    "size",
  ]) {
    const v = params[key];
    if (typeof v === "string" && v && v.length <= 64) q.set(key, v);
  }
  return q;
}
export function cutoff(q: URLSearchParams) {
  const n = Number(q.get("cut"));
  return q.has("cut") && Number.isSafeInteger(n) && n >= 0 && n <= end
    ? n
    : end;
}
function time(value: string | null, fallback: number) {
  if (!value || !/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return fallback;
  const [h, m, s = 0] = value.split(":").map(Number);
  return ((h - 10) * 3600 + m * 60 + s) * second;
}
export const columns = {
  id: "Order",
  at: "Time (IST)",
  symbol: "Symbol",
  strategy: "Strategy",
  side: "Side",
  qty: "Filled / ordered",
  delay: "Time to first fill",
  status: "Status",
};
export function search(data: Order[], q: URLSearchParams) {
  const term = q.get("q")?.trim().toUpperCase();
  const from = time(q.get("from"), 0),
    to = time(q.get("to"), end);
  const filtered = data.filter(
    (o) =>
      (!term || o.id.includes(term)) &&
      o.at >= from &&
      o.at < to &&
      (q.get("incident") !== "LAT-01" || affected(o)) &&
      (["symbol", "strategy", "status"] as const).every(
        (k) => !q.get(k) || q.get(k) === o[k],
      ),
  );
  const key = Object.keys(columns).find((k) => k === q.get("sort")) as
    | keyof typeof columns
    | undefined;
  const sort = key ?? "at",
    dir = q.get("dir") === "asc" ? 1 : -1;
  filtered.sort((a, b) => {
    const x = a[sort],
      y = b[sort];
    if (x === y) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return dir * (x < y ? -1 : 1);
  });
  const size = [10, 25, 50].find((n) => String(n) === q.get("size")) ?? 10;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.min(
    pages,
    Math.max(1, parseInt(q.get("page") || "1", 10) || 1),
  );
  return {
    items: filtered.slice((page - 1) * size, page * size),
    total: filtered.length,
    pages,
    page,
    size,
    sort,
    dir,
  };
}
