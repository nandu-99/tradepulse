// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { FormSelect } from "../src/components/form-select";

test("shadcn filters submit the selected key and clear to an empty GET parameter", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const scroll = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  const form = document.body.appendChild(document.createElement("form"));
  const root = createRoot(form);
  try {
    await act(async () =>
      root.render(
        <FormSelect
          name="status"
          label="Status"
          defaultValue=""
          options={[
            ["", "All statuses"],
            ["filled", "Filled"],
          ]}
        />,
      ),
    );
    const trigger = form.querySelector<HTMLButtonElement>("[role=combobox]")!;
    expect(trigger.type).toBe("button");
    expect(trigger.textContent).toBe("All statuses");
    for (const [label, key] of [
      ["Filled", "filled"],
      ["All statuses", ""],
    ]) {
      await act(async () => {
        trigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
      const option = Array.from(
        document.querySelectorAll<HTMLElement>("[role=option]"),
      ).find((el) => el.textContent === label)!;
      await act(async () => {
        option.focus();
        option.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
      expect(document.querySelector("[role=listbox]")).toBeNull();
      expect(trigger.textContent).toBe(label);
      expect(new FormData(form).getAll("status")).toEqual([key]);
    }
  } finally {
    act(() => root.unmount());
    form.remove();
    HTMLElement.prototype.scrollIntoView = scroll;
    vi.unstubAllGlobals();
  }
});
