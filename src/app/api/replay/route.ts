import { respond } from "../../../lib/respond";
import { loadReplay } from "../../../services/replay";

export function GET() {
  return respond(loadReplay);
}
