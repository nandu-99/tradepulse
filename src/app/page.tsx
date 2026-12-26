import { loadOverview } from "@/services/overview";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await loadOverview().catch(() => null);
  const rows = data && [
    ["Orders submitted", data.submitted],
    ["Fully filled", data.filled],
    ["Rejected", data.rejected],
    ["Fill rate", data.fillRate == null ? "N/A" : data.fillRate + "%"],
    ["Rejection rate", data.rejectionRate == null ? "N/A" : data.rejectionRate + "%"],
  ];

  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-slate-900">
      <p className="font-semibold text-teal-800">TradePulse / Simulation</p>
      <h1 className="mt-3 text-3xl font-semibold">Database check</h1>
      <p className="my-5 text-slate-600">Phase 1 sample. Compare these values with the Grafana panel.</p>
      {rows ? (
        <dl className="divide-y divide-slate-200 border-y border-slate-300">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between py-3">
              <dt>{label}</dt><dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : <p role="alert">Sample unavailable. Check the database connection and migration.</p>}
      <nav className="mt-6 flex gap-6 text-teal-800 underline">
        <a href="/api/health">API health</a><a href="/api/overview">Overview JSON</a>
      </nav>
    </main>
  );
}
