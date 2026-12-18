import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { MIN_SKADIS_JOINER, MIN_SKADIS_JOINER_PLATE, createSkadisGeometry } from "@/lib/skadisGeometry";
import { surfaceTextureRegionFromLasso } from "@/lib/surfaceTexture";
import { ARCH_PART_LIBRARY_ENTRIES, ARCH_PART_MODELS, archPartEntryPartCount } from "@/lib/archPartShape";
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import type { WorkplaneShape } from "@/types/layerling";

type Vec3 = [number, number, number];

/** A closed box standing on y = 0, two triangles a face, wound outward. */
function box(w: number, h: number, d: number): number[] {
  const p = (x: number, y: number, z: number): Vec3 => [(x - 0.5) * w, y * h, (z - 0.5) * d];
  const quads: Vec3[][] = [
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)],
    [p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0)],
    [p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1)],
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)],
    [p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)],
  ];
  return quads.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]);
}

const joiner = (patch: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "j", name: "Joiner", kind: "skadis", skadisPart: "joiner", skadisBoard: 5, x: 0, z: 0, elevation: 0, width: 60, height: 60, depth: 8, size: 60, color: "#888888",
  ...patch,
} as WorkplaneShape);

describe("Antigravity round 32, fork E", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("8.1: the Nordic Joiner's plate, the slot back's thickness and the T-Clip's board are lengths in the chosen unit", () => {
    for (const id of ["skadisJoinerPlate", "skadisRailDepth", "skadisTClipBoard", "skadisBoard", "width"]) expect(propertyUsesLengthUnit(id)).toBe(true);
    expect(propertyUsesLengthUnit("skadisPart")).toBe(false);
  });

  it("8.2: a joiner's box is never smaller than the joiner it builds, and a joiner within its range stays as it is", () => {
    const small = canonicalizeShape(joiner({ width: 30, height: 30, depth: 2 }));
    expect(small.width).toBe(MIN_SKADIS_JOINER);
    expect(small.height).toBe(MIN_SKADIS_JOINER);
    expect(small.depth).toBeCloseTo(5 + MIN_SKADIS_JOINER_PLATE, 9);
    // The box now matches the mesh, which is built at its least size whatever the box says.
    const mesh = createSkadisGeometry({ skadisPart: "joiner", width: 30, height: 30, depth: 2, skadisBoard: 5 } as never);
    mesh.computeBoundingBox();
    const size = mesh.boundingBox!.max.clone().sub(mesh.boundingBox!.min);
    expect(size.x).toBeCloseTo(small.width, 6);
    expect(size.y).toBeCloseTo(small.height, 6);
    expect(size.z).toBeCloseTo(small.depth, 6);
    const fine = joiner({ width: 60, height: 70, depth: 8 });
    expect(canonicalizeShape(fine)).toMatchObject({ width: 60, height: 70, depth: 8, x: 0, z: 0, elevation: 0 });
    // Other Wall-System parts are left to their own rules.
    const hook = canonicalizeShape({ ...joiner({ width: 30, height: 30, depth: 2 }), skadisPart: "hook" } as WorkplaneShape);
    expect(hook.width).toBe(30);
  });

  it("19.2: a lasso in the flat view finds the face also when the camera's position lies behind it", () => {
    const view = (y: number) => ({ origin: { x: 0, y, z: 0 }, right: { x: 1, y: 0, z: 0 }, up: { x: 0, y: 0, z: -1 }, forward: { x: 0, y: -1, z: 0 }, perspective: false });
    const outline: [number, number][] = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
    const start = { point: { x: 0, y: 20, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
    const above = surfaceTextureRegionFromLasso(box(20, 20, 20), start, view(60), outline);
    const inside = surfaceTextureRegionFromLasso(box(20, 20, 20), start, view(5), outline);
    expect(above).not.toBeNull();
    expect(inside).toEqual(above);
  });

  it("9: each building part tile counts its style's parts and is found by their names", () => {
    const total = ARCH_PART_LIBRARY_ENTRIES.reduce((sum, entry) => sum + archPartEntryPartCount(entry.id), 0);
    expect(total).toBe(ARCH_PART_MODELS.length);
    expect(archPartEntryPartCount("box")).toBe(0);
    const industrial = ARCH_PART_MODELS.find((model) => model.enName.includes("Crane"))!;
    const entry = ARCH_PART_LIBRARY_ENTRIES.find((e) => e.category === industrial.cat)!;
    expect(SHAPE_KEYWORDS[entry.id]).toEqual(expect.arrayContaining([industrial.name, industrial.enName]));
    // The style's own words stay first.
    expect(SHAPE_KEYWORDS["archPart-industrial"]?.[0]).toBe("factory");
    expect(SHAPE_KEYWORDS.box).toEqual(["cube", "block", "quader", "wuerfel", "würfel", "rechteck", "parallelepipedo", "cubo"]);
  });
});
