// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SketchWorkspace, type SketchSelection, type SketchTool } from "@/components/SketchWorkspace";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { orderedPaths } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mountWorkspace(profile: SketchProfile) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const props: Parameters<typeof SketchWorkspace>[0] = {
    profile,
    referenceShapes: [],
    tool: "select" as SketchTool,
    activePointId: null,
    selected: null as SketchSelection,
    measurement: null,
    pendingMeasurementStart: null,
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
  };
  act(() => root!.render(createElement(SketchWorkspace, props)));
  return host;
}

describe("Audit gp46-14: Sketch preview fill matches built regions when spurs attach", () => {
  it("fills a closed outline with an open spur attached while keeping orderedPaths unchanged", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 20, z: 0 },
        { id: "c", x: 20, z: 20 },
        { id: "d", x: 0, z: 20 },
        { id: "e", x: 30, z: 25 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "d", kind: "line" },
        { id: "s4", startId: "d", endId: "a", kind: "line" },
        { id: "spur", startId: "c", endId: "e", kind: "line" },
      ],
    };

    // orderedPaths itself stays unchanged (walks spur + loop as one open path).
    expect(orderedPaths(profile).every((path) => !path.closed)).toBe(true);
    expect(orderedCadSketchPaths(profile).filter((path) => path.closed)).toHaveLength(1);

    const el = mountWorkspace(profile);
    const fillPaths = [...el.querySelectorAll(".sketch-profile-fills path")];
    expect(fillPaths).toHaveLength(1);
    const d = fillPaths[0].getAttribute("d") ?? "";
    expect(d.match(/Z/g)).toHaveLength(1);
  });

  it("keeps a hole with an open spur attached cut out of the preview fill", () => {
    const profile: SketchProfile = {
      points: [
        { id: "o1", x: 0, z: 0 },
        { id: "o2", x: 40, z: 0 },
        { id: "o3", x: 40, z: 40 },
        { id: "o4", x: 0, z: 40 },
        { id: "h1", x: 10, z: 10 },
        { id: "h2", x: 30, z: 10 },
        { id: "h3", x: 30, z: 30 },
        { id: "h4", x: 10, z: 30 },
        { id: "sp", x: 20, z: 20 },
      ],
      segments: [
        { id: "os1", startId: "o1", endId: "o2", kind: "line" },
        { id: "os2", startId: "o2", endId: "o3", kind: "line" },
        { id: "os3", startId: "o3", endId: "o4", kind: "line" },
        { id: "os4", startId: "o4", endId: "o1", kind: "line" },
        { id: "hs1", startId: "h1", endId: "h2", kind: "line" },
        { id: "hs2", startId: "h2", endId: "h3", kind: "line" },
        { id: "hs3", startId: "h3", endId: "h4", kind: "line" },
        { id: "hs4", startId: "h4", endId: "h1", kind: "line" },
        { id: "hspur", startId: "h1", endId: "sp", kind: "line" },
      ],
    };

    const el = mountWorkspace(profile);
    const fillPaths = [...el.querySelectorAll(".sketch-profile-fills path")];
    expect(fillPaths).toHaveLength(1);
    const d = fillPaths[0].getAttribute("d") ?? "";
    // Both outer contour and inner hole contour must be present (two closed subpaths).
    expect(d.match(/Z/g)).toHaveLength(2);
  });
});
