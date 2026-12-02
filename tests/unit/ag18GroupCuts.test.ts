import { pathToFileURL } from "node:url";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, exportFaceColors, multicolorExportSolids, splitBoreTube,
  splitShapeIfCrossed, splitShapesByPlane, type RebuildStretchedGroup,
} from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 18, points 2, 3 and 10b: a cut group, a group with a hole set as a hole and a tapered group were
 * opened into their parts for a cut (inner holes lost or reaching the neighbours, the taper dropped); a tapered box hole
 * on a fine body fell to the slow fallback; a tapered tube's bore took the tube's taper in millimetres and cut its wall
 * away; an intersection took a tube's bore for a crop hole; a split or stretch through a tube whose bore cuts its group
 * sealed the bore, and a hidden part came out shown; a twisted cut group coloured its parts off its body in 3MF.
 */

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function s(id: string, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, locked: false, hidden: false, ...extra } as unknown as WorkplaneShape;
}

function volume(shape: WorkplaneShape | null | undefined) {
  if (!shape) return Number.NaN;
  const mesh = meshForShape(shape);
  let total = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[ia], mesh.vertices[ib], mesh.vertices[ic]];
    total += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(total);
}

async function group(parts: WorkplaneShape[], id = "g") {
  const built = (await buildGroupedShapeFromSelection(parts, 1_000_000)).group;
  if (!built) throw new Error("no group");
  return { ...built, id, name: id };
}

const rebuild: RebuildStretchedGroup = async (original, parts) => {
  const built = (await buildGroupedShapeFromSelection(parts, 1_000_000)).group;
  return built ? { ...built, id: original.id, name: original.name } : { error: "not built" };
};

const atX = { axis: "x" as const, normal: [1, 0, 0] as [number, number, number], position: 0 };
const boreTube = (extra: Partial<WorkplaneShape> = {}) =>
  s("tube", { kind: "tube", width: 20, depth: 20, size: 20, height: 20, bevel: 4, tubeBoreHole: true, ...extra } as Partial<WorkplaneShape>);

describe("groups that stay whole in a cut", () => {
  it("keeps the inner hole of a group with a hole that is set as a hole", async () => {
    const ring = await group([s("outer", { width: 20, depth: 20, size: 20 }), s("inner", { hole: true })]);
    const cut = await group([s("plate", { width: 40, depth: 40, size: 40 }), { ...ring, hole: true }]);
    // 40 x 40 x 10 less the ring's 20 x 20 x 10 less its 10 x 10 x 10 hole.
    expect(volume(cut)).toBeCloseTo(13000, 0);
  });

  it("does not let a hole of a cut group reach the body beside it", async () => {
    // The hole of the inner group reaches 1 mm into where the box beside it stands; it cut only its own group.
    const inner = await group([s("a", { x: -5 }), s("h1", { x: 0.5, width: 4, depth: 4, size: 4, hole: true })], "inner");
    const cut = await group([inner, s("b", { x: 6.5 }), s("h2", { x: 9, width: 2, depth: 2, size: 2, hole: true })]);
    expect(volume(inner)).toBeCloseTo(940, 0);
    expect(volume(cut)).toBeCloseTo(940 + 960, 0);
  });

  it("keeps the taper of a tapered group cut by a hole", async () => {
    const plain = { ...(await group([s("c1", { x: -5, depth: 20, size: 20 }), s("c2", { x: 5, depth: 20, size: 20 })], "plain")), taperTopWidth: 10, taperTopDepth: 10 } as WorkplaneShape;
    const cut = await group([plain, s("hole", { width: 4, depth: 4, size: 4, hole: true })]);
    // A frustum 20 x 20 to 10 x 10, 10 high (2333.3), less the 4 x 4 x 10 hole.
    expect(volume(cut)).toBeCloseTo(2333.33 - 160, 0);
  });

  it("cuts a ball with a tapered box hole in the kernel, not the fallback", async () => {
    const ball = s("ball", { kind: "sphere", width: 24, depth: 24, height: 24, size: 24 } as Partial<WorkplaneShape>);
    const hole = s("hole", { width: 20, depth: 20, size: 20, height: 24, hole: true, taperTopWidth: 2, taperTopDepth: 2, taperBottomWidth: 4, taperBottomDepth: 4 } as Partial<WorkplaneShape>);
    const cut = await group([ball, hole]);
    expect((await buildGroupedShapeFromSelection([ball, hole], 1_000_000)).group?.id).toMatch(/^grouped-manifold-cut/);
    expect(volume(cut)).toBeGreaterThan(6900);
  });
});

describe("a tube whose bore is a hole", () => {
  it("narrows its bore by the tube's taper in proportion", async () => {
    const tube = boreTube({ taperTopWidth: 30, taperTopDepth: 30, taperBottomWidth: 20, taperBottomDepth: 20 } as Partial<WorkplaneShape>);
    const bore = splitBoreTube(tube)[1];
    // The bore is 12 of the tube's 20 mm.
    expect(bore.taperTopWidth).toBeCloseTo(18, 6);
    expect(bore.taperBottomWidth).toBeCloseTo(12, 6);
    expect(bore.taperTopDepth).toBeCloseTo(18, 6);
    const cut = await group([tube, s("plate", { width: 40, depth: 40, size: 40, height: 2 })]);
    // The tube's wall stands: more than the tube on its own, not the bare plate with a hole.
    expect(volume(cut)).toBeGreaterThan(volume(tube) + 2000);
  });

  it("is intersected as the tube it is: its bore is no crop hole", async () => {
    const tube = boreTube();
    const far = await buildIntersectionShapeFromSelection([tube, s("crop", { x: 100, hole: true, width: 20, depth: 40, size: 40, height: 30 })], 1_000_000);
    expect(far.group).toBeNull();
    expect(far.empty).toBe(true);
    const half = await buildIntersectionShapeFromSelection([tube, s("crop", { x: 10, hole: true, width: 20, depth: 40, size: 40, height: 30 })], 1_000_000);
    expect(volume(half.group)).toBeCloseTo(volume(tube) / 2, 0);
  });

  it("keeps the bore open through the plate when its group is split or stretched", async () => {
    const plated = await group([s("plate", { width: 40, depth: 40, size: 40, height: 2 }), boreTube()]);
    const split = await splitShapesByPlane([plated], atX, () => true, splitShapeIfCrossed, undefined, undefined, rebuild);
    if (split.status !== "done") throw new Error(split.status);
    const halves = split.replacements.get("g")!;
    expect(halves).toHaveLength(2);
    expect(halves.reduce((sum, half) => sum + volume(half), 0)).toBeCloseTo(volume(plated), 0);
    const stretched = await splitShapesByPlane([plated], atX, () => true, splitShapeIfCrossed, undefined, 10, rebuild);
    if (stretched.status !== "done") throw new Error(stretched.status);
    // The section at the plane: the plate beside the bore (2 x 28) and the two walls above it (2 x 4 x 18), 10 longer.
    expect(volume(stretched.replacements.get("g")![0])).toBeCloseTo(volume(plated) + 2000, 0);
  });
});

describe("a hidden part of a group split or stretched", () => {
  it("is no half of its own, and a plane that misses what is shown misses the group", async () => {
    const shown = await group([s("a", { x: -15 }), s("b", { x: 15, hidden: true })]);
    for (const stretch of [undefined, 10]) {
      const outcome = await splitShapesByPlane([shown], atX, () => true, splitShapeIfCrossed, undefined, stretch, rebuild);
      if (outcome.status !== "done") throw new Error(outcome.status);
      expect(outcome.replacements.has("g")).toBe(false);
      expect(outcome.splitCount).toBe(0);
    }
  });
});

describe("a twisted cut group in several colours", () => {
  it("colours its upper parts in the 3MF as the body twists them", async () => {
    const cut = await group([
      s("green", { color: "#00aa00", width: 40, depth: 20, size: 40 }),
      s("red", { color: "#ff0000", x: -10, width: 20, depth: 20, size: 20, elevation: 10 }),
      s("blue", { color: "#0000ff", x: 10, width: 20, depth: 20, size: 20, elevation: 10 }),
      s("hole", { width: 6, depth: 6, size: 6, height: 30, elevation: -5, hole: true }),
    ]);
    const twisted = { ...cut, multicolor: true, extrudeTwist: 90 } as WorkplaneShape;
    expect(twisted.importedMesh).toBeTruthy();
    const mesh = meshForShape(twisted);
    const solids = multicolorExportSolids(twisted)!;
    const colors = exportFaceColors(mesh, solids, "#00aa00");
    solids.forEach((solid) => solid.probe.geometry.dispose());
    const upper: Record<string, number> = {};
    mesh.faces.forEach((face, index) => {
      const y = face.reduce((sum, point) => sum + mesh.vertices[point][1] / 3, 0);
      if (y > 10.5) upper[colors[index]] = (upper[colors[index]] ?? 0) + 1;
    });
    expect(upper["#00aa00"] ?? 0).toBe(0);
    expect(Math.abs(upper["#ff0000"] - upper["#0000ff"]) / (upper["#ff0000"] + upper["#0000ff"])).toBeLessThan(0.05);
  });
});
