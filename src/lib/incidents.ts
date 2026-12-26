import { alerts, presets, type LabPoint, type Preset } from "./scenarios";
import { amount } from "./session";

export function scenario(value: unknown): Preset {
  return typeof value === "string" && Object.hasOwn(presets, value)
    ? (value as Preset)
    : "severe";
}

export function signalValue(key: Preset, value: number | null) {
  const unit = presets[key][2];
  if (value === null) return "N/A";
  if (unit === "INR") return amount(value);
  if (unit === "%") return Number(value.toFixed(2)) + "%";
  if (value === 1 && unit === "copies") return "1 copy";
  if (value === 1 && unit === "issues") return "1 issue";
  return Number(value.toFixed(2)) + " " + unit;
}

export function history(
  series: Record<Preset, LabPoint[]>,
  severity: string,
  status: string,
) {
  return (Object.keys(presets) as Preset[]).flatMap((key) => {
    const events = alerts(key, series[key]);
    const firing = events.find((event) => event.state === "Firing");
    if (!firing) return [];
    const level = ["slow", "volume", "duplicate"].includes(key)
      ? "Warning"
      : "Critical";
    const state = events.at(-1)!.state;
    if ((severity && severity !== level) || (status && status !== state))
      return [];
    return [{ key, level, state, firing, events }];
  });
}
