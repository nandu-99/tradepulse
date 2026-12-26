// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { AutoRefresh } from "../src/components/auto-refresh";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

test("shared replay flags stale data and pauses automatic refresh until resumed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  try {
    act(() => root.render(<AutoRefresh observed={Date.now()} />));
    act(() => vi.advanceTimersByTime(50000));
    expect(host.textContent).toContain("45 seconds");
    const button = host.querySelector("button")!;
    act(() => button.click());
    expect(host.textContent).toContain("Updates paused");
    router.refresh.mockClear();
    act(() => vi.advanceTimersByTime(60000));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(router.refresh).not.toHaveBeenCalled();
    act(() => button.click());
    expect(router.refresh).toHaveBeenCalledTimes(1);
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
