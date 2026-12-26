import { timingSafeEqual } from "node:crypto";
import { control } from "../../../services/monitor";

// Per-instance backstop for the single operator. Keep stop available during a burst of starts.
const recent = {
  start: [] as number[],
  stop: [] as number[],
  status: [] as number[],
};
export async function POST(request: Request) {
  const token = process.env.OPERATOR_TOKEN;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + token);
  if (
    !token ||
    token.length < 32 ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return new Response(null, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");
  const id = searchParams.get("id") ?? "";
  if (
    (action !== "start" && action !== "status" && action !== "stop") ||
    (action === "stop" && !/^[1-9]\d{0,17}$/.test(id))
  )
    return new Response(null, { status: 400 });
  const now = Date.now();
  const window = recent[action].filter((at) => now - at < 60000);
  if (window.length >= (action === "status" ? 60 : 10)) {
    const seconds = Math.ceil((window[0] + 60000 - now) / 1000);
    return new Response(null, {
      status: 429,
      headers: { "Retry-After": String(seconds) },
    });
  }
  recent[action] = [...window, now];
  try {
    const result = await control(action, action === "stop" ? id : undefined);
    return Response.json(result, {
      status: result ? 200 : 404,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "23505")
      return Response.json({ error: "Run already active" }, { status: 409 });
    return new Response(null, { status: 503 });
  }
}
