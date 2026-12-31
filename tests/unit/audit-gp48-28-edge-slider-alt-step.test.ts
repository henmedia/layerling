// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = null;
  host?.remove();
  host = null;
});

function mountSignedSlider(initial: number) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  let value = initial;
  const changes: number[] = [];
  const render = () => {
    act(() => {
      root!.render(
        React.createElement(EdgeModifierSlider, {
          label: "Spacing X",
          value,
          min: -100,
          max: 100,
          step: 0.5,
          workspace: { ...DEFAULT_WORKPLANE_WORKSPACE, showFieldStepButtons: true },
          length: true,
          onChange: (next: number) => {
            value = next;
            changes.push(next);
          },
        }),
      );
    });
  };
  render();
  return {
    render,
    changes,
    inc: () => host!.querySelector<HTMLButtonElement>(".range-step-increase")!,
    dec: () => host!.querySelector<HTMLButtonElement>(".range-step-decrease")!,
  };
}

describe("Audit gp48-28: signed EdgeModifierSlider Alt 0.001 mm step does not stick at 0.001", () => {
  it("advances past 0.001 mm on Alt+plus and returns to 0 on Alt+minus", () => {
    const slider = mountSignedSlider(0);
    act(() => {
      slider.inc().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
    });
    slider.render();
    act(() => {
      slider.inc().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
    });
    slider.render();
    act(() => {
      slider.dec().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
    });
    slider.render();
    act(() => {
      slider.dec().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, altKey: true }));
    });
    slider.render();
    expect(slider.changes).toEqual([0.001, 0.002, 0.001, 0]);
  });

  it("still snaps 0.001 mm to round 0.1 / -0.1 mm on plain clicks across 0", () => {
    const slider = mountSignedSlider(0.001);
    act(() => {
      slider.dec().dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    slider.render();
    expect(slider.changes).toEqual([-0.1]);
  });
});
