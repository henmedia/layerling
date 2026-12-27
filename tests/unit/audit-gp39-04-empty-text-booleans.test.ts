import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime, freeManifold } from "@/lib/manifoldHandle";
import { loadTextFonts } from "@/lib/textFonts";
import {
  buildBlendShapeFromSelection,
  buildGroupedShapeFromSelection,
  buildHullShapeFromSelection,
  cutterReachesBody,
  groupedShape,
  shapeToManifoldSolid,
} from "@/lib/editorBooleans";
import { canonicalizeShape } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  await loadTextFonts();
});

const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({
  width,
  align,
  join: "miter",
  cap: "flat",
});

const box = (more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    id: "box",
    name: "Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 10,
    ...more,
  } as WorkplaneShape);

const emptyText = (more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    id: "empty-text",
    name: "EmptyText",
    kind: "text",
    color: "#d97813",
    x: 0,
    z: 0,
    elevation: 0,
    width: 40,
    depth: 22,
    height: 4,
    size: 40,
    rotation: 0,
    text: "Ag",
    textStroke: stroke("shrink", 5),
    ...more,
  } as WorkplaneShape);

const volumeOf = (shape: WorkplaneShape): number => {
  const created: ReturnType<typeof runtime.Manifold.cube>[] = [];
  try {
    const solid = shapeToManifoldSolid(runtime, shape, created);
    expect(solid).not.toBeNull();
    expect(solid!.status()).toBe("NoError");
    return solid!.volume();
  } finally {
    new Set(created).forEach(freeManifold);
  }
};

describe("empty text holes in booleans, bundles, hull, blend, and cutterReachesBody", () => {
  it("groups a previously cut group (importedMesh) with an empty text hole without failing or changing volume", async () => {
    const host = (await buildGroupedShapeFromSelection([
      box({ id: "host", width: 40, depth: 40, height: 10 }),
      box({ id: "real-hole", hole: true, x: 10, width: 4, depth: 4, height: 20 }),
    ], 100_000)).group!;
    const before = volumeOf(host);

    const emptyNarrowHole = emptyText({ id: "empty-narrow-hole", hole: true, height: 12, elevation: -1 });
    const emptyFlushHole = emptyText({
      id: "empty-flush-hole",
      hole: true,
      height: 2,
      textStroke: stroke("shrink", 0.5),
      textFlush: { depth: 2, height: 2, pocket: { grow: 0 } },
    });
    const emptyCableHole = emptyText({
      id: "empty-cable-hole",
      hole: true,
      text: "-",
      width: 20,
      depth: 2,
      height: 3,
      size: 20,
      textStroke: stroke("shrink", 0.2),
      textCable: { diameter: 6, grip: 1.5, play: 0.2 },
    });

    for (const hole of [emptyNarrowHole, emptyFlushHole, emptyCableHole]) {
      const res = await buildGroupedShapeFromSelection([host, hole], 100_000);
      expect(res.group, hole.id).not.toBeNull();
      expect(res.consumed, hole.id).toBe(false);
      expect(res.group!.groupedShapes, hole.id).toHaveLength(2);
      expect(volumeOf(res.group!)).toBeCloseTo(before, 1);
    }

    // Real holes still cut into the same cut group normally.
    const realHole2 = box({ id: "real-hole-2", hole: true, x: -10, width: 4, depth: 4, height: 20 });
    const cut = await buildGroupedShapeFromSelection([host, realHole2], 100_000);
    expect(cut.group).not.toBeNull();
    expect(before - volumeOf(cut.group!)).toBeCloseTo(4 * 4 * 10, 0);
  });

  it("keeps bundle scope intact when grouped with an empty text outer hole, empty bundle hole, or empty bundle solid", async () => {
    const outerBox = box({ id: "outer", x: 0, width: 30, depth: 30, height: 10 });
    const emptyHole = emptyText({ id: "empty-h", hole: true, height: 12, elevation: -1 });

    // 1. Bundle with a real solid + real hole, grouped with outerBox + empty outer hole.
    const bundleReal: WorkplaneShape = {
      ...groupedShape([
        box({ id: "b-solid", x: 0, width: 10, depth: 10, height: 10 }),
        box({ id: "b-hole", hole: true, x: 0, width: 14, depth: 14, height: 12, elevation: -1 }),
      ])!,
      id: "bundle-real",
      groupOperation: "bundle",
    };
    const baseline = (await buildGroupedShapeFromSelection([bundleReal, outerBox], 100_000)).group!;
    const withEmptyOuter = await buildGroupedShapeFromSelection([bundleReal, outerBox, emptyHole], 100_000);
    expect(withEmptyOuter.group).not.toBeNull();
    expect(volumeOf(withEmptyOuter.group!)).toBeCloseTo(volumeOf(baseline), 1);

    // 2. Bundle whose only hole is an empty text hole, grouped with outerBox.
    const bundleEmptyHole: WorkplaneShape = {
      ...groupedShape([
        box({ id: "b2-solid", x: 0, width: 10, depth: 10, height: 10 }),
        emptyHole,
      ])!,
      id: "bundle-empty-hole",
      groupOperation: "bundle",
    };
    const emptyHoleGroup = await buildGroupedShapeFromSelection([bundleEmptyHole, outerBox], 100_000);
    expect(emptyHoleGroup.group).not.toBeNull();
    expect(volumeOf(emptyHoleGroup.group!)).toBeCloseTo(30 * 30 * 10, 1);

    // 3. Bundle whose only solid is an empty text + real hole, alongside a second real bundle and outerBox.
    const bundleEmptySolid: WorkplaneShape = {
      ...groupedShape([
        emptyText({ id: "b3-empty-solid" }),
        box({ id: "b3-hole", hole: true, x: 10, width: 4, depth: 4, height: 12, elevation: -1 }),
      ])!,
      id: "bundle-empty-solid",
      groupOperation: "bundle",
    };
    const bothBundles = await buildGroupedShapeFromSelection([bundleReal, bundleEmptySolid, outerBox], 100_000);
    expect(bothBundles.group).not.toBeNull();
    expect(volumeOf(bothBundles.group!)).toBeCloseTo(volumeOf(baseline) - 4 * 4 * 10, 0);
  });

  it("ignores empty text holes in Hull and Blend instead of failing", async () => {
    const a = box({ id: "a", x: -12, width: 10, depth: 10, height: 10 });
    const b = box({ id: "b", x: 12, width: 10, depth: 10, height: 10 });
    const emptyHole = emptyText({ id: "eh", hole: true, height: 12, elevation: -1 });

    const hullPlain = await buildHullShapeFromSelection([a, b], 100_000);
    const hullWithEmpty = await buildHullShapeFromSelection([a, b, emptyHole], 100_000);
    expect(hullWithEmpty.group).not.toBeNull();
    expect(volumeOf(hullWithEmpty.group!)).toBeCloseTo(volumeOf(hullPlain.group!), 1);

    const blendPlain = await buildBlendShapeFromSelection([a, b], 100_000, { detail: "coarse" });
    const blendWithEmpty = await buildBlendShapeFromSelection([a, b, emptyHole], 100_000, { detail: "coarse" });
    expect(blendWithEmpty.group).not.toBeNull();
    expect(volumeOf(blendWithEmpty.group!)).toBeCloseTo(volumeOf(blendPlain.group!), 1);
  });

  it("reports false from cutterReachesBody when either the body or the cutter is an empty text", () => {
    const solidBox = box({ id: "sb", width: 30, depth: 30, height: 10 });
    const emptyHole = emptyText({ id: "eh", hole: true, height: 12, elevation: -1 });
    const emptySolid = emptyText({ id: "es" });
    const realHole = box({ id: "rh", hole: true, width: 10, depth: 10, height: 12, elevation: -1 });

    expect(cutterReachesBody(solidBox, emptyHole)).toBe(false);
    expect(cutterReachesBody(emptySolid, realHole)).toBe(false);
    expect(cutterReachesBody(solidBox, realHole)).toBe(true);
  });
});
