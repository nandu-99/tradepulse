import { grafana } from "@/lib/grafana";
import { redirect } from "next/navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ live?: string }>;
}) {
  redirect(
    (await searchParams).live === "1" ? grafana.replay : grafana.performance,
  );
}
