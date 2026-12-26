import { createHmac, timingSafeEqual } from "node:crypto";
import { record, type Transition } from "../../../../services/monitor";

function parseAlert(item: unknown): Transition | null {
  if (!item || typeof item !== "object") return null;
  const { status, labels, startsAt, endsAt, values } = item as Record<
    string,
    unknown
  >;
  const tags = labels as Record<string, unknown> | undefined;
  const run = tags?.run_key;
  if (
    tags?.tradepulse_rule !== "severe" ||
    typeof run !== "string" ||
    !/^[1-9]\d{0,17}$/.test(run) ||
    (status !== "firing" && status !== "resolved") ||
    typeof startsAt !== "string" ||
    !Number.isFinite(Date.parse(startsAt))
  )
    return null;
  let end = null;
  if (status === "resolved") {
    if (typeof endsAt !== "string" || !Number.isFinite(Date.parse(endsAt)))
      return null;
    if (Date.parse(endsAt) < Date.parse(startsAt)) return null;
    end = new Date(endsAt).toISOString();
  }
  const value = (values as Record<string, unknown> | undefined)?.A;
  return {
    run,
    status,
    start: new Date(startsAt).toISOString(),
    end,
    value: typeof value === "number" && Number.isFinite(value) ? value : null,
  };
}

export async function POST(request: Request) {
  const key = process.env.GRAFANA_WEBHOOK_SECRET;
  const timestamp = request.headers.get("x-tradepulse-timestamp") ?? "";
  const signature = request.headers.get("x-grafana-alerting-signature") ?? "";
  if (!key || key.length < 32) return new Response(null, { status: 503 });
  if (
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
    !/^[a-f0-9]{64}$/i.test(signature)
  )
    return new Response(null, { status: 401 });
  const limit = 65536;
  if (Number(request.headers.get("content-length")) > limit)
    return new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const buffer = Buffer.alloc(limit);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
  } catch {
    return new Response(null, { status: 400 });
  } finally {
    reader.releaseLock();
  }
  const body = buffer.subarray(0, size);
  const digest = createHmac("sha256", key)
    .update(timestamp + ":")
    .update(body)
    .digest();
  if (!timingSafeEqual(digest, Buffer.from(signature, "hex")))
    return new Response(null, { status: 401 });
  let event;
  try {
    const { alerts, truncatedAlerts } = JSON.parse(body.toString());
    if (Array.isArray(alerts) && alerts.length === 1 && !truncatedAlerts)
      event = parseAlert(alerts[0]);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!event) return new Response(null, { status: 422 });
  try {
    return new Response(null, { status: (await record(event)) ? 204 : 422 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
