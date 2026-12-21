import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import { ICON_TAG_LAYERS } from "@/lib/iconTag";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { flushSketchSolid } from "@/lib/flushSketch";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { SketchPoint, SketchProfile, SketchSegment, TagBack } from "@/types/layerling";

let runtime: ManifoldToplevel;
const rebuiltCalls: Array<{ back?: string; height: number; grow: number }> = [];

vi.mock("@/lib/editorMeshCore", async (original) => {
  const actual = await original<typeof import("@/lib/editorMeshCore")>();
  return { ...actual, getManifoldRuntime: async () => runtime };
});

vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchProfile: vi.fn(async (profile: SketchProfile, height: number) => {
    rebuiltCalls.push({ back: profile.back?.text, height, grow: profile.stroke?.width ?? 0 });
    if (profile.flush?.pocket || profile.back) {
      flushSketchSolid(runtime, profile, height);
    }
    return canonicalizeShape({
      id: "built",
      name: "Sketch",
      kind: "mesh",
      color: "#d41721",
      x: 0,
      z: 0,
      elevation: 0,
      width: 40 + 2 * (profile.stroke?.width ?? 0),
      depth: 40 + 2 * (profile.stroke?.width ?? 0),
      height,
      size: 40 + 2 * (profile.stroke?.width ?? 0),
      rotation: 0,
      sketchProfile: cloneSketchProfile(profile),
      sketchOperation: "extrude",
    });
  }),
}));

import { iconLayerStack, layeredIconShape } from "@/lib/editorTextTags";

function square(size: number): SketchProfile {
  const half = size / 2;
  const points: SketchPoint[] = [
    { id: "a", x: -half, z: -half },
    { id: "b", x: half, z: -half },
    { id: "c", x: half, z: half },
    { id: "d", x: -half, z: half },
  ];
  const segments: SketchSegment[] = points.map((p, i) => ({
    id: `s${i}`,
    kind: "line",
    startId: p.id,
    endId: points[(i + 1) % points.length].id,
  }));
  return { points, segments };
}

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

describe("Audit gp19-39: layeredIconShape reuses unchanged layers across restoreGroupedChildren calls", () => {
  it("only rebuilds the bottom layer when editing back text on a bundled 3-layer icon tag", async () => {
    const area = square(40);
    const place = { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
    const initial = await layeredIconShape(area, ICON_TAG_LAYERS, place, [], "icon-reuse", { locked: false, hidden: false, name: "Reuse" });

    // Mirror LayerlingEditor.tsx:19476 + 19503: stack.ids and previous come from two separate restoreGroupedChildren calls.
    const stack = iconLayerStack(initial)!;
    const previous = restoreGroupedChildren(initial);
    expect(stack.ids[0]).not.toBe(previous[0].id);
    const back: TagBack = { text: "06 30", size: 4, depth: 0.8 };
    rebuiltCalls.length = 0;

    const updated = await layeredIconShape(area, stack.layers, stack.place, stack.ids, initial.id, initial, stack.keyring, stack.flush, back, previous);
    expect(updated.groupedShapes).toHaveLength(3);
    // Only the bottom layer (with back text) should be rebuilt; top and middle are unchanged and reused.
    expect(rebuiltCalls).toHaveLength(1);
    expect(rebuiltCalls[0].back).toBe("06 30");
  });

  it("does not reuse a mirrored, textured, painted, or back-text layer as unchanged", async () => {
    const area = square(40);
    const place = { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 };
    const initial = await layeredIconShape(area, ICON_TAG_LAYERS, place, [], "icon-guard", { locked: false, hidden: false, name: "Guard" });

    const stack = iconLayerStack(initial)!;
    const previous = restoreGroupedChildren(initial).map((part, index) => {
      if (index === 0) return { ...part, mirrorX: true };
      if (index === 1) return { ...part, paint: [{ color: "#00ff00", points: [0, 0, 0] }] as never };
      return part;
    });
    rebuiltCalls.length = 0;

    await layeredIconShape(area, stack.layers, stack.place, stack.ids, initial.id, initial, stack.keyring, stack.flush, null, previous);
    // Top (mirrored) and middle (painted) must rebuild; only bottom is safe to reuse.
    expect(rebuiltCalls).toHaveLength(2);

    // Back-text layer must also rebuild even when its stored profile matches (fonts may have loaded since).
    const back: TagBack = { text: "Hi", size: 4, depth: 0.8 };
    const withBack = await layeredIconShape(area, stack.layers, stack.place, stack.ids, initial.id, initial, stack.keyring, stack.flush, back, previous);
    const backStack = iconLayerStack(withBack)!;
    const backPrev = restoreGroupedChildren(withBack);
    rebuiltCalls.length = 0;
    await layeredIconShape(area, backStack.layers, backStack.place, backStack.ids, withBack.id, withBack, backStack.keyring, backStack.flush, back, backPrev);
    expect(rebuiltCalls).toHaveLength(1);
    expect(rebuiltCalls[0].back).toBe("Hi");
  });
});
