export async function respond(load: () => Promise<unknown>) {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await load(), { headers });
  } catch {
    return Response.json({ error: "Database unavailable" }, { status: 503, headers });
  }
}
