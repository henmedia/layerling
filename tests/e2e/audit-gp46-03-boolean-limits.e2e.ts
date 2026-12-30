import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import {
  buildGroupedShapeFromSelection,
  buildIntersectionShapeFromSelection,
} from "@/lib/editorBooleans";
import { getManifoldRuntime, meshDataPositions, meshForShape, positionsBoundaryEdges, type MeshData } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";

(globalThis as unknown as { window: unknown }).window = {
  location: { href: pathToFileURL(resolve("apps/web/public") + "/").href },
};

const LIMIT = 250_000;

let seq = 0;
function mk(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  seq += 1;
  const w = overrides.width ?? overrides.size ?? 20;
  const d = overrides.depth ?? overrides.size ?? 20;
  const h = overrides.height ?? 20;
  return canonicalizeShape({
    id: `gp46-03-${seq}`,
    name: `Part ${seq}`,
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    size: Math.max(w, d),
    width: w,
    depth: d,
    height: h,
    rotation: 0,
    locked: false,
    hidden: false,
    ...overrides,
  } as WorkplaneShape);
}

function meshVolume(mesh: MeshData): number {
  let vol = 0;
  for (const [i0, i1, i2] of mesh.faces) {
    const a = mesh.vertices[i0], b = mesh.vertices[i1], c = mesh.vertices[i2];
    vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return Math.abs(vol);
}

beforeAll(async () => {
  await getManifoldRuntime();
});

describe("Audit gp46-03: boolean operations at dimensional and touching limits", () => {
  it("computes thin 0.005..0.01 mm intersections cleanly and still treats touching/gapped pairs as empty", async () => {
    for (const eps of [0.005, 0.009, 0.01]) {
      const a = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 });
      const b = mk({ kind: "box", x: 20 - eps, z: 0, width: 20, depth: 20, height: 20 });
      const res = await buildIntersectionShapeFromSelection([a, b], LIMIT);
      expect(res.empty).toBe(false);
      expect(res.failureNotice).toBe("");
      expect(res.group).not.toBeNull();
      const m = meshForShape(res.group!);
      expect(positionsBoundaryEdges(meshDataPositions(m)).length).toBe(0);
      expect(meshVolume(m)).toBeCloseTo(eps * 20 * 20, 2);
    }

    // 3-body intersection overlapping by 0.01 mm
    const a = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 });
    const b = mk({ kind: "box", x: 19.99, z: 0, width: 20, depth: 20, height: 20 });
    const c = mk({ kind: "box", x: 10, z: 0, width: 20, depth: 20, height: 20 });
    const r3 = await buildIntersectionShapeFromSelection([a, b, c], LIMIT);
    expect(r3.empty).toBe(false);
    expect(r3.group).not.toBeNull();
    expect(meshVolume(meshForShape(r3.group!))).toBeCloseTo(4.0, 2);

    // Coplanar touching (0 overlap) and 1e-5 mm gap stay empty
    const touchA = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 });
    const touchB = mk({ kind: "box", x: 20, z: 0, width: 20, depth: 20, height: 20 });
    expect((await buildIntersectionShapeFromSelection([touchA, touchB], LIMIT)).empty).toBe(true);
    const gapB = mk({ kind: "box", x: 20.00001, z: 0, width: 20, depth: 20, height: 20 });
    expect((await buildIntersectionShapeFromSelection([touchA, gapB], LIMIT)).empty).toBe(true);
  });

  it("cuts holes cleanly in 0.01 mm thin plates and recognizes when a 0.01 mm plate is fully consumed", async () => {
    const thinPlate = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 0.01 });
    const cylHole = mk({ kind: "cylinder", x: 0, z: 0, width: 6, depth: 6, height: 0.01, hole: true });
    const resCyl = await buildGroupedShapeFromSelection([thinPlate, cylHole], LIMIT);
    expect(resCyl.group).not.toBeNull();
    expect(resCyl.group!.id).toMatch(/^grouped-manifold-cut-/);
    expect(meshVolume(meshForShape(resCyl.group!))).toBeCloseTo((400 - Math.PI * 9) * 0.01, 2);

    // Fully engulfed 0.01 mm plate must report consumed: true, not an error
    const engulfHole = mk({ kind: "cylinder", x: 0, z: 0, width: 40, depth: 40, height: 10, hole: true });
    const resConsumed = await buildGroupedShapeFromSelection([thinPlate, engulfHole], LIMIT);
    expect(resConsumed.group).toBeNull();
    expect(resConsumed.consumed).toBe(true);
  });

  it("cuts 0.01 mm thin box plates instead of skipping them in boxedBooleanMeshShape, and leaves grazed boxes alone", async () => {
    const thinPlate = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 0.01 });
    const boxHole = mk({ kind: "box", x: 0, z: 0, width: 6, depth: 6, height: 0.01, hole: true });
    const thinCut = await buildGroupedShapeFromSelection([thinPlate, boxHole], LIMIT);
    expect(thinCut.group).not.toBeNull();
    const thinMesh = meshForShape(thinCut.group!);
    expect(positionsBoundaryEdges(meshDataPositions(thinMesh)).length).toBe(0);
    expect(meshVolume(thinMesh)).toBeCloseTo(3.64, 2);

    // Box hole engulfing a 0.01 mm thin box plate must report consumed: true, not return an uncut box
    const engulfBoxHole = mk({ kind: "box", x: 0, z: 0, width: 30, depth: 30, height: 10, hole: true });
    const resBoxConsumed = await buildGroupedShapeFromSelection([thinPlate, engulfBoxHole], LIMIT);
    expect(resBoxConsumed.group).toBeNull();
    expect(resBoxConsumed.consumed).toBe(true);

    // A hole that only grazes a box leaves it as it was, so that a saved group is the same after a rebuild.
    for (const eps of [0.0002, 0.005]) {
      const solid = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 });
      const through = mk({ kind: "box", x: 0, z: 0, width: 6, depth: 6, height: 20, hole: true });
      const grazing = mk({ kind: "box", x: 0, z: 0, elevation: 20 - eps, width: 6, depth: 6, height: 5, hole: true });
      // Flush with the hole at its side, not cut by it.
      const aside = mk({ kind: "box", x: 13, z: 0, width: 20, depth: 20, height: 0.01 });
      const plain = await buildGroupedShapeFromSelection([solid, through], LIMIT);
      const cut = await buildGroupedShapeFromSelection([solid, through, grazing], LIMIT);
      expect(meshForShape(cut.group!).faces.length).toBe(meshForShape(plain.group!).faces.length);
      const withPlate = await buildGroupedShapeFromSelection([solid, aside, through], LIMIT);
      expect(withPlate.group!.id).toMatch(/^grouped-boolean-/);
    }

    // Normal box cut (> 0.01 mm) keeps boxedBooleanMeshShape fast path unchanged
    const normalSolid = mk({ kind: "box", x: 0, z: 0, width: 20, depth: 20, height: 20 });
    const normalHole = mk({ kind: "box", x: 0, z: 0, width: 6, depth: 6, height: 20, hole: true });
    const normalCut = await buildGroupedShapeFromSelection([normalSolid, normalHole], LIMIT);
    expect(normalCut.group).not.toBeNull();
    expect(normalCut.group!.id).toMatch(/^grouped-boolean-/);
  });
});
