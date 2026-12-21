// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArrayPanel } from "@/components/workplane/ArrayPanel";
import type { ArraySettings } from "@/lib/shapeArray";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BASE_SETTINGS: ArraySettings = {
  mode: "row",
  count: 4,
  spacingX: 25,
  spacingY: 0,
  spacingZ: 0,
  angle: 360,
  centerX: 0,
  centerY: 0,
  rotateCopies: true,
  rise: 0,
  radiusChange: 0,
};

describe("audit gp29-08: ArrayPanel row spacing order and missing fitBody radio state", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  function renderPanel(settings: ArraySettings, fitBody: { id: string; name: string } | null) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root!.render(createElement(ArrayPanel, {
        targetName: "Cylinder",
        settings,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        plateCenter: { x: 0, y: 0 },
        pivotSet: false,
        fitBody,
        fitGap: fitBody ? 10 : null,
        fitGapMax: fitBody ? 50 : 0,
        onFitGap: vi.fn(),
        onChange: vi.fn(),
        onApply: vi.fn(),
        onCancel: vi.fn(),
      }));
    });
    return container;
  }

  it("shows Off as active and Along X/Y as unchecked when fit was chosen but fitBody disappeared", () => {
    const el = renderPanel({ ...BASE_SETTINGS, fit: { axis: "x", bodyId: "deleted-plate" } }, null);
    const fitGroup = [...el.querySelectorAll('[role="radiogroup"]')][1]!;
    const buttons = [...fitGroup.querySelectorAll<HTMLButtonElement>("button")];
    expect(buttons).toHaveLength(3);
    // Spacing sliders are enabled when fitBody is missing, so Spread over a body must read Off, not a disabled Along X.
    expect(buttons[0].getAttribute("aria-checked")).toBe("true");
    expect(buttons[0].classList.contains("active")).toBe(true);
    expect(buttons[1].disabled).toBe(true);
    expect(buttons[1].getAttribute("aria-checked")).toBe("false");
    expect(buttons[1].classList.contains("active")).toBe(false);
    const spacingInputs = [...el.querySelectorAll<HTMLInputElement>("label.edge-modifier-slider input[type='text']")].slice(1, 4);
    expect(spacingInputs.every((inp) => !inp.disabled)).toBe(true);
  });

  it("keeps Along X active and disables row spacing sliders when fitBody is present", () => {
    const el = renderPanel({ ...BASE_SETTINGS, fit: { axis: "x", bodyId: "plate-1" } }, { id: "plate-1", name: "Plate" });
    const fields = [...el.querySelectorAll(".edge-modifier-field")].map(
      (node) => node.querySelector(".range-property-name")?.textContent?.trim() || node.getAttribute("aria-label") || "",
    );
    const idxX = fields.findIndex((f) => /Spacing X/i.test(f));
    const idxZ = fields.findIndex((f) => /Spacing Z/i.test(f));
    const idxFit = fields.findIndex((f) => /Spread over a body/i.test(f));
    expect(idxX).toBeGreaterThan(-1);
    expect(idxX).toBeLessThan(idxZ);
    expect(idxZ).toBeLessThan(idxFit);

    const fitGroup = [...el.querySelectorAll('[role="radiogroup"]')][1]!;
    const buttons = [...fitGroup.querySelectorAll<HTMLButtonElement>("button")];
    expect(buttons[0].getAttribute("aria-checked")).toBe("false");
    expect(buttons[1].getAttribute("aria-checked")).toBe("true");
    expect(buttons[1].disabled).toBe(false);

    const spacingInputs = [...el.querySelectorAll<HTMLInputElement>("label.edge-modifier-slider input[type='text']")].slice(1, 4);
    expect(spacingInputs).toHaveLength(3);
    expect(spacingInputs.every((inp) => inp.disabled)).toBe(true);
  });
});
