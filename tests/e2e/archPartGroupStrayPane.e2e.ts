import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { archPartIndexedBody, archPartNaturalSize } from "@/lib/archPartShape";
import { MODELS } from "@/lib/archParts/engine";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection, manifoldMeshToPositions, shapeToManifoldSolid, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { ManifoldSolid } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Issue #2899: a gable dormer set onto a roof and grouped with it got a stray triangle across the upper pane of its
 * window. The group was joined from the dormer's triangles, welded again by where their points lie; that glued points
 * the kernel had kept apart (where the dormer's roof only touches its walls, and along the hair-thin triangles of the
 * union), and the kernel mended the result by laying a triangle across the pane. A building part is now taken into
 * the kernel as it joined it, its triangles sharing their points.
 *
 * The check: every triangle of the joined body lies on the surface the view draws. A union only ever leaves out
 * surface (where parts overlap), so a triangle away from it is one the kernel made up. Reading a part in, the kernel
 * still tidies a few hair-thin triangles of three parts a little (up to 0.48 mm on the chimney, 0.25 mm on the gothic
 * twin lancet, 0.07 mm on the round-arched door; as before), so a part alone may stand up to a millimetre off; the
 * stray pane stood 2.1 mm off.
 */

let manifold: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
  // A group with a hole asks for the kernel by address.
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

type Vec = [number, number, number];

/** The distance from p to the triangle abc (closest point as in Ericson, Real-Time Collision Detection 5.1.5). */
function distanceToTriangle(p: Vec, a: Vec, b: Vec, c: Vec) {
  const sub = (u: Vec, v: Vec): Vec => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const dot = (u: Vec, v: Vec) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const to = (q: Vec) => Math.hypot(...sub(p, q));
  const along = (u: Vec, v: Vec, t: number): Vec => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return to(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return to(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(along(a, b, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return to(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(along(a, c, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return to(along(b, c, (d4 - d3) / (d4 - d3 + (d5 - d6))));
  const scale = 1 / (va + vb + vc);
  return to([a[0] + ab[0] * vb * scale + ac[0] * vc * scale, a[1] + ab[1] * vb * scale + ac[1] * vc * scale, a[2] + ab[2] * vb * scale + ac[2] * vc * scale]);
}

const corner = (positions: ArrayLike<number>, at: number): Vec => [positions[at], positions[at + 1], positions[at + 2]];

/** The triangles (nine numbers each) the shapes' meshes draw. */
function drawnSurface(shapes: WorkplaneShape[]) {
  const out: number[] = [];
  for (const shape of shapes) {
    const mesh = meshForShape(shape);
    for (const face of mesh.faces) for (const index of face) out.push(...mesh.vertices[index]);
  }
  return out;
}

/** How far the middle of the farthest triangle of `result` (from 0.05 mm² up) lies from the `surface`. */
function farthestFromSurface(result: ArrayLike<number>, surface: number[]) {
  let farthest = 0;
  for (let t = 0; t < result.length && farthest < 1; t += 9) {
    const a = corner(result, t), b = corner(result, t + 3), c = corner(result, t + 6);
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    if (Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2 < 0.05) continue;
    const middle: Vec = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    let nearest = Infinity;
    for (let s = 0; s < surface.length && nearest > 1e-3; s += 9) {
      const distance = distanceToTriangle(middle, corner(surface, s), corner(surface, s + 3), corner(surface, s + 6));
      // A degenerate triangle of the surface gives no distance; the ones around it do.
      if (distance >= 0) nearest = Math.min(nearest, distance);
    }
    farthest = Math.max(farthest, nearest);
  }
  return farthest;
}

/** The dormer and the roof of #2899: the dormer set onto the roof's right face with C (Cruise), as the reporter did. */
const dormer = {
  id: "dormer",
  name: "Building part",
  kind: "archPart",
  color: "#8b5242",
  hole: false,
  x: 32.52950108742574,
  z: 0,
  elevation: 17.35885966027988,
  size: 46.21455574035644,
  width: 33.40594100952148,
  depth: 46.21455574035644,
  height: 24.10663604736328,
  rotation: 51.34,
  rotationX: 90,
  rotationZ: 270,
  archPartModel: "satteldachgaube",
  archPartPotUpright: true,
} as WorkplaneShape;
const roof = {
  id: "roof",
  name: "Roof",
  kind: "polygon",
  color: "#3f9b8a",
  hole: false,
  x: 0,
  z: 0,
  elevation: 20,
  size: 100,
  width: 100,
  depth: 80,
  height: 40,
  rotation: 0,
  rotationX: 270,
  rotationZ: 0,
  sides: 3,
  polygonRoof: true,
} as WorkplaneShape;

describe("a building part joined with other parts (#2899)", () => {
  it("groups the gable dormer with its roof without a stray triangle in the window", async () => {
    const built = await buildGroupedShapeFromSelection([dormer, roof], 250000);
    expect(built.group).toBeTruthy();
    const display = buildGroupDisplayMesh(built.group!);
    expect(display).toBeTruthy();
    // The stray triangle stood 2.1 mm off the dormer's surface, across the upper right pane.
    expect(farthestFromSurface(display!.positions, drawnSurface([dormer, roof]))).toBeLessThan(0.01);
  });

  // Standing, set on a roof face as in #2899, turned every way, and stretched and mirrored.
  const poses: Partial<WorkplaneShape>[] = [
    {},
    { rotationX: 90, rotation: 51.34, rotationZ: 270 },
    { rotationX: 33, rotation: 17, rotationZ: 5 },
    { rotation: 120, mirrorX: true, width: 40, height: 30 },
  ];
  it.each(MODELS.map((model) => model.id))("takes %s into the kernel as the view draws it", (model) => {
    const base = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "archPart")!);
    const fields = { archPartModel: model };
    for (const pose of poses) {
      const shape = { ...base, ...archPartNaturalSize(fields), ...fields, hole: false, x: 12.3, z: -7.1, elevation: 17.36, ...pose } as WorkplaneShape;
      const created: ManifoldSolid[] = [];
      try {
        const solid = shapeToManifoldSolid(manifold, shape, created);
        expect(solid.status()).toBe("NoError");
        // A mirrored part turns inside out unless its triangles are turned round with it.
        expect(solid.volume()).toBeGreaterThan(0);
        expect(farthestFromSurface(manifoldMeshToPositions(solid.getMesh()), drawnSurface([shape])), JSON.stringify(pose)).toBeLessThan(1);
      } finally {
        new Set(created).forEach((solid) => solid.delete());
      }
    }
  });

  it("groups two gable dormers, their roof and the holes under them without a dent in a gable", async () => {
    // Pieces turned to the roof's pitch before they were joined left needles between them; read in again, one of them
    // folded over and took a corner of the gable with it, up to 1.5 mm deep.
    const fields = { archPartModel: "satteldachgaube", archPartScale: 60, archPartRoofAngle: 45, archPartPotUpright: true };
    const parts = [-22, 22].flatMap((x) => [
      { ...dormer, ...archPartNaturalSize(fields), ...fields, id: `dormer${x}`, x, z: 20.4626, elevation: 62.8259, rotation: 0, rotationX: 45, rotationZ: 0 },
      { id: `hole${x}`, name: "Box", kind: "box", color: "#ff0000", hole: true, x: x + 0.151, z: 13.1562, elevation: 47.8609, size: 14, width: 14, depth: 14, height: 16, rotation: 0, rotationX: 45 },
    ] as WorkplaneShape[]);
    const house = { ...roof, x: 0, z: -1.3762, elevation: 50, width: 90, size: 90, depth: 62, height: 31, rotationX: 0, sides: 3 } as WorkplaneShape;
    const built = await buildGroupedShapeFromSelection([...parts, house], 250000);
    expect(built.group).toBeTruthy();
    expect(farthestFromSurface(drawnSurface([built.group!]), drawnSurface([...parts, house]))).toBeLessThan(0.01);
  });

  // Turned onto the roof, a hair-thin triangle of the dormer's own mesh can come to fold over, and the kernel took the
  // corner of the gable beside it along: up to 0.87 mm deep, 50 mm³. Alone, on the plate, the dormer was whole.
  const turned = (archPartModel: string, archPartScale: number, archPartRoofAngle: number): WorkplaneShape[] => {
    const fields = { archPartModel, archPartScale, archPartRoofAngle, archPartPotUpright: true };
    const part = { ...dormer, ...archPartNaturalSize(fields), ...fields, x: 0, z: 0, elevation: 0, rotation: 0, rotationX: archPartRoofAngle, rotationZ: 0 } as WorkplaneShape;
    const box = (id: string, x: number, elevation: number, size: number, height: number, hole = false) => ({ id, name: "Box", kind: "box", color: "#3f9b8a", hole, x, z: 0, elevation, size, width: size, depth: size, height, rotation: 0 }) as WorkplaneShape;
    return [part, box("plate", 0, -6, 60, 8.3), box("hole", 20, -7, 6, 6, true), box("apart", 150, 0, 8, 8), box("again", -150, 0, 8, 8), box("hole again", -153, 3, 6, 6, true)];
  };
  it.each([
    ["spitzgaube", 45, 26], ["spitzgaube", 45, 32], ["spitzgaube", 45, 35], ["spitzgaube", 45, 44], ["spitzgaube", 87, 44],
    ["satteldachgaube", 45, 48], ["satteldachgaube", 45, 55], ["satteldachgaube", 60, 41], ["satteldachgaube", 87, 35],
  ])("groups a %s at 1:%i turned onto a roof of %i degrees without losing a piece", async (model, scale, angle) => {
    const [part, plate, hole, apart, again, holeAgain] = turned(model, scale, angle);
    const surface = drawnSurface([part, plate, hole, apart, again, holeAgain]);
    // Beside a body it does not touch, as the group is drawn.
    const beside = (await buildGroupedShapeFromSelection([part, apart], 250000)).group!;
    const drawn = { ...beside, kind: "mesh", importedMesh: buildGroupDisplayMesh(beside)!, groupedShapes: undefined } as WorkplaneShape;
    expect(farthestFromSurface(drawnSurface([drawn]), surface)).toBeLessThan(0.01);
    // Set into a plate with a hole beside it, and that group once more with another body and hole.
    const once = (await buildGroupedShapeFromSelection([part, plate, hole], 250000)).group!;
    expect(farthestFromSurface(drawnSurface([once]), surface)).toBeLessThan(0.01);
    const twice = (await buildGroupedShapeFromSelection([once, again, holeAgain], 250000)).group!;
    expect(farthestFromSurface(drawnSurface([twice]), surface)).toBeLessThan(0.01);
  });

  it("writes a pointed dormer standing in its roof whole to a file, ungrouped", async () => {
    const [part, plate] = turned("spitzgaube", 45, 44);
    const { meshes } = await unionOverlappingExportMeshes([part, plate], [meshForShape(part), meshForShape(plate)]);
    const file = meshes.flatMap((mesh) => mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner])));
    expect(farthestFromSurface(file, drawnSurface([part, plate]))).toBeLessThan(0.01);
  });

  it("joins only the dormer that would lose a piece another way, not a sound one beside it", async () => {
    const [sound, , hole] = turned("spitzgaube", 45, 31);
    const other = { ...turned("spitzgaube", 45, 44)[0], id: "other", x: 80 };
    const farHole = { ...hole, x: 0, z: 60, id: "far hole" };
    const box = { ...turned("spitzgaube", 45, 44)[3], x: 80 };
    const left = async (shapes: WorkplaneShape[]) => {
      const drawn = drawnSurface([(await buildGroupedShapeFromSelection(shapes, 250000)).group!]);
      return Array.from({ length: drawn.length / 9 }, (_, i) => drawn.slice(i * 9, i * 9 + 9)).filter((corners) => corners[0] < 40);
    };
    const [beside, alone] = [await left([sound, other, farHole]), await left([sound, box, farHole])];
    // The same triangles, in whatever order and from whichever corner the kernel lists them.
    const same = (a: number[], b: number[]) => [0, 3, 6].some((turn) => a.every((value, index) => Math.abs(value - b[(index + turn) % 9]) < 1e-3));
    expect(beside).toHaveLength(alone.length);
    expect(beside.filter((triangle) => !alone.some((were) => same(triangle, were)))).toEqual([]);
  });

  // One that came out whole before is what it was, triangle for triangle. The figures are those of version 1.212.0.
  it.each([["spitzgaube", 45, 31, 220, 1066357004], ["satteldachgaube", 45, 42, 254, 445875532], ["rundgaube", 87, 45, 522, -1294379626]])("leaves the group of a sound %s at 1:%i and %i degrees as it was", async (model, scale, angle, triangles, order) => {
    const [part, plate, hole] = turned(model, scale, angle);
    const { positions } = (await buildGroupedShapeFromSelection([part, plate, hole], 250000)).group!.importedMesh!;
    expect([positions.length / 9, positions.reduce((hash, value) => (Math.imul(hash, 31) + Math.round(value * 1e4)) | 0, 7)]).toEqual([triangles, order]);
  });

  // The sizes and pitches people build with: which needles a join leaves depends on them.
  const roofParts = MODELS.filter((model) => model.mount === "roof").map((model) => model.id);
  it.each(roofParts)("reads %s in again without losing a corner, at every scale and pitch", (model) => {
    for (const archPartScale of [45, 60, 87, 160]) {
      for (const archPartRoofAngle of [30, 38, 45, 52]) {
        const fields = { archPartModel: model, archPartScale, archPartRoofAngle, archPartPotUpright: true };
        const body = archPartIndexedBody({ ...fields, ...archPartNaturalSize(fields) })!;
        let volume = 0;
        for (let i = 0; i < body.corners.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => corner(body.points, body.corners[i + k] * 3));
          volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
        }
        const solid = manifold.Manifold.ofMesh(new manifold.Mesh({ numProp: 3, vertProperties: body.points, triVerts: body.corners }));
        try {
          expect(solid.status()).toBe("NoError");
          expect(Math.abs(solid.volume() - volume), JSON.stringify(fields)).toBeLessThan(0.02);
        } finally {
          solid.delete();
        }
      }
    }
  });

  // A body that reads in again unchanged stays as it was before the dent was mended, triangle for triangle: a saved
  // design keeps the numbers of the edges treated on it. The figures are those of version 1.211.0.
  it.each([
    ["satteldachgaube", 42, 532, 297733654],
    ["rundgaube", 42, 1778, 2122144596],
    ["cottage_reetgaube_eyebrow", 45, 1938, 262373513],
    ["schleppgaube", 30, 480, 170225266],
  ])("keeps the released mesh of a sound %s at %i degrees", (archPartModel, archPartRoofAngle, triangles, order) => {
    const fields = { archPartModel, archPartRoofAngle, archPartPotUpright: true };
    const { corners } = archPartIndexedBody({ ...fields, ...archPartNaturalSize(fields) })!;
    expect([corners.length / 3, corners.reduce((hash, value) => (Math.imul(hash, 31) + value) | 0, 7)]).toEqual([triangles, order]);
  });
});
