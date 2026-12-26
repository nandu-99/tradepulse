// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { Navigation } from "../src/components/navigation";
import Loading from "../src/app/loading";

vi.mock("next/navigation", () => ({
  usePathname: () => "/orders/O-1042",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next/link", () => ({ default: "a" }));

test("collapsed navigation keeps named links and the mobile drawer can be dismissed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => new EventTarget());
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  function click(label: string) {
    const button = document.querySelector<HTMLButtonElement>(
      'button[aria-label="' + label + '"]',
    );
    act(() => button!.click());
  }
  try {
    act(() =>
      root.render(
        <>
          <Navigation />
          <Loading />
        </>,
      ),
    );
    click("Collapse sidebar");
    const tour = container.querySelector("aside [aria-label='Take a tour']");
    expect(tour?.textContent).toBe("");
    expect(tour?.nextElementSibling?.getAttribute("aria-label")).toBe(
      "Switch theme",
    );
    const active = container.querySelector("aside [aria-current=page]");
    expect(active?.getAttribute("aria-label")).toBe("Orders");
    expect(active?.textContent).toBe("");
    click("Expand sidebar");
    expect(tour?.textContent).toBe("Take a tour");
    expect(
      container.querySelector("aside [aria-current=page]")?.textContent,
    ).toBe("Orders");
    expect(container.querySelector("[role=status]")?.textContent).toBe("");
    click("Open sidebar");
    expect(
      document.querySelector("[role=dialog] [aria-label='Take a tour']"),
    ).toBeTruthy();
    expect(document.querySelectorAll("[role=dialog] nav a")).toHaveLength(7);
    click("Close sidebar");
    expect(document.querySelector("[role=dialog]")).toBeNull();
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
