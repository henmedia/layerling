// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ScalePercentPanel } from "@/components/workplane/ScalePercentPanel";
import { DEFAULT_SCALE_PERCENT_SETTINGS } from "@/components/workplane/panelDefaults";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Keep-shape zones: the switch in a simple body's properties, and the note in Scale by percent when zones take part. */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const cylinder = canonicalizeShape({
  id: "c1", name: "Cylinder", kind: "cylinder", color: "#d97813", x: 0, z: 0, elevation: 0,
  size: 10, width: 10, depth: 10, height: 10, rotation: 0,
});

function render(element: ReturnType<typeof createElement>) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(element));
  return container;
}

function inspector(shape: WorkplaneShape) {
  const updates: Array<Partial<WorkplaneShape>> = [];
  const panel = render(createElement(ShapeInspector, {
    shape,
    snap: DEFAULT_SNAP_GRID,
    snapOpen: false,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate: (patch: Partial<WorkplaneShape>) => updates.push(patch),
    onSnapChange: () => {},
    onSnapOpenChange: () => {},
  }));
  return { panel, updates };
}

const zoneSwitch = (panel: HTMLElement) => panel.querySelector<HTMLInputElement>("[data-testid=keep-shape-zone]");

describe("keep-shape zones", () => {
  it("makes a cylinder a see-through zone and back with the switch in its properties", () => {
    const { panel, updates } = inspector(cylinder);
    const toggle = zoneSwitch(panel)!;
    expect(toggle.checked).toBe(false);
    expect(panel.textContent).not.toContain("only the rest changes");
    act(() => toggle.click());
    expect(updates.at(-1)).toEqual({ keepShapeZone: true, transparent: true });
    const marked = inspector({ ...cylinder, keepShapeZone: true, transparent: true });
    expect(zoneSwitch(marked.panel)!.checked).toBe(true);
    expect(marked.panel.textContent).toContain("only the rest changes");
    act(() => zoneSwitch(marked.panel)!.click());
    expect(marked.updates.at(-1)).toEqual({ keepShapeZone: undefined });
  });

  it("offers to apply a taper or twist around the zones in the body", () => {
    let applied = 0;
    const tapered = canonicalizeShape({ ...cylinder, id: "b2", kind: "box", width: 40, depth: 40, size: 40, height: 40, taperTopWidth: 20, taperTopDepth: 20 } as WorkplaneShape);
    const updates: Array<Partial<WorkplaneShape>> = [];
    const panel = render(createElement(ShapeInspector, {
      shape: tapered,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: (patch: Partial<WorkplaneShape>) => updates.push(patch),
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      deformZones: 2,
      onDeformKeepingZones: () => { applied += 1; },
    }));
    const taperHeader = [...panel.querySelectorAll<HTMLButtonElement>("button.property-card-header")].find((header) => header.textContent?.startsWith("Taper"))!;
    if (taperHeader.getAttribute("aria-expanded") !== "true") act(() => taperHeader.click());
    const button = panel.querySelector<HTMLButtonElement>("[data-testid=deform-keeping-zones]")!;
    expect(button.textContent).toBe("Apply around keep-shape zones");
    expect(panel.textContent).toContain("Keep-shape zones in this body: 2.");
    act(() => button.click());
    expect(applied).toBe(1);
  });

  it("offers no zone on a body that cannot be one", () => {
    const { panel } = inspector(canonicalizeShape({ ...cylinder, kind: "torus" } as WorkplaneShape));
    expect(zoneSwitch(panel)).toBeNull();
  });

  it("names the zones taking part in Scale by percent", () => {
    const props = {
      targetName: "Case",
      count: 1,
      selectionSize: { width: 40, depth: 40, height: 10 },
      settings: { ...DEFAULT_SCALE_PERCENT_SETTINGS, percent: 150 },
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      error: null,
      onChange: () => {},
      onApply: () => {},
      onCancel: () => {},
    };
    const withZones = render(createElement(ScalePercentPanel, { ...props, zones: 2 }));
    expect(withZones.querySelector("[data-testid=scale-percent-zones]")?.textContent).toBe("Keep-shape zones taking part: 2. What lies in them keeps its size.");
    act(() => root?.unmount());
    container?.remove();
    const without = render(createElement(ScalePercentPanel, props));
    expect(without.querySelector("[data-testid=scale-percent-zones]")).toBeNull();
  });
});
