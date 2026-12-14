// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { knurlSettings, maxRoundKnurlDepth } from "@/lib/knurlGeometry";
import { hingeMaxLeafThickness, hingeMaxPinDiameter, hingePlan } from "@/lib/hingeGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    color: "#3b82f6",
    width: 20,
    depth: 20,
    height: 20,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    ...overrides,
  };
}

function renderInspector(shape: WorkplaneShape, onUpdate = vi.fn()) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement(ShapeInspector, {
        shape,
        snap: 1,
        snapOpen: false,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate,
        onSnapChange: vi.fn(),
        onSnapOpenChange: vi.fn(),
      }),
    );
  });
  return { container: host, onUpdate };
}

function findField(container: HTMLElement, id: string) {
  const row = container.querySelector<HTMLLabelElement>(`label.range-property[data-property="${id}"]`);
  if (!row) throw new Error(`Field not found: ${id}`);
  const textInput = row.querySelector<HTMLInputElement>('input[type="text"]');
  const rangeInput = row.querySelector<HTMLInputElement>('input[type="range"]');
  if (!textInput || !rangeInput) throw new Error(`Inputs not found for: ${id}`);
  return { textInput, rangeInput };
}

function commitText(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    input.focus();
  });
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.blur();
  });
}

describe("audit gp2-09 clamp alignment and CAD parity (knurl, hinge)", () => {
  it("matches CAD extrusion height to knurlSettings.height when shape.height < 0.1", () => {
    const shape = makeShape("knurl", { width: 20, depth: 20, height: 0.05, knurlPattern: "straight" });
    const profile = cadModifierProfileForShape(shape);
    expect(profile).not.toBeNull();
    expect(profile!.height).toBeCloseTo(knurlSettings(shape).height, 6);
    expect(profile!.height).toBeCloseTo(0.1, 6);
  });

  it("caps typed round knurlDepth to maxRoundKnurlDepth in ShapeInspector", () => {
    const shape = makeShape("knurl", { width: 20, depth: 20, height: 20, knurlPattern: "round", knurlCount: 60 });
    const expectedMax = maxRoundKnurlDepth(20, 60);
    const { container, onUpdate } = renderInspector(shape);
    const { textInput } = findField(container, "knurlDepth");
    commitText(textInput, "5");
    expect(onUpdate).toHaveBeenCalledTimes(1);
    const patch = onUpdate.mock.calls[0][0] as { knurlDepth: number };
    expect(patch.knurlDepth).toBeLessThanOrEqual(expectedMax + 1e-6);
  });

  it("keeps hingeKnuckles max >= plan.knuckles for width-driven counts above 15 and uses plan.height for limits", () => {
    const wideHinge = makeShape("hinge", { width: 200, depth: 30, height: 8, hingeKnuckleWidth: 8 });
    const widePlan = hingePlan(wideHinge);
    expect(widePlan.knuckles).toBeGreaterThan(15);
    const { container: wideContainer } = renderInspector(wideHinge);
    const { rangeInput: knucklesRange } = findField(wideContainer, "hingeKnuckles");
    expect(Number(knucklesRange.max)).toBeGreaterThanOrEqual(widePlan.knuckles);

    act(() => root?.unmount());
    host?.remove();

    const tinyHinge = makeShape("hinge", { width: 20, depth: 20, height: 0.5 });
    const tinyPlan = hingePlan(tinyHinge);
    expect(tinyPlan.height).toBe(1);
    const { container: tinyContainer } = renderInspector(tinyHinge);
    const { rangeInput: pinRange } = findField(tinyContainer, "hingePinDiameter");
    const { rangeInput: leafRange } = findField(tinyContainer, "hingeLeafThickness");
    expect(Number(pinRange.max)).toBeCloseTo(hingeMaxPinDiameter(tinyPlan.height, tinyPlan.clearance), 4);
    expect(Number(leafRange.max)).toBeCloseTo(
      hingeMaxLeafThickness(tinyPlan.height, tinyPlan.pinRadius * 2, tinyPlan.clearance, tinyPlan.style, tinyPlan.raised),
      4,
    );
  });
});
