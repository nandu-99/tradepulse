import { labSeries } from "@/services/dashboard";
import { Lab } from "@/components/lab";
import { scenario } from "@/lib/incidents";
import type { Query } from "@/components/review";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: Query) {
  const initial = scenario((await searchParams).scenario);
  return <Lab key={initial} initial={initial} scenarios={await labSeries()} />;
}
