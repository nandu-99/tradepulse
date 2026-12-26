import { Dashboard } from "@/components/overview";
import { overview } from "@/services/dashboard";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ live?: string }>;
}) {
  const live = (await searchParams).live === "1";
  return <Dashboard live={live} {...await overview(live)} />;
}
