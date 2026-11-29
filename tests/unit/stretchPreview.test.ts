import { beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * Stretch's preview in the Split panel (Discussion #2235): the worker's answer becomes the stretched parts to draw, and
 * the plane gets a dashed second outline as far away as the length, on the arrow's side, for a minus length too.
 */
const outcome = vi.hoisted(() => ({ value: null as unknown, calls: [] as Array<{ stretch: unknown; connectors: unknown }> }));
vi.mock("@/lib/editorBooleans", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorBooleans")>()),
  splitShapesByPlane: async (_targets: unknown, _plane: unknown, _stillCurrent: unknown, _splitOne: unknown, connectors: unknown, stretch: unknown) => {
    outcome.calls.push({ stretch, connectors });
    return outcome.value;
  },
}));

const box = { id: "box", kind: "box" } as unknown as WorkplaneShape;
const plane = { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: 5 };

describe("previewStretchOffThread", () => {
  beforeEach(() => {
    outcome.calls = [];
  });

  it("gives the stretched parts, asking for the length without connectors", async () => {
    const { previewStretchOffThread } = await import("@/lib/geometryWorker");
    const longer = { id: "box", kind: "box", width: 30 } as unknown as WorkplaneShape;
    const moved = { id: "hole", kind: "cylinder", hole: true } as unknown as WorkplaneShape;
    outcome.value = { status: "done", replacements: new Map([["box", [longer]], ["hole", [moved]]]), splitCount: 1, closedHoles: 0 };
    const parts = await previewStretchOffThread([box], plane, 20, new AbortController().signal);
    expect(parts).toEqual([longer, moved]);
    expect(outcome.calls).toEqual([{ stretch: 20, connectors: undefined }]);
  });

  it("shows nothing when the plane misses or the stretch fails", async () => {
    const { previewStretchOffThread } = await import("@/lib/geometryWorker");
    outcome.value = { status: "done", replacements: new Map(), splitCount: 0, closedHoles: 0 };
    expect(await previewStretchOffThread([box], plane, 20, new AbortController().signal)).toBeNull();
    outcome.value = { status: "failed", shape: box, error: "no" };
    expect(await previewStretchOffThread([box], plane, 20, new AbortController().signal)).toBeNull();
  });

  it("leaves text alone, which would be built on the page on every keystroke", async () => {
    const { previewStretchOffThread } = await import("@/lib/geometryWorker");
    const text = { id: "t", kind: "text" } as unknown as WorkplaneShape;
    expect(await previewStretchOffThread([text], plane, 20, new AbortController().signal)).toBeNull();
    expect(outcome.calls).toEqual([]);
  });
});

describe("syncSplitPlane's stretch end", () => {
  async function drawn(length: number | null) {
    const { syncSplitPlane } = await import("@/components/workplane/viewportScene");
    const { modelSplitPlane } = await import("@/lib/modelSplit");
    const splitPlane = modelSplitPlane([[0, 0, 0], [40, 20, 10]], "x", 10)!;
    const state = { splitLayer: new THREE.Group(), shapeLayer: new THREE.Group(), needsRender: false } as never;
    syncSplitPlane(state, splitPlane, false, [], null, length);
    let end: THREE.Object3D | undefined;
    (state as { splitLayer: THREE.Group }).splitLayer.traverse((child) => {
      if (child.name === "SplitStretchEnd") end = child;
    });
    return end;
  }

  it("draws the dashed outline the length away on the arrow's side", async () => {
    const end = await drawn(20);
    expect(end?.position.z).toBe(20);
    const border = end?.children.find((child) => child instanceof THREE.LineSegments) as THREE.LineSegments | undefined;
    expect(border?.material).toBeInstanceOf(THREE.LineDashedMaterial);
  });

  it("puts it on the arrow's side for a minus length too, where the slice ends", async () => {
    expect((await drawn(-15))?.position.z).toBe(15);
  });

  it("draws none for Split or a zero length", async () => {
    expect(await drawn(null)).toBeUndefined();
    expect(await drawn(0)).toBeUndefined();
  });
});
