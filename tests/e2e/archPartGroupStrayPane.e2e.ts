import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { archPartIndexedBody, archPartNaturalSize } from "@/lib/archPartShape";
import { MODELS } from "@/lib/archParts/engine";
import { buildGroupDisplayMesh, buildGroupedShapeFromSelection, manifoldMeshToPositions, shapeToManifoldSolid, unionOverlappingExportMeshes, withWholeArchParts } from "@/lib/editorBooleans";
import { boundsForShapes, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { automaticSideCount } from "@/lib/roundSideCount";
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

/** Where a group of these shapes stands and how large it is. */
const sizeOf = (shapes: WorkplaneShape[]) => {
  const { minX, maxX, minY, maxY, minZ, maxZ } = boundsForShapes(shapes);
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, elevation: minY, size: maxX - minX, width: maxX - minX, depth: maxZ - minZ, height: maxY - minY };
};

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

  // The kernel's own sphere has other faces than the drawn one: taken for the drawn one's, they hid the dent.
  it("groups a pointed dormer with a sphere it touches without losing a piece", async () => {
    const [part] = turned("spitzgaube", 45, 44);
    const ball = { ...part, id: "ball", name: "Sphere", kind: "sphere", archPartModel: undefined, rotationX: 0, elevation: -120, size: 120, width: 120, depth: 120, height: 120 } as WorkplaneShape;
    const group = (await buildGroupedShapeFromSelection([part, ball], 250000)).group!;
    const drawn = drawnSurface([group.importedMesh ? group : ({ ...group, kind: "mesh", importedMesh: buildGroupDisplayMesh(group)!, groupedShapes: undefined } as WorkplaneShape)]);
    const dormerOnly: number[] = [];
    for (let i = 0; i < drawn.length; i += 9) {
      const corners = drawn.slice(i, i + 9);
      if (![0, 3, 6].every((k) => Math.abs(Math.hypot(corners[k], corners[k + 1] + 60, corners[k + 2]) - 60) < 0.6)) dormerOnly.push(...corners);
    }
    expect(dormerOnly.length).toBeGreaterThan(900);
    expect(farthestFromSurface(dormerOnly, drawnSurface([part]))).toBeLessThan(0.01);
  });

  /** Runs `make` and gives the triangle counts of the meshes that were read in again as a group's, `refused` of them (counted from 1) thrown out as the kernel throws out a mesh that is no closed surface. */
  const readAgain = async (make: () => Promise<unknown>, refused = 0) => {
    const { Manifold } = await getManifoldRuntime();
    const ofMesh = Manifold.ofMesh;
    const counts: number[] = [];
    Manifold.ofMesh = (mesh) => {
      // A group's triangles come loose: each has three points of its own.
      if (mesh.numProp === 3 && Math.abs(mesh.tolerance - 1e-4) < 1e-6 && mesh.triVerts.every((corner, index) => corner === index)) {
        counts.push(mesh.triVerts.length / 3);
        if (counts.length === refused) throw new Error("Not manifold");
      }
      return ofMesh.call(Manifold, mesh);
    };
    try {
      await make();
    } finally {
      Manifold.ofMesh = ofMesh;
    }
    return counts;
  };

  it.each([1, 2])("still joins the dormer another way when the kernel refuses the mesh read in as number %i", async (refused) => {
    const [part, plate, hole] = turned("spitzgaube", 45, 44);
    let group: WorkplaneShape | undefined;
    const counts = await readAgain(async () => { group = (await buildGroupedShapeFromSelection([part, plate, hole], 250000)).group!; }, refused);
    expect(counts.length).toBeGreaterThan(refused);
    expect(farthestFromSurface(drawnSurface([group!]), drawnSurface([part, plate, hole]))).toBeLessThan(0.01);
  });

  /** Runs `make` while the look over for dents finds no memory for the mesh it reads in as number `at`, and says whether it came to that. */
  const withoutMemory = async (at: number, make: () => Promise<unknown>) => {
    const runtime = await getManifoldRuntime();
    const Mesh = runtime.Mesh;
    let asked = 0;
    // The mesh of the group's loose triangles is the one with that tolerance.
    runtime.Mesh = new Proxy(Mesh, { construct: (target, [given]) => {
      if (Math.abs((given.tolerance ?? 0) - 1e-4) < 1e-9 && (asked += 1) === at) throw new Error("out of memory");
      return new target(given);
    } });
    try {
      await make();
    } finally {
      runtime.Mesh = Mesh;
    }
    return asked >= at;
  };

  it("keeps the body joined as always when it cannot be looked over for dents", async () => {
    for (const shapes of [turned("satteldachgaube", 45, 42).slice(0, 3), turned("spitzgaube", 45, 44).slice(0, 3)]) {
      let group: WorkplaneShape | undefined;
      expect(await withoutMemory(1, async () => { group = (await buildGroupedShapeFromSelection(shapes, 250000)).group; })).toBe(true);
      // Joined by the kernel, not by the other way that is taken where the kernel gives nothing.
      expect(group?.id).toContain("grouped-manifold-cut");
    }
  });

  it("leaves an error of the join itself to the caller", async () => {
    const runtime = await getManifoldRuntime();
    const [dormer] = turned("spitzgaube", 45, 44);
    expect(() => withWholeArchParts(runtime, [dormer], [], () => { throw new Error("no memory to join"); })).toThrow("no memory to join");
  });

  it("joins the dormer the second way when the first cannot be looked over", async () => {
    const shapes = turned("spitzgaube", 45, 44).slice(0, 3);
    let group: WorkplaneShape | undefined;
    expect(await withoutMemory(2, async () => { group = (await buildGroupedShapeFromSelection(shapes, 250000)).group; })).toBe(true);
    expect(farthestFromSurface(drawnSurface([group!]), drawnSurface(shapes))).toBeLessThan(0.01);
  });

  it("does not look over a locked dormer beside what is cut", async () => {
    const [part, plate, hole] = turned("spitzgaube", 45, 44);
    expect(await readAgain(() => buildGroupedShapeFromSelection([{ ...part, locked: true }, plate, hole], 250000))).toEqual([]);
  });

  /** A block with one corner cut off and left open, as a mesh: the kernel closes it on the way in, the drawn mesh has no face there. */
  const openBlock = (x: number, elevation: number, z: number, size: number, cut: number) => {
    const h = size / 2;
    // The corner at -x, the top and -z is cut off from A over B to C.
    const [A, B, C]: Vec[] = [[-h + cut, size, -h], [-h, size - cut, -h], [-h, size, -h + cut]];
    const at = (px: number, py: number, pz: number): Vec => [px * h, py * size, pz * h];
    const fan = (...ring: Vec[]) => ring.slice(1, -1).flatMap((point, i) => [...ring[0], ...point, ...ring[i + 2]]);
    const positions = [
      ...fan(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)),
      ...fan(at(1, 1, 1), at(1, 1, -1), A, C, at(-1, 1, 1)),
      ...fan(at(1, 0, -1), at(-1, 0, -1), B, A, at(1, 1, -1)),
      ...fan(at(-1, 0, 1), at(-1, 1, 1), C, B, at(-1, 0, -1)),
      ...fan(at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1)),
      ...fan(at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1)),
    ];
    return { id: "block", name: "Block", kind: "mesh", color: "#3f9b8a", hole: false, x, z, elevation, size, width: size, depth: size, height: size, rotation: 0, importedMesh: { positions, sourceFormat: "stl", baseWidth: size, baseDepth: size, baseHeight: size, triangleCount: positions.length / 9 } } as WorkplaneShape;
  };
  /** How often the group's own mesh was read in again: a sound one once, each further time after another join. */
  const lookedOver = async (shapes: WorkplaneShape[]) => (await readAgain(() => buildGroupedShapeFromSelection(shapes, 250000))).filter((count) => count > 100).length;

  // The faces have to be those the join was made with, or a sound dormer is joined twice more for nothing and a dent stays.
  it("takes the face the kernel closed an open mesh with for no dent", async () => {
    const [sound, , hole] = turned("satteldachgaube", 45, 42);
    const block = openBlock(8, -9, 5, 20, 6);
    expect(await lookedOver([sound, block, { ...hole, x: 60 }])).toBe(1);
  });

  it("mends a dormer beside a face the kernel closed an open mesh with", async () => {
    const [dormer] = turned("spitzgaube", 45, 44);
    const block = openBlock(2, -14, 5, 20, 6);
    const group = (await buildGroupedShapeFromSelection([dormer, block], 250000)).group!;
    // The corner that was closed: the drawn block has no face there.
    const closed = [-2, 6, -5, -8, 0, -5, -8, 6, 1];
    expect(farthestFromSurface(drawnSurface([group]), [...drawnSurface([dormer, block]), ...closed])).toBeLessThan(0.01);
  });

  // A hole is padded by a hair before it cuts; at this size that gives it four sides more than the drawn one has.
  it.each(["cut", "bundle"])("takes the sides of a round hole at a step of its number of sides for no dent (%s)", async (how) => {
    const [sound, plate, hole] = turned("satteldachgaube", 45, 42);
    let size = 8;
    while (automaticSideCount(size, size) === automaticSideCount(size + 0.002, size + 0.002)) size += 0.0005;
    const round = { ...hole, kind: "cylinder", x: 0, z: 3, elevation: -8, size, width: size, depth: size, height: 40 } as WorkplaneShape;
    const peg = { ...plate, id: "peg", x: 60, elevation: 0, size: 8, width: 8, depth: 8, height: 8 } as WorkplaneShape;
    const pin = { ...hole, id: "pin", x: 62, elevation: 1, size: 3, width: 3, depth: 3, height: 9 } as WorkplaneShape;
    // Beside a bundle with a hole of its own the cut goes another way.
    const bundle = { ...peg, id: "bundle", kind: "mesh", groupOperation: "bundle", groupedShapes: [peg, pin], ...sizeOf([peg, pin]) } as WorkplaneShape;
    expect(await lookedOver(how === "cut" ? [sound, plate, round] : [sound, plate, round, bundle])).toBe(1);
  });

  /** A finely meshed wavy slab, as an imported terrain: `steps` * `steps` fields, 80 mm square, its top round `top`. */
  const terrain = (steps: number, x: number, top: number) => {
    const positions: number[] = [];
    const at = (i: number) => -40 + (80 * i) / steps;
    const height = (i: number, j: number) => top - 1.5 + Math.sin(i * 0.21) * Math.cos(j * 0.17);
    const field = (...[a, b, c, d]: Vec[]) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < steps; i += 1) {
      const [p, q] = [at(i), at(i + 1)];
      for (let j = 0; j < steps; j += 1) {
        const [r, s] = [at(j), at(j + 1)];
        field([p, height(i, j), r], [p, height(i, j + 1), s], [q, height(i + 1, j + 1), s], [q, height(i + 1, j), r]);
        field([p, 0, r], [q, 0, r], [q, 0, s], [p, 0, s]);
      }
      field([p, 0, -40], [p, height(i, 0), -40], [q, height(i + 1, 0), -40], [q, 0, -40]);
      field([q, 0, 40], [q, height(i + 1, steps), 40], [p, height(i, steps), 40], [p, 0, 40]);
      field([-40, 0, q], [-40, height(0, i + 1), q], [-40, height(0, i), p], [-40, 0, p]);
      field([40, 0, p], [40, height(steps, i), p], [40, height(steps, i + 1), q], [40, 0, q]);
    }
    const baseHeight = positions.reduce((most, value, index) => (index % 3 === 1 ? Math.max(most, value) : most), 0);
    return { id: "terrain", name: "Terrain", kind: "mesh", color: "#3f9b8a", hole: false, x, z: 0, elevation: 0, size: 80, width: 80, depth: 80, height: baseHeight, rotation: 0, importedMesh: { positions, sourceFormat: "stl", baseWidth: 80, baseDepth: 80, baseHeight, triangleCount: positions.length / 9 } } as WorkplaneShape;
  };

  it("finds the dent of a dormer standing on a finely meshed import", async () => {
    const [part] = turned("spitzgaube", 45, 44);
    const ground = terrain(200, 0, 4);
    const group = (await buildGroupedShapeFromSelection([part, ground], 250000)).group!;
    // The dormer above the ground, whose own triangles are too many to measure them all.
    const above = (positions: number[]) => positions.filter((_, index) => { const at = index - (index % 9); return Math.max(positions[at + 1], positions[at + 4], positions[at + 7]) > 4; });
    const seen = above(drawnSurface([group]));
    expect(seen.length).toBeGreaterThan(450);
    expect(farthestFromSurface(seen, drawnSurface([part]))).toBeLessThan(0.01);
  });

  it("reads only the dormer in again beside a finely meshed import it does not touch", async () => {
    const ground = terrain(100, 120, 20);
    const sound = await readAgain(() => buildGroupedShapeFromSelection([turned("satteldachgaube", 45, 42)[0], ground], 250000));
    // Once the import's own mesh, on its way into the kernel, and never again as a part of the group's.
    const own = ground.importedMesh!.triangleCount;
    expect(sound.filter((count) => count > 1000)).toEqual([own]);
    expect(sound).toHaveLength(2);
    const [part] = turned("spitzgaube", 45, 44);
    let group: WorkplaneShape | undefined;
    const dented = await readAgain(async () => { group = (await buildGroupedShapeFromSelection([part, ground], 250000)).group!; });
    expect(dented.filter((count) => count > 1000)).toEqual([own]);
    expect(dented.length).toBeGreaterThan(2);
    const left = drawnSurface([group!]);
    expect(farthestFromSurface(left.filter((_, index) => left[index - (index % 9)] < 40), drawnSurface([part]))).toBeLessThan(0.01);
  });

  it("does not look over a dormer in a closed group, which goes as that group's mesh", async () => {
    const [part, , hole, apart] = turned("spitzgaube", 45, 44);
    const inner = (await buildGroupedShapeFromSelection([part, { ...apart, x: 40, rotation: 20 }], 250000)).group!;
    const stretched = { ...inner, width: inner.width! * 1.3 } as WorkplaneShape;
    // Only the closed group's own mesh goes into the kernel, once.
    expect(await readAgain(() => buildGroupedShapeFromSelection([stretched, { ...apart, id: "third" }, { ...hole, x: 150, elevation: 2 }], 250000))).toHaveLength(1);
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
