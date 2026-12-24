// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let capturedSet: ((patch: Record<string, unknown>, opts?: { draft?: boolean }) => void) | null = null;
const pendingBuilds: Array<{ shapeId: string; deliver: (patch: Partial<WorkplaneShape>) => void }> = [];

vi.mock("@/lib/vase/vase-editors.mjs", () => ({
  profileEditor: (options: { set: (patch: Record<string, unknown>, opts?: { draft?: boolean }) => void }) => {
    capturedSet = options.set;
    return { el: document.createElement("div"), render: vi.fn(), fit: vi.fn(), dispose: vi.fn() };
  },
  sectionEditor: () => ({ el: document.createElement("div"), render: vi.fn(), fit: vi.fn(), dispose: vi.fn() }),
  twistEditor: () => ({ el: document.createElement("div"), render: vi.fn(), fit: vi.fn(), dispose: vi.fn() }),
}));

vi.mock("@/lib/vaseShape", () => ({
  cancelVaseOffThread: vi.fn(),
  vaseShapePatch: vi.fn(),
  vaseShapePatchOffThread: vi.fn(),
  vaseDrawingVase: (_shape: WorkplaneShape, settings: Record<string, unknown>) => settings,
  vaseDrawingSettings: (shape: WorkplaneShape) => ({ quality: "normal", ...(shape.vase as Record<string, unknown> | undefined) }),
  vaseDrawingPatch: (_shape: WorkplaneShape, settings: Record<string, unknown>) => ({ vase: settings as WorkplaneShape["vase"] }),
  vaseDrawingPatchOffThread: (shape: WorkplaneShape, settings: Record<string, unknown>, done: (patch: Partial<WorkplaneShape>) => void) => {
    pendingBuilds.push({ shapeId: shape.id, deliver: () => done({ vase: settings as WorkplaneShape["vase"] }) });
  },
}));

import { VaseDrawingWindow } from "@/components/workplane/VaseDrawingWindow";

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  capturedSet = null;
  pendingBuilds.length = 0;
  vi.restoreAllMocks();
});

function makeVase(id: string): WorkplaneShape {
  return {
    id,
    kind: "vase",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 80,
    width: 80,
    depth: 80,
    height: 120,
    color: "#3b82f6",
    rotation: 0,
    vase: { effect: "keine" } as WorkplaneShape["vase"],
  };
}

describe("Audit gp3-08a: VaseDrawingWindow binds off-thread updates to the originating shape", () => {
  it("delivers an in-flight off-thread build to vase-a's onUpdate even if props switch to vase-b before it finishes", () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onUpdateA = vi.fn();
    const onUpdateB = vi.fn();
    const onInteraction = vi.fn();

    act(() => {
      root!.render(createElement(VaseDrawingWindow, {
        shape: makeVase("vase-a"),
        disabled: false,
        onUpdate: onUpdateA,
        onInteractionActiveChange: onInteraction,
        onClose: vi.fn(),
      }));
    });

    expect(capturedSet).not.toBeNull();
    act(() => {
      capturedSet!({ profile: [[0, 30], [1, 40]] }, { draft: true });
      capturedSet!({ profile: [[0, 30], [1, 45]] }, { draft: false });
    });
    expect(pendingBuilds).toHaveLength(1);
    expect(pendingBuilds[0].shapeId).toBe("vase-a");

    // Simulate the 1-frame render with vase-b before ShapeInspector's useEffect closes VaseDrawingWindow.
    act(() => {
      root!.render(createElement(VaseDrawingWindow, {
        shape: makeVase("vase-b"),
        disabled: false,
        onUpdate: onUpdateB,
        onInteractionActiveChange: onInteraction,
        onClose: vi.fn(),
      }));
    });

    // Now vase-a's off-thread build finishes.
    act(() => {
      pendingBuilds[0].deliver({});
    });

    expect(onUpdateA).toHaveBeenCalledTimes(1);
    expect(onUpdateB).not.toHaveBeenCalled();
  });
});
