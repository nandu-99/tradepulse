// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { TourButton } from "../src/components/tour";
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
test("Driver waits for each page, supports Back and releases the replay controls", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const screen = document.body.appendChild(document.createElement("main"));
  const pages: Record<string, string> = {
    "/": "grafana-operations",
    "/architecture": "run-history",
    "/reports": "report-actions",
    "/reconciliation": "closing-mismatch",
    "/incidents?incident=LAT-01": "alert-timeline",
    "/orders?incident=LAT-01&q=O-1042": "affected-orders",
    "/orders/O-1042?incident=LAT-01": "order-events",
    "/simulation": "replay-controls",
  };
  const cached = document.createElement("div");
  cached.innerHTML = Object.values(pages)
    .map((id) => '<div id="' + id + '"></div>')
    .join("");
  cached.style.display = "none";
  screen.before(cached);
  const scroll = vi.fn();
  function show(path: string) {
    const el = document.createElement("div");
    el.id = pages[path];
    el.scrollIntoView = scroll;
    el.getBoundingClientRect = () =>
      new DOMRect(
        20,
        path === "/simulation" && !scroll.mock.calls.length ? 950 : 40,
        320,
        150,
      );
    screen.replaceChildren(el);
    if (path === "/") {
      const performance = document.createElement("a");
      performance.id = "grafana-performance";
      performance.scrollIntoView = scroll;
      performance.getBoundingClientRect = el.getBoundingClientRect;
      screen.append(performance);
    }
  }
  push.mockImplementation((path: string) => {
    setTimeout(() => show(path), 15);
  });
  const button = (name: string) =>
    Array.from(document.querySelectorAll("button")).find(
      (el) => el.textContent?.trim() === name,
    );
  async function click(label: string) {
    await vi.waitFor(
      () =>
        expect(
          button(label),
          label +
            " | " +
            document.body.textContent +
            " " +
            screen.firstElementChild?.id,
        ).toBeTruthy(),
      { timeout: 800 },
    );
    await vi.waitFor(() => {
      expect(document.querySelector(".driver-active-element")).toBe(
        label === "See the alert" || label === "Back"
          ? screen.querySelector("#grafana-performance")
          : screen.firstElementChild,
      );
      // The mask follows the measured 320 x 150 section with 6px padding and 12px corners.
      expect(
        document.querySelector(".driver-overlay path")?.getAttribute("d"),
      ).toContain("M26,34 h308");
    });
    act(() => button(label)!.click());
  }
  try {
    show("/orders?incident=LAT-01&q=O-1042");
    act(() => root.render(<TourButton />));
    act(() =>
      container
        .querySelector<HTMLButtonElement>("[aria-label='Take a tour']")!
        .click(),
    );
    expect(push).toHaveBeenCalledWith("/", { scroll: false });
    await vi.waitFor(() =>
      expect(screen.querySelector("#grafana-operations")).toBeTruthy(),
    );
    await click("Find the spike");
    await vi.waitFor(() => expect(button("See the alert")).toBeTruthy());
    await click("Back");
    await click("Find the spike");
    for (const label of [
      "See the alert",
      "Find orders",
      "Open O-1042",
      "Compare records",
      "View report",
      "See the evidence",
      "Go to replay",
      "Finish",
    ])
      await click(label);
    expect(scroll).toHaveBeenCalled();
    expect(screen.firstElementChild?.id).toBe("replay-controls");
    expect(document.querySelector(".driver-popover")).toBeNull();
  } finally {
    window.dispatchEvent(new PopStateEvent("popstate"));
    act(() => root.unmount());
    container.remove();
    screen.remove();
    cached.remove();
    vi.unstubAllGlobals();
  }
});
