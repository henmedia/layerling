// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SketchWorkspace, type SketchSelection } from "@/components/SketchWorkspace";
import { setLengthUnit } from "@/lib/measurementUnits";
import { SKETCH_TOUCH_REACH_PX } from "@/lib/sketchTouch";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let coarseMatches = false;
const coarseListeners = new Set<(event: MediaQueryListEvent) => void>();

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  window.matchMedia = ((query: string) => ({
    get matches() { return query.includes("pointer: coarse") ? coarseMatches : false; },
    media: query,
    addEventListener(_type: string, listener: (event: MediaQueryListEvent) => void) {
      if (query.includes("pointer: coarse")) coarseListeners.add(listener);
    },
    removeEventListener(_type: string, listener: (event: MediaQueryListEvent) => void) {
      coarseListeners.delete(listener);
    },
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

let cleanup: (() => void) | null = null;
beforeEach(() => {
  coarseMatches = false;
  coarseListeners.clear();
  setLengthUnit(DEFAULT_WORKPLANE_WORKSPACE);
});
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

function makeRect(width = 40, depth = 30): SketchProfile {
  return {
    points: [
      { id: "a", x: 0, z: 0, mode: "corner" },
      { id: "b", x: width, z: 0, mode: "corner" },
      { id: "c", x: width, z: depth, mode: "corner" },
      { id: "d", x: 0, z: depth, mode: "corner" },
    ],
    segments: [
      { id: "s1", startId: "a", endId: "b", kind: "line" },
      { id: "s2", startId: "b", endId: "c", kind: "line" },
      { id: "s3", startId: "c", endId: "d", kind: "line" },
      { id: "s4", startId: "d", endId: "a", kind: "line" },
    ],
  };
}

function mount(profile: SketchProfile) {
  const selected: SketchSelection = { kind: "multiple", pointIds: ["a", "b", "c", "d"], segmentIds: ["s1", "s2", "s3", "s4"] };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(h(SketchWorkspace, {
    profile,
    referenceShapes: [],
    tool: "select",
    activePointId: null,
    selected,
    measurement: null,
    pendingMeasurementStart: null,
    initialSnap: 1,
    initialWorkspace: DEFAULT_WORKPLANE_WORKSPACE,
    onPlanePoint: () => {},
    onAddPrimitive: () => {},
    onPointPress: () => {},
    onSelectSegment: () => {},
    onSelectMany: () => {},
    onToggleSelect: () => {},
    onSelectImage: () => {},
    onUpdateImage: () => {},
    onDeleteImage: () => {},
    onDeletePoint: () => {},
    onDeleteSegment: () => {},
    onMovePoint: () => {},
    onTransformPoints: () => {},
    onMoveHandle: () => {},
    onInsertPoint: () => {},
    onSetPointMode: () => {},
    onClearMeasurement: () => {},
    onMeasureTool: () => {},
    onCurveSegment: () => {},
    onStraightenSegment: () => {},
  } as never)));
  cleanup = () => {
    act(() => root.unmount());
    host.remove();
  };
  return host;
}

function measureEastHandleAndDepthPill(host: HTMLElement) {
  const handleE = host.querySelector<SVGRectElement>(".sketch-geometry-resize-handle.handle-e")!;
  const pills = [...host.querySelectorAll<SVGGElement>(".sketch-geometry-dimension.clickable")];
  const depthGroup = pills[1]!;
  const depthRect = depthGroup.querySelector<SVGRectElement>("rect")!;
  const match = /translate\(([-\d.e]+)\s+([-\d.e]+)\)/.exec(depthGroup.getAttribute("transform") ?? "")!;
  const pillCenterX = Number(match[1]);
  const pillHalfW = Number(depthRect.getAttribute("width")) / 2;
  const pillLeft = pillCenterX - pillHalfW;
  const handleX = Number(handleE.getAttribute("x"));
  const handleW = Number(handleE.getAttribute("width"));
  const handleRight = handleX + handleW;
  // handleSize = 12 * screenUnit
  const screenUnit = handleW / 12;
  const gapPx = (pillLeft - handleRight) / screenUnit;
  const centerOffsetPx = (pillCenterX - (handleX + handleW / 2)) / screenUnit;
  return { gapPx, centerOffsetPx, pillCenterX, handleRight, screenUnit };
}

describe("Audit gp35-66 (2): Sketch selection depth pill clears handle-e by 24 px on coarse pointer", () => {
  it("keeps the depth pill at least 24 px clear of the right handle on coarse pointers for short and wide labels", () => {
    coarseMatches = true;
    const host1 = mount(makeRect(40, 30));
    const shortLabel = measureEastHandleAndDepthPill(host1);
    expect(shortLabel.gapPx).toBeGreaterThanOrEqual(SKETCH_TOUCH_REACH_PX.handle - 1e-6);

    cleanup!();
    const host2 = mount(makeRect(40, 1234.56));
    const wideLabel = measureEastHandleAndDepthPill(host2);
    expect(wideLabel.gapPx).toBeGreaterThanOrEqual(SKETCH_TOUCH_REACH_PX.handle - 1e-6);
  });

  it("leaves the depth pill at its original 34 px offset for mouse pointers and updates on media change", () => {
    coarseMatches = false;
    const host = mount(makeRect(40, 30));
    const mouse = measureEastHandleAndDepthPill(host);
    expect(mouse.centerOffsetPx).toBeCloseTo(34, 5);

    coarseMatches = true;
    act(() => {
      coarseListeners.forEach((listener) => listener({ matches: true } as MediaQueryListEvent));
    });
    const afterCoarse = measureEastHandleAndDepthPill(host);
    expect(afterCoarse.gapPx).toBeGreaterThanOrEqual(SKETCH_TOUCH_REACH_PX.handle - 1e-6);

    coarseMatches = false;
    act(() => {
      coarseListeners.forEach((listener) => listener({ matches: false } as MediaQueryListEvent));
    });
    const backToMouse = measureEastHandleAndDepthPill(host);
    expect(backToMouse.centerOffsetPx).toBeCloseTo(34, 5);
  });
});
