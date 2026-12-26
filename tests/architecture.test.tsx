// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import Architecture from "../src/app/architecture/page";

test("the guide links to each chapter and opens and dismisses original evidence", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  try {
    act(() => root.render(<Architecture />));
    const links = host.querySelectorAll<HTMLAnchorElement>("nav a");
    expect(links).toHaveLength(10);
    for (const link of links)
      expect(host.querySelector(link.hash)).toBeTruthy();
    expect(host.querySelector("#run-history")?.textContent).toContain(
      "12:50:30",
    );
    const captures = host.querySelectorAll<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    expect(captures).toHaveLength(6);
    for (const capture of captures) {
      expect(capture.closest('[class~="print:hidden"]')).toBeNull();
      expect(capture.querySelector("img")?.getAttribute("loading")).toBe(
        "eager",
      );
      act(() => capture.click());
      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog?.querySelector("a")?.getAttribute("href")).toBe(
        capture.querySelector("img")?.getAttribute("src"),
      );
      act(() => dialog!.querySelector<HTMLButtonElement>("button")!.click());
      expect(document.querySelector('[role="dialog"]')).toBeNull();
    }
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
