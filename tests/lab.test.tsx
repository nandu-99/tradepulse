// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { Lab } from "../src/components/lab";
import { second } from "../src/lib/session";

vi.mock("../src/components/chart", () => ({ Trend: () => null }));
vi.mock("next/link", () => ({ default: () => null }));
test("visitors can run, pause and reset independent simulations without sending messages", () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  const a = document.createElement("div"),
    b = document.createElement("div");
  const roots = [createRoot(a), createRoot(b)];
  const baseline = Array.from({ length: 37 }, (_, i) => ({
    t: (1860 + 10 * i) * second,
    p99: 3,
    rate: 3,
    samples: 150,
  }));
  const severe = baseline.map((p, i) => ({
    ...p,
    p99: i >= 7 && i < 36 ? 48 : 3,
  }));
  function click(el: HTMLElement, name: string) {
    const button = Array.from(el.querySelectorAll("button")).find(
      (btn) => btn.textContent === name,
    );
    act(() => button!.click());
  }
  try {
    act(() => {
      for (const root of roots)
        root.render(<Lab scenarios={{ baseline, severe }} />);
    });
    click(b, "Normal session");
    click(a, "Start");
    click(b, "Start");
    act(() => {
      vi.advanceTimersByTime(16000);
    });
    expect(a.textContent).toContain("Firing");
    expect(b.textContent).not.toContain("Firing");
    click(a, "Pause");
    act(() => {
      vi.advanceTimersByTime(21000);
    });
    expect(b.textContent).toContain("Complete");
    expect(a.textContent).toContain("Paused");
    click(a, "Resume");
    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(a.textContent).toContain("Resolved");
    click(a, "Reset");
    expect(a.textContent).not.toContain("Resolved");
    expect(b.textContent).toContain("Complete");
    expect(request).not.toHaveBeenCalled();
  } finally {
    act(() => roots.forEach((r) => r.unmount()));
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
