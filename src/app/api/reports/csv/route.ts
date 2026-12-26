import { csv, report, session } from "@/services/report";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    id = session(q.get("session")),
    kind = q.get("kind") ?? "report";
  if (!id || !["report", "comparison"].includes(kind))
    return new Response(null, { status: 400 });
  try {
    return new Response(csv(await report(id), kind === "comparison"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="Simulation-${id}-${kind}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Report unavailable. Try again later.", {
      status: 503,
    });
  }
}
