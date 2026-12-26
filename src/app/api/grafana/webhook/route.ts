import { createHmac, timingSafeEqual } from "node:crypto";
import { record, type Transition } from "../../../../services/monitor";

function parseAlert(item: unknown): Transition | null {
  if (!item || typeof item !== "object") return null;
  const {status, labels, startsAt, endsAt, values} = item as Record<string, unknown>;
  const tags = labels as Record<string, unknown> | undefined;
  const run = tags?.run_key;
  if (tags?.tradepulse_rule !== "severe" || typeof run !== "string" || !/^[1-9]\d{0,17}$/.test(run) ||
      (status !== "firing" && status !== "resolved") || typeof startsAt !== "string" ||
      !Number.isFinite(Date.parse(startsAt))) return null;
  let end = null;
  if (status === "resolved") {
    if (typeof endsAt !== "string" || !Number.isFinite(Date.parse(endsAt))) return null;
    end = new Date(endsAt).toISOString();
  }
  const value = (values as Record<string,unknown> | undefined)?.A;
  return {run,status,start:new Date(startsAt).toISOString(),end,
    value:typeof value === "number" && Number.isFinite(value) ? value : null};
}

export async function POST(request: Request) {
  const key = process.env.GRAFANA_WEBHOOK_SECRET;
  const timestamp = request.headers.get("x-tradepulse-timestamp") ?? "";
  const signature = request.headers.get("x-grafana-alerting-signature") ?? "";
  if (!key || key.length < 32) return new Response(null,{status:503});
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now()/1000-Number(timestamp))>300 ||
    !/^[a-f0-9]{64}$/i.test(signature)) return new Response(null,{status:401});
  const body = Buffer.from(await request.arrayBuffer());
  if (body.length>65536) return new Response(null,{status:413});
  const digest = createHmac("sha256", key).update(timestamp + ":").update(body).digest();
  if (!timingSafeEqual(digest,Buffer.from(signature,"hex"))) return new Response(null,{status:401});
  let event;
  try {
    const {alerts,truncatedAlerts} = JSON.parse(body.toString());
    if (Array.isArray(alerts) && alerts.length === 1 && !truncatedAlerts) event = parseAlert(alerts[0]);
  } catch {
    return new Response(null,{status:400});
  }
  if (!event) return new Response(null,{status:422});
  try {
    return new Response(null,{status:await record(event) ? 204 : 422});
  } catch {
    return new Response(null,{status:503});
  }
}
