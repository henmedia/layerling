// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RangeProperty, ShapeInspector } from "@/components/workplane/ShapeInspector";
import { CAGED_LADDER_LIMITS, CAGED_LADDER_MAX_HEIGHT } from "@/lib/cagedLadder";
import { ENTRY_STAIRS_LIMITS } from "@/lib/entryStairs";
import { GRATING_PLATFORM_LIMITS } from "@/lib/gratingPlatform";
import {
  hingeMaxLeafThickness,
  hingeMaxPinDiameter,
  hingePlan,
  MIN_HINGE_PIN_DIAMETER,
  MIN_HINGE_WIDTH,
} from "@/lib/hingeGeometry";
import {
  MAX_HONEYCOMB_CELL_SIZE,
  MAX_HONEYCOMB_WALL_THICKNESS,
  MIN_HONEYCOMB_CELL_SIZE,
  MIN_HONEYCOMB_WALL_THICKNESS,
} from "@/lib/honeycombGeometry";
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

function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  return { host, root };
}

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: `test-${kind}`,
    kind,
    name: kind,
    color: "#3b82f6",
    width: 40,
    depth: 40,
    height: 40,
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    ...overrides,
  };
}

function renderInspector(shape: WorkplaneShape, onUpdate = vi.fn()) {
  const { host: container, root: mounted } = mount();
  act(() => {
    mounted.render(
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
  return { container, onUpdate };
}

function findFieldById(container: HTMLElement, id: string) {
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

describe("audit gp-19: inspector limits match generator limits", () => {
  it("allows typing loft bottom, top and section depths above 300", () => {
    const shape = makeShape("loft", {
      loftSections: [{ at: 0.5, outline: "rectangle", width: 30, depth: 30, corner: 0, sides: 6, offsetX: 0, offsetZ: 0 }],
    });
    const { container, onUpdate } = renderInspector(shape);

    for (const [fieldId, patchKey] of [
      ["loftBottomDepth", "loftBottomDepth"],
      ["loftTopDepth", "loftTopDepth"],
      ["loftSectionDepth", "loftSections"],
    ] as const) {
      onUpdate.mockClear();
      const { textInput } = findFieldById(container, fieldId);
      commitText(textInput, "450");
      expect(onUpdate).toHaveBeenCalledTimes(1);
      const patch = onUpdate.mock.calls[0][0] as Partial<WorkplaneShape>;
      if (patchKey === "loftSections") {
        expect(patch.loftSections?.[0]?.depth).toBe(450);
      } else {
        expect(patch[patchKey]).toBe(450);
      }
    }
  });

  it("allows typing cagedLadder, entryStairs and gratingPlatform values up to generator limits", () => {
    // Caged ladder
    {
      const { container, onUpdate } = renderInspector(makeShape("cagedLadder", { height: 120 }));
      const heightField = findFieldById(container, "height");
      commitText(heightField.textInput, "600");
      expect(onUpdate.mock.calls[0][0].height).toBe(600);

      onUpdate.mockClear();
      commitText(heightField.textInput, "5000");
      expect(onUpdate.mock.calls[0][0].height).toBe(CAGED_LADDER_MAX_HEIGHT);

      onUpdate.mockClear();
      const widthField = findFieldById(container, "ladderWidth");
      commitText(widthField.textInput, "120");
      expect(onUpdate.mock.calls[0][0].ladderWidth).toBe(120);

      onUpdate.mockClear();
      commitText(widthField.textInput, "999");
      expect(onUpdate.mock.calls[0][0].ladderWidth).toBe(CAGED_LADDER_LIMITS.ladderWidth.max);
    }

    // Entry stairs
    act(() => root?.unmount());
    host?.remove();
    {
      const { container, onUpdate } = renderInspector(makeShape("entryStairs"));
      const riseField = findFieldById(container, "stairsRise");
      commitText(riseField.textInput, "250");
      expect(onUpdate.mock.calls[0][0].stairsRise).toBe(250);

      onUpdate.mockClear();
      commitText(riseField.textInput, "999");
      expect(onUpdate.mock.calls[0][0].stairsRise).toBe(ENTRY_STAIRS_LIMITS.stairsRise.max);
    }

    // Grating platform
    act(() => root?.unmount());
    host?.remove();
    {
      const { container, onUpdate } = renderInspector(makeShape("gratingPlatform"));
      const lengthField = findFieldById(container, "platformLength");
      commitText(lengthField.textInput, "500");
      expect(onUpdate.mock.calls[0][0].platformLength).toBe(500);

      onUpdate.mockClear();
      commitText(lengthField.textInput, "5000");
      expect(onUpdate.mock.calls[0][0].platformLength).toBe(GRATING_PLATFORM_LIMITS.platformLength.max);
    }
  });

  it("matches honeycomb cell size and wall thickness minima and typed maxima to honeycombGeometry", () => {
    const { container, onUpdate } = renderInspector(makeShape("honeycomb", { honeycombCellSize: 8, honeycombWallThickness: 1.6 }));

    const cellField = findFieldById(container, "honeycombCellSize");
    expect(Number(cellField.rangeInput.min)).toBe(MIN_HONEYCOMB_CELL_SIZE);
    commitText(cellField.textInput, "2");
    expect(onUpdate.mock.calls[0][0].honeycombCellSize).toBe(MIN_HONEYCOMB_CELL_SIZE);

    onUpdate.mockClear();
    commitText(cellField.textInput, "500");
    expect(onUpdate.mock.calls[0][0].honeycombCellSize).toBe(MAX_HONEYCOMB_CELL_SIZE);

    onUpdate.mockClear();
    const wallField = findFieldById(container, "honeycombWallThickness");
    expect(Number(wallField.rangeInput.min)).toBe(MIN_HONEYCOMB_WALL_THICKNESS);
    commitText(wallField.textInput, "0.4");
    expect(onUpdate.mock.calls[0][0].honeycombWallThickness).toBe(MIN_HONEYCOMB_WALL_THICKNESS);

    onUpdate.mockClear();
    commitText(wallField.textInput, "200");
    expect(onUpdate.mock.calls[0][0].honeycombWallThickness).toBe(MAX_HONEYCOMB_WALL_THICKNESS);
  });

  it("matches hinge width minimum and pin/leaf maxima to hingeGeometry", () => {
    const tinyHinge = makeShape("hinge", {
      width: 20,
      depth: 20,
      height: 2,
      hingeClearance: 0.5,
      hingePinDiameter: 0.2,
    });
    const plan = hingePlan(tinyHinge);
    const { container, onUpdate } = renderInspector(tinyHinge);

    const widthField = findFieldById(container, "width");
    expect(Number(widthField.rangeInput.min)).toBe(MIN_HINGE_WIDTH);
    commitText(widthField.textInput, "0.2");
    expect(onUpdate.mock.calls[0][0].width).toBe(MIN_HINGE_WIDTH);

    const pinField = findFieldById(container, "hingePinDiameter");
    expect(Number(pinField.rangeInput.min)).toBe(MIN_HINGE_PIN_DIAMETER);
    expect(Number(pinField.rangeInput.max)).toBeCloseTo(hingeMaxPinDiameter(tinyHinge.height, plan.clearance), 6);

    const leafField = findFieldById(container, "hingeLeafThickness");
    const expectedLeafMax = hingeMaxLeafThickness(tinyHinge.height, plan.pinRadius * 2, plan.clearance, plan.style, plan.raised);
    expect(Number(leafField.rangeInput.max)).toBeCloseTo(expectedLeafMax, 6);
    expect(Number(leafField.rangeInput.min)).toBeLessThanOrEqual(Number(leafField.rangeInput.max));
  });

  it("clamps RangeProperty typedMax cleanly when wider than slider max", () => {
    const { host: container, root: mounted } = mount();
    const onChange = vi.fn();
    act(() => {
      mounted.render(
        createElement(RangeProperty, {
          id: "stairsRise",
          label: "Rise",
          value: 20,
          min: 1,
          max: 100,
          typedMax: 400,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onChange,
        }),
      );
    });
    const input = container.querySelector<HTMLInputElement>('input[type="text"]')!;
    commitText(input, "250");
    expect(onChange).toHaveBeenLastCalledWith(250);
    commitText(input, "600");
    expect(onChange).toHaveBeenLastCalledWith(400);
  });
});
