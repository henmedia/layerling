// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

describe("Audit gp19-55: EdgeModifierSlider range input has an accessible name", () => {
  it("sets aria-label to the translated field label because the wrapping <label> binds only to the first input", () => {
    const host = mount(createElement(EdgeModifierSlider, {
      label: "Radius",
      value: 2,
      min: 0.2,
      max: 10,
      step: 0.2,
      decimals: 2,
      unit: "mm",
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onChange: () => {},
    }));

    const range = host.querySelector<HTMLInputElement>('input[type="range"]');
    expect(range).not.toBeNull();
    // In HTML, a wrapping <label> associates only with its first labelable descendant (the text input).
    // Without aria-label, the range slider has no programmatic name.
    expect(range!.getAttribute("aria-label")).toBe("Radius");
  });
});
