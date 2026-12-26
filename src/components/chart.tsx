"use client";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";

import { useId, useState } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { clock, type Point } from "@/lib/session";
export function Trend({
  points,
  rate = false,
  metric,
}: {
  points: Point[];
  rate?: boolean;
  metric?: { label: string; unit: string; limit: number };
}) {
  const id = useId().replaceAll(":", "");
  const color = rate ? "#00ae83" : "#7554fa";
  if (!points.length)
    return (
      <p className="py-14 text-center">
        Waiting for the first complete 10-second interval.
      </p>
    );
  return (
    <div
      className="h-56 w-full min-w-0 text-xs"
      role="group"
      aria-label={
        metric?.label ??
        (rate ? "Orders per second" : "First-fill P99 in milliseconds")
      }
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={points}
          margin={{ left: -18, right: 18, top: 8, bottom: 0 }}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.23} />
              <stop offset="100%" stopColor={color} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="t"
            tickFormatter={(t) =>
              points.length <= 36 ? clock(t) : clock(t).slice(0, 5)
            }
            minTickGap={36}
            tick={{ fill: "var(--muted)" }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fill: "var(--muted)" }}
            tickLine={false}
            axisLine={false}
            width={metric ? 85 : 60}
            domain={metric ? ["auto", "auto"] : rate ? [0, "auto"] : [0, 55]}
          />
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              borderColor: "var(--line)",
              borderRadius: 10,
            }}
            labelFormatter={(v) => clock(Number(v)) + " IST"}
            formatter={(v) => [
              Number(v).toFixed(2) +
                (metric ? " " + metric.unit : rate ? " /s" : " ms"),
              metric?.label ?? (rate ? "Orders" : "P99"),
            ]}
          />
          {!rate && (
            <ReferenceLine
              y={metric?.limit ?? 40}
              ifOverflow="extendDomain"
              stroke="#e69d00"
              strokeDasharray="5 4"
              label={{
                value: metric ? metric.limit + " " + metric.unit : "40 ms",
                position: "insideTopRight",
                fill: "var(--amber)",
              }}
            />
          )}
          <Area
            type="linear"
            isAnimationActive={false}
            dataKey={rate ? "rate" : "p99"}
            stroke={color}
            strokeWidth={2.2}
            fill={"url(#" + id + ")"}
            dot={points.length === 1}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Performance({ points }: { points: Point[] }) {
  const [rate, setRate] = useState(false);
  return (
    <>
      <div className="row">
        <h2>Execution performance</h2>
        <ToggleGroup
          aria-label="Performance metric"
          type="single"
          size="sm"
          spacing={1}
          className="switch"
          value={rate ? "rate" : "latency"}
          onValueChange={(value) => {
            if (value) setRate(value === "rate");
          }}
        >
          <ToggleGroupItem value="latency">First-fill P99</ToggleGroupItem>
          <ToggleGroupItem value="rate">Order rate</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <p>
        {rate ? "Orders submitted per second" : "P99 first-fill latency (ms)"} ·
        Previous 60 seconds · IST
      </p>
      <Trend points={points} rate={rate} />
    </>
  );
}
