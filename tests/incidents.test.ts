import { expect, test } from "vitest";
import { history, scenario } from "../src/lib/incidents";
import lab from "../src/services/lab.json";

test("history separates simulated incidents by severity and final state", () => {
  expect(history(lab, "", "")).toHaveLength(8);
  expect(history(lab, "Critical", "Firing").map((i) => i.key)).toEqual([
    "mismatch",
    "loss",
  ]);
  expect(history(lab, "Warning", "Resolved").map((i) => i.key)).toEqual([
    "slow",
    "volume",
  ]);
});
test("replay links only select known scenarios", () => {
  expect(scenario("feed")).toBe("feed");
  expect(scenario("constructor")).toBe("severe");
  expect(scenario(["loss"])).toBe("severe");
});
