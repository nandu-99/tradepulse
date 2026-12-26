import { grafana } from "@/lib/grafana";
import { redirect } from "next/navigation";
import { session } from "@/services/report";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const id = session((await searchParams).session);
  if (!id) redirect("/reports");
  redirect(id === "SIM-01" ? grafana.analytics : "/reports?session=" + id);
}
