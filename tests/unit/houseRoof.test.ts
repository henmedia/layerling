import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { HOUSE_ROOF_DEFAULTS, HOUSE_ROOF_KEYS, HOUSE_ROOF_LIMITS, HOUSE_ROOF_TYPES, houseRoofFaces, houseRoofFittedPitches, houseRoofHouse, houseRoofNaturalHeight, houseRoofSettings, type HouseRoofBox, type HouseRoofFields } from "@/lib/houseRoof";
import { houseRoofSettingsPatch, houseRoofUpdatePatch } from "@/lib/houseRoofEdit";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The house roof (Discussion #2924): six types of roof as closed convex bodies that fill their box, the pitch that
 * makes the height and follows the box, and the overhang round the house.
 */

type Point = { x: number; y: number; z: number };
const asset = libraryShapeAssets.find((entry) => entry.kind === "houseRoof")!;
const roof = (fields: Partial<WorkplaneShape> = {}) => makeShapeFromAsset(asset, { x: 10, z: -5, elevation: 30 }, fields as never);
const at = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...patch });

/** The volume of the closed faces, after checking that every edge is walked once each way: no gap and no doubled face. */
function closedVolume(faces: Point[][]) {
  const names = new Map<Point, number>();
  const name = (p: Point) => names.get(p) ?? (names.set(p, names.size), names.size - 1);
  const edges = new Set<string>();
  let volume = 0;
  for (const face of faces) {
    face.forEach((p, i) => {
      const q = face[(i + 1) % face.length];
      const key = `${name(p)}>${name(q)}`;
      expect(edges.has(key)).toBe(false);
      edges.add(key);
    });
    for (let i = 2; i < face.length; i += 1) {
      const [a, b, c] = [face[0], face[i - 1], face[i]];
      volume += (a.x * (b.y * c.z - b.z * c.y) + a.y * (b.z * c.x - b.x * c.z) + a.z * (b.x * c.y - b.y * c.x)) / 6;
    }
  }
  for (const edge of edges) expect(edges.has(edge.split(">").reverse().join(">"))).toBe(true);
  return volume;
}

const reach = (faces: Point[][], axis: "x" | "y" | "z") => {
  const values = faces.flat().map((p) => p[axis]);
  return [Math.min(...values), Math.max(...values)];
};

describe("the house roof's body", () => {
  it("is closed, faces out and fills its box for every type, size and setting, the limits included", () => {
    const boxes: HouseRoofBox[] = [
      { width: 88, depth: 64, height: 28 }, { width: 40, depth: 90, height: 20 }, { width: 50, depth: 50, height: 25 },
      { width: 3, depth: 200, height: 1 }, { width: 600, depth: 2, height: 90 }, { width: 0.5, depth: 0.5, height: 0.5 }, { width: 100, depth: 60, height: 0.4 },
    ];
    const settings: HouseRoofFields[] = [
      {}, { houseRoofEdge: 0 }, { houseRoofEdge: 100 }, { houseRoofPitch: 1 }, { houseRoofPitch: 80, houseRoofLowerPitch: 1 },
      { houseRoofBreak: 5, houseRoofHip: 5 }, { houseRoofBreak: 90, houseRoofHip: 95 }, { houseRoofPitch: 45, houseRoofLowerPitch: 45 },
    ];
    for (const houseRoofType of HOUSE_ROOF_TYPES) {
      for (const box of boxes) {
        for (const setting of settings) {
          const faces = houseRoofFaces({ houseRoofType, ...setting }, box);
          expect(closedVolume(faces), JSON.stringify({ houseRoofType, box, setting })).toBeGreaterThan(0);
          const tight = 1e-5 * Math.max(box.width, box.depth, box.height);
          expect(Math.abs(reach(faces, "x")[0] + box.width / 2)).toBeLessThan(tight);
          expect(Math.abs(reach(faces, "x")[1] - box.width / 2)).toBeLessThan(tight);
          expect(Math.abs(reach(faces, "z")[0] + box.depth / 2)).toBeLessThan(tight);
          expect(Math.abs(reach(faces, "z")[1] - box.depth / 2)).toBeLessThan(tight);
          expect(Math.abs(reach(faces, "y")[0])).toBeLessThan(tight);
          expect(Math.abs(reach(faces, "y")[1] - box.height), JSON.stringify({ houseRoofType, box, setting })).toBeLessThan(tight);
        }
      }
    }
  });

  it("has the faces and the volume of each type", () => {
    const box = { width: 100, depth: 60, height: 31 };
    const of = (houseRoofType: (typeof HOUSE_ROOF_TYPES)[number], extra: HouseRoofFields = {}) => houseRoofFaces({ houseRoofType, houseRoofEdge: 1, ...extra }, box);
    const slab = 100 * 60;
    // Underside, two eaves, two ends and the slopes.
    expect(of("gable")).toHaveLength(7);
    expect(closedVolume(of("gable"))).toBeCloseTo(slab + (60 * 30 * 100) / 2, 3);
    expect(of("shed")).toHaveLength(6);
    expect(closedVolume(of("shed"))).toBeCloseTo(slab + (60 * 30 * 100) / 2, 3);
    // A hip roof is the gable less a third of a prism of half the depth at each end.
    expect(of("hip")).toHaveLength(9);
    expect(closedVolume(of("hip"))).toBeCloseTo(slab + (60 * 30 * 40) / 2 + (60 * 60 * 30) / 3, 3);
    expect(of("halfHip")).toHaveLength(9);
    // The small slope takes 40 % of the gable from the top: 12 mm high, 24 mm wide, reaching 12 mm in.
    expect(closedVolume(of("gable")) - closedVolume(of("halfHip"))).toBeCloseTo((2 * (24 * 12 * 12)) / 6, 3);
    expect(of("gambrel")).toHaveLength(9);
    expect(of("mansard")).toHaveLength(13);
    expect(closedVolume(of("gambrel"))).toBeGreaterThan(closedVolume(of("gable")));
  });

  it("makes a pyramid of a hip roof over a square house, and turns the ridge along the longer side", () => {
    const top = (box: HouseRoofBox) => [...new Set(houseRoofFaces({ houseRoofType: "hip" }, box).flat())].filter((p) => p.y > box.height - 1e-6);
    expect(top({ width: 50, depth: 50, height: 20 })).toHaveLength(1);
    const [a, b] = top({ width: 40, depth: 90, height: 20 });
    expect(Math.abs(a.z - b.z)).toBeCloseTo(50, 6);
    expect(a.x).toBeCloseTo(0, 6);
    expect(b.x).toBeCloseTo(0, 6);
  });

  it("is high at the back and low at the front as a shed roof", () => {
    const high = houseRoofFaces({ houseRoofType: "shed" }, { width: 50, depth: 40, height: 20 }).flat().filter((p) => p.y > 19.99);
    expect(high.every((p) => Math.abs(p.z + 20) < 1e-6)).toBe(true);
  });
});

describe("the pitch, the overhang and the box", () => {
  it("starts as the default hip roof, as high as its pitch makes it", () => {
    const shape = roof();
    expect(shape).toMatchObject({ kind: "houseRoof", ...HOUSE_ROOF_DEFAULTS, width: 88, depth: 64 });
    expect(shape.height).toBeCloseTo(1 + 32 * Math.tan((40 * Math.PI) / 180), 9);
    expect(houseRoofHouse(shape, { width: 88, depth: 64 })).toEqual({ length: 80, width: 56 });
  });

  it("gives a roof asked for at a width and depth the height of its pitch, and one asked for at a height that height's pitch", () => {
    const wide = roof({ houseRoofType: "shed", houseRoofPitch: 45, width: 50, depth: 30 } as never);
    expect(wide.height).toBeCloseTo(31, 6);
    expect(at(roof({ houseRoofType: "gable", houseRoofPitch: 20, width: 50, depth: 30, height: 16 } as never), {}).houseRoofPitch).toBeCloseTo(45, 6);
  });

  it("follows the box with its pitch after a handle, and comes back to the same body", () => {
    const shape = roof({ houseRoofType: "gable" } as never);
    const higher = at(shape, { height: 33 });
    expect(higher.houseRoofPitch).toBeCloseTo(45, 9);
    expect(houseRoofNaturalHeight(higher, 88, 64)).toBeCloseTo(33, 9);
    expect(at(higher, { height: shape.height }).houseRoofPitch).toBeCloseTo(40, 9);
    // Once more changes nothing: the pitch is what the box gives.
    expect(houseRoofFittedPitches(higher, { width: 88, depth: 64, height: 33 }).houseRoofPitch).toBe(higher.houseRoofPitch);
    // Of a broken roof both parts follow, the lower one staying the steeper.
    const mansard = at(roof({ houseRoofType: "mansard" } as never), { height: 90 });
    expect(mansard.houseRoofPitch!).toBeGreaterThan(40);
    expect(mansard.houseRoofLowerPitch!).toBeGreaterThan(mansard.houseRoofPitch!);
    expect(houseRoofNaturalHeight(mansard, 88, 64)).toBeCloseTo(90, 6);
  });

  it("keeps the house when the overhang changes, and the pitch when the house does", () => {
    const shape = roof();
    const wider = at(shape, houseRoofSettingsPatch(shape, { houseRoofOverhang: 10 }));
    expect([wider.width, wider.depth]).toEqual([100, 76]);
    expect(wider.houseRoofPitch).toBeCloseTo(40, 9);
    expect(houseRoofHouse(wider, { width: 100, depth: 76 })).toEqual({ length: 80, width: 56 });
    const longer = at(shape, houseRoofSettingsPatch(shape, {}, { length: 120, width: 40 }));
    expect([longer.width, longer.depth]).toEqual([128, 48]);
    expect(longer.height).toBeCloseTo(1 + 24 * Math.tan((40 * Math.PI) / 180), 9);
    // A house smaller than nothing is never made.
    const small = at(shape, { width: 5, depth: 5 });
    expect(houseRoofSettingsPatch(small, { houseRoofOverhang: 0 })).toMatchObject({ width: 1, depth: 1 });
  });

  it("stays on its walls when a setting changes, also turned over", () => {
    for (const turn of [{}, { rotation: 30 }, { rotationX: 90 }, { rotationX: 40, rotationZ: 25 }]) {
      const shape = { ...roof(), ...turn };
      const under = (s: WorkplaneShape) => {
        const mesh = meshForShape(s);
        const corners = [...new Map(mesh.vertices.map((v) => [v.map((n) => n.toFixed(4)).join(), v])).values()];
        // The underside's middle is the middle of the four corners the roof stands on: the ones built at y = 0.
        const plain = meshForShape({ ...s, rotation: 0, rotationX: 0, rotationZ: 0, x: 0, z: 0, elevation: 0 });
        const low = [...new Map(mesh.vertices.map((v, i) => [corners.indexOf(v), i] as const).filter(([c]) => c >= 0)).values()].filter((i) => Math.abs(plain.vertices[i][1]) < 1e-6);
        return [0, 1, 2].map((axis) => low.reduce((sum, i) => sum + mesh.vertices[i][axis], 0) / low.length);
      };
      const next = at(shape, houseRoofSettingsPatch(shape, { houseRoofPitch: 60, houseRoofOverhang: 12 }));
      const a = under(shape);
      under(next).forEach((value, axis) => expect(value).toBeCloseTo(a[axis], 4));
    }
  });

  it("takes a size asked for together with a setting as it is", () => {
    const shape = roof();
    const wide = at(shape, houseRoofUpdatePatch(shape, { houseRoofPitch: 45, houseRoofType: "gable", depth: 40 }));
    expect([wide.width, wide.depth]).toEqual([88, 40]);
    expect(wide.height).toBeCloseTo(21, 6);
    const high = at(shape, houseRoofUpdatePatch(shape, { houseRoofType: "gable", height: 33 }));
    expect(high.height).toBe(33);
    expect(high.houseRoofPitch).toBeCloseTo(45, 6);
  });

  it("keeps its pitch when it is scaled", () => {
    const shape = roof({ houseRoofType: "gambrel" } as never);
    const result = scaleShapesByPercent([shape], 50, "each", () => 1000);
    if (!result.ok) throw new Error(result.reason);
    const half = at(shape, result.patches[0].patch);
    expect(half).toMatchObject({ width: 44, depth: 32, houseRoofOverhang: 2, houseRoofEdge: 0.5 });
    expect(half.houseRoofPitch).toBeCloseTo(shape.houseRoofPitch!, 6);
    expect(half.houseRoofLowerPitch).toBeCloseTo(shape.houseRoofLowerPitch!, 6);
  });

  it("brings settings within their limits, takes the limits themselves and never lets the lower part be the flatter one", () => {
    const saved = (fields: object) => normalizeShapeCustomizations({ houseRoof: fields } as never).houseRoof;
    for (const key of HOUSE_ROOF_KEYS) {
      if (key === "houseRoofType") continue;
      const { min, max } = HOUSE_ROOF_LIMITS[key];
      expect(saved({ [key]: min })?.[key]).toBe(min);
      expect(saved({ [key]: max })?.[key]).toBe(max);
    }
    expect(saved({ houseRoofType: "shed" })?.houseRoofType).toBe("shed");
    expect(saved({ houseRoofType: "dome" })?.houseRoofType).toBeUndefined();
    expect(houseRoofSettings({ houseRoofType: "mansard", houseRoofPitch: 60, houseRoofLowerPitch: 30 }).houseRoofLowerPitch).toBe(60);
    expect(houseRoofSettings({ houseRoofPitch: Number.NaN, houseRoofEdge: -3 })).toMatchObject({ houseRoofPitch: 40, houseRoofEdge: 0 });
  });

  it("is saved and opened with every setting, also at a pitch its handles made, and refuses nonsense", async () => {
    const shape = at(roof({ houseRoofType: "mansard", houseRoofBreak: 30 } as never), { height: 400 });
    const file = (body: WorkplaneShape) => exportLylProject({
      projectName: "Roof",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [body],
      history: [editorHistoryEntry([body], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const opened = (await importLylProject(await file(shape))).shapes[0];
    for (const key of [...HOUSE_ROOF_KEYS, "width", "depth", "height"] as const) expect(opened[key]).toEqual(shape[key]);
    await expect((async () => importLylProject(await file({ ...shape, houseRoofType: "dome" } as never)))()).rejects.toThrow(/houseRoofType/);
  });
});
