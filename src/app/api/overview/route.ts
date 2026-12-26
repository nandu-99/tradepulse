import { respond } from "../../../lib/respond";
import { loadOverview } from "../../../services/overview";

export function GET() {
  return respond(loadOverview);
}
