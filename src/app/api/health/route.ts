import { respond } from "../../../lib/respond";
import { checkHealth } from "../../../services/overview";

export function GET() {
  return respond(checkHealth);
}
