// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { shouldShowStudUnit } from "@/components/workplane/UnitsSwitch";
import { setLengthUnit } from "@/lib/measurementUnits";
import {
  DEFAULT_SNAP_GRID,
  DEFAULT_WORKPLANE_WORKSPACE,
  snapGridForUnits,
  workplaneSettingsFingerprint,
  workspaceForUnits,
  workspaceHydrationSyncDecision,
} from "@/lib/workplaneSettings";
import type { GridSize, SketchProfile, WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (typeof globalThis.PointerEvent === "undefined") {
    globalThis.PointerEvent = MouseEvent as unknown as typeof PointerEvent;
  }
  if (typeof SVGSVGElement !== "undefined") {
    if (!SVGSVGElement.prototype.createSVGPoint) {
      SVGSVGElement.prototype.createSVGPoint = function () {
        return {
          x: 0,
          y: 0,
          matrixTransform() {
            return { x: this.x, y: this.y };
          },
        } as unknown as DOMPoint;
      };
    }
    if (!SVGSVGElement.prototype.getScreenCTM) {
      SVGSVGElement.prototype.getScreenCTM = function () {
        return {
          a: 1, b: 0, c: 0, d: 1, e: 0, f: 0,
          inverse() { return this; },
        } as unknown as DOMMatrix;
      };
    }
  }
});

let root: Root | null = null;
let host: HTMLElement | null = null;

beforeEach(() => {
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});

function mount(element: ReturnType<typeof createElement>) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(element));
  return { host, root: root! };
}

function setInput(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const oneInchSquare: SketchProfile = {
  points: [
    { id: "p1", x: 0, z: 0, mode: "corner" },
    { id: "p2", x: 25.4, z: 0, mode: "corner" },
    { id: "p3", x: 25.4, z: 25.4, mode: "corner" },
    { id: "p4", x: 0, z: 25.4, mode: "corner" },
  ],
  segments: [
    { id: "s1", startId: "p1", endId: "p2", kind: "line" },
    { id: "s2", startId: "p2", endId: "p3", kind: "line" },
    { id: "s3", startId: "p3", endId: "p4", kind: "line" },
    { id: "s4", startId: "p4", endId: "p1", kind: "line" },
  ],
};

function makeProps(overrides: Partial<Parameters<typeof SketchWorkspace>[0]> = {}): Parameters<typeof SketchWorkspace>[0] {
  return {
    profile: oneInchSquare,
    referenceShapes: [],
    tool: "select" as SketchTool,
    activePointId: null,
    selected: null as SketchSelection,
    measurement: null,
    pendingMeasurementStart: null,
    operation: "extrude",
    onOperationChange: vi.fn(),
    extrudeHeight: 25.4,
    onExtrudeHeightChange: vi.fn(),
    onPlanePoint: vi.fn(),
    onAddPrimitive: vi.fn(),
    onPointPress: vi.fn(),
    onSelectSegment: vi.fn(),
    onSelectMany: vi.fn(),
    onToggleSelect: vi.fn(),
    onSelectImage: vi.fn(),
    onUpdateImage: vi.fn(),
    onDeleteImage: vi.fn(),
    onDeletePoint: vi.fn(),
    onDeleteSegment: vi.fn(),
    onMovePoint: vi.fn(),
    onTransformPoints: vi.fn(),
    onMoveHandle: vi.fn(),
    onInsertPoint: vi.fn(),
    onSetPointMode: vi.fn(),
    onClearMeasurement: vi.fn(),
    onMeasureTool: vi.fn(),
    ...overrides,
  };
}

function StatefulSketch({
  initialWorkspace = DEFAULT_WORKPLANE_WORKSPACE,
  initialSnap = DEFAULT_SNAP_GRID,
  showStuds,
  extraProps = {},
  onSettings,
}: {
  initialWorkspace?: WorkplaneWorkspaceSettings;
  initialSnap?: GridSize;
  showStuds?: boolean;
  extraProps?: Partial<Parameters<typeof SketchWorkspace>[0]>;
  onSettings?: (next: { workspace: WorkplaneWorkspaceSettings; snap: GridSize }) => void;
}) {
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [snap, setSnap] = useState<GridSize>(initialSnap);
  return createElement(SketchWorkspace, makeProps({
    initialWorkspace: workspace,
    initialSnap: snap,
    showStuds,
    onSnapChange: (nextSnap) => {
      setSnap(nextSnap);
      onSettings?.({ workspace, snap: nextSnap });
    },
    onUnitsChange: (units) => {
      const nextWorkspace = workspaceForUnits(workspace, units);
      const nextSnap = snapGridForUnits(units, snap);
      setWorkspace(nextWorkspace);
      setSnap(nextSnap);
      onSettings?.({ workspace: nextWorkspace, snap: nextSnap });
    },
    ...extraProps,
  }));
}

describe("Sketch mode unit switch (#3329)", () => {
  it("switches mm/in next to the snap grid and updates grid, dimension labels, extrusion height, and snap step", () => {
    const updates: Array<{ workspace: WorkplaneWorkspaceSettings; snap: GridSize }> = [];
    const { host: el } = mount(createElement(StatefulSketch, {
      extraProps: { selected: { kind: "segment", id: "s1" } },
      onSettings: (next) => updates.push(next),
    }));

    const unitButtons = () => [...el.querySelectorAll<HTMLButtonElement>(".grid-settings .snap-units button")];
    expect(unitButtons().map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([
      ["mm", "true"],
      ["in", "false"],
    ]);
    expect(el.querySelector(".grid-settings .snap-select-label")?.textContent).toBe("1.0 mm");
    expect(el.querySelector(".sketch-dimension-pill text")?.textContent).toBe("25.40");
    expect(el.querySelector<HTMLInputElement>(".sketch-extrude-height input")?.value).toBe("25.40");
    expect(el.querySelector(".sketch-extrude-height span")?.textContent).toBe("mm");

    const gridPositionsBefore = [...el.querySelectorAll(".sketch-grid line.major")].map((line) => line.getAttribute("x1") ?? line.getAttribute("y1"));

    // Switch to inches
    act(() => unitButtons()[1].click());

    expect(updates).toHaveLength(1);
    expect(updates[0].workspace.units).toBe("Imperial");
    expect(updates[0].workspace.scale).toBe("1:1 (inches)");
    expect(updates[0].snap).toBe("1/8 in");

    expect(unitButtons().map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([
      ["mm", "false"],
      ["in", "true"],
    ]);
    expect(el.querySelector(".grid-settings .snap-select-label")?.textContent).toBe("1/8 in");
    expect(el.querySelector(".sketch-dimension-pill text")?.textContent).toBe("1");
    expect(el.querySelector<HTMLInputElement>(".sketch-extrude-height input")?.value).toBe("1");
    expect(el.querySelector(".sketch-extrude-height span")?.textContent).toBe("in");

    const gridPositionsAfter = [...el.querySelectorAll(".sketch-grid line.major")].map((line) => line.getAttribute("x1") ?? line.getAttribute("y1"));
    expect(gridPositionsAfter).not.toEqual(gridPositionsBefore);

    // Switch back to mm
    act(() => unitButtons()[0].click());
    expect(updates[1].workspace.units).toBe("Metric (Default)");
    expect(updates[1].snap).toBe("1.0 mm");
    expect(el.querySelector(".grid-settings .snap-select-label")?.textContent).toBe("1.0 mm");
    expect(el.querySelector(".sketch-dimension-pill text")?.textContent).toBe("25.40");
    expect(el.querySelector(".sketch-extrude-height span")?.textContent).toBe("mm");
  });

  it("parses typed line lengths in the newly selected unit (e.g. 6.5 in -> 165.1 mm)", () => {
    const onPlanePoint = vi.fn();
    const { host: el } = mount(createElement(StatefulSketch, {
      extraProps: {
        tool: "line",
        activePointId: "p1",
        onPlanePoint,
      },
    }));

    // Switch to inches inside Sketch mode
    const inButton = el.querySelectorAll<HTMLButtonElement>(".grid-settings .snap-units button")[1];
    act(() => inButton.click());

    // Type "6.5" while drawing a line
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "6", bubbles: true, cancelable: true }));
    });
    const lengthInput = el.querySelector<HTMLInputElement>(".sketch-typed-line input");
    expect(lengthInput).toBeTruthy();
    const lengthLabelSpans = [...el.querySelectorAll(".sketch-typed-line label")[0]!.querySelectorAll("span")];
    expect(lengthLabelSpans.at(-1)?.textContent).toBe("in");

    setInput(lengthInput!, "6.5");
    act(() => {
      lengthInput!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });

    expect(onPlanePoint).toHaveBeenCalledTimes(1);
    const pt = onPlanePoint.mock.calls[0][0] as { x: number; z: number };
    expect(Math.hypot(pt.x, pt.z)).toBeCloseTo(6.5 * 25.4, 4);
  });

  it("shows the unit switch with scale and showStuds in the middle-click snap menu and focuses the new unit step", () => {
    const { host: el } = mount(createElement(StatefulSketch, {
      initialWorkspace: { ...DEFAULT_WORKPLANE_WORKSPACE, scale: "1:10 (centimeters)" },
      showStuds: true,
    }));

    // Bottom-right switch names the active scale (cm) and includes the stud button when showStuds is true.
    const bottomButtons = [...el.querySelectorAll<HTMLButtonElement>(".grid-settings .snap-units button")];
    expect(bottomButtons.map((button) => button.textContent)).toEqual(["cm", "in", ""]);
    expect(bottomButtons[0].title).toBe("1:10 (centimeters)");
    expect(bottomButtons[2].querySelector("svg")).not.toBeNull();

    // Open the middle-click snap menu on the sketch canvas.
    const canvas = el.querySelector<SVGSVGElement>(".sketch-plate-wrap svg")!;
    act(() => {
      canvas.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 1, clientX: 80, clientY: 90 }));
    });
    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, cancelable: true, button: 1, clientX: 80, clientY: 90 }));
    });

    const menu = document.querySelector<HTMLElement>(".snap-menu.snap-menu-at-pointer");
    expect(menu).toBeTruthy();
    const menuUnitButtons = [...menu!.querySelectorAll<HTMLButtonElement>(".snap-menu-title .snap-units button")];
    expect(menuUnitButtons.map((button) => button.textContent)).toEqual(["cm", "in", ""]);

    // Switching to inches inside the pointer menu keeps it open and focuses the new unit's selected step (1/8 in).
    act(() => menuUnitButtons[1].click());
    expect(document.querySelector(".snap-menu.snap-menu-at-pointer")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("1/8 in");
    expect(document.activeElement?.className).toBe("selected");
  });

  it("wires LayerlingEditor to pass onUnitsChange and showStuds to SketchWorkspace and keeps WorkplaneViewport hydration in sync", () => {
    const editorSrc = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSrc).toContain("workspaceForUnits(workspaceSettingsRef.current, units)");
    expect(editorSrc).toContain("snapGridForUnits(units, snapGridRef.current)");
    expect(editorSrc).toContain("shouldShowStudUnit(workspaceSettings.units, shapes)");
    expect(editorSrc).toContain("onUnitsChange={changeProjectUnits}");
    expect(editorSrc).toContain("showStuds={showStudUnits}");

    // Verify WorkplaneViewport hydration guard clears cleanly when returning from Sketch mode with Imperial units.
    const imperial = workspaceForUnits(DEFAULT_WORKPLANE_WORKSPACE, "Imperial");
    const imperialSnap = snapGridForUnits("Imperial", DEFAULT_SNAP_GRID);
    const hydratedFp = workplaneSettingsFingerprint(imperial, imperialSnap);
    const onMount = workspaceHydrationSyncDecision(hydratedFp, hydratedFp);
    expect(onMount).toEqual({ shouldSync: false, pendingFingerprint: null });

    // A subsequent switch back in 3D view is not swallowed.
    const backToMetric = workspaceForUnits(imperial, "Metric (Default)");
    const metricSnap = snapGridForUnits("Metric (Default)", imperialSnap);
    const nextFp = workplaneSettingsFingerprint(backToMetric, metricSnap);
    expect(workspaceHydrationSyncDecision(onMount.pendingFingerprint, nextFp)).toEqual({
      shouldSync: true,
      pendingFingerprint: null,
    });
    expect(shouldShowStudUnit("Imperial", [{ kind: "box" }])).toBe(false);
    expect(shouldShowStudUnit("Imperial", [{ kind: "brick" }])).toBe(true);
  });
});
