import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { beforeAll, describe, expect, it } from "vitest";
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/cadShell";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshForShape, type MeshData, type Vec3 } from "@/lib/editorMeshCore";
import { HOLLOW_GRID_PLAIN_ONLY, notOnGrid } from "@/lib/hollowGridLimits";
import { t } from "@/lib/i18n";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { exactBehindMesh, flatFaces, hollowedAsMesh, kernelGaveUpHollowing, meshHollowPositions, meshHollowRoute } from "@/lib/meshHollow";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { applySurfaceTexture, normalizeSurfaceTexture, surfaceTexturePositions } from "@/lib/surfaceTexture";
import { surfaceTexturedShape } from "@/lib/surfaceTextureShape";
import { localizedError } from "@/lib/userErrors";
import { shellNeedingRebuild, shellRebuildReference } from "@/lib/workplaneShapes";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

const catalog = (kind: string, over: Partial<WorkplaneShape> = {}): WorkplaneShape => ({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!), hole: false, ...over });
/** A cylinder of 20 mm tapered unevenly and cut at a slope: the kernel gives up on it after some 15 s. */
const leg = (over: Partial<WorkplaneShape> = {}) => catalog("cylinder", { taperTopWidth: 16, taperTopDepth: 20, slopeEnd: 12, slopeSide: "back", ...over });
const meshBody = (positions: number[]) => splitShapeFromWorldPositions(catalog("box"), positions, "mesh", "Mesh")!;
const asMesh = (shape: WorkplaneShape) => {
  const mesh = meshForShape(shape);
  return meshBody(mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v])));
};
/** A ball of bumps, 40 mm across: free form all over, no flat side. */
const pebble = () => {
  const across = 24, rings = 16;
  const at = (ring: number, step: number): Vec3 => {
    const a = (ring / rings) * Math.PI, b = ((step % across) / across) * 2 * Math.PI;
    const r = 20 * (1 + 0.12 * Math.sin(3 * b) * Math.sin(a) ** 2 + 0.06 * Math.cos(2 * a));
    return [r * Math.sin(a) * Math.cos(b), r * Math.cos(a), r * Math.sin(a) * Math.sin(b)];
  };
  const positions: number[] = [];
  for (let ring = 0; ring < rings; ring++) for (let step = 0; step < across; step++) {
    const [a, b, c, d] = [at(ring, step), at(ring + 1, step), at(ring + 1, step + 1), at(ring, step + 1)];
    if (ring > 0) positions.push(...a, ...d, ...b);
    if (ring < rings - 1) positions.push(...b, ...d, ...c);
  }
  return meshBody(positions);
};

/** The volume of a closed body; a body with an open edge has none here. */
function volumeOf(mesh: MeshData) {
  const solid = manifoldFromMeshData(runtime, mesh);
  expect(solid.status()).toBe("NoError");
  return solid.volume();
}
const meshOf = (positions: number[]): MeshData => {
  const vertices: Vec3[] = [];
  for (let i = 0; i < positions.length; i += 3) vertices.push([positions[i], positions[i + 1], positions[i + 2]]);
  return { vertices, faces: Array.from({ length: vertices.length / 3 }, (_, t) => [3 * t, 3 * t + 1, 3 * t + 2]) } as MeshData;
};
/** How far the corners of the cavity lie from the outside: the wall as a print gets it. `skip`: corners in an open side. */
function wallRange(outside: MeshData, positions: number[], skip: (p: THREE.Vector3) => boolean = () => false) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(outside.vertices.flat()), 3));
  geometry.setIndex(outside.faces.flat());
  const bvh = new MeshBVH(geometry);
  const p = new THREE.Vector3();
  let min = Infinity, max = 0;
  for (let i = 0; i < positions.length; i += 3) {
    p.set(positions[i], positions[i + 1], positions[i + 2]);
    const { distance } = bvh.closestPointToPoint(p)!;
    if (distance < 1e-3 || skip(p)) continue;
    min = Math.min(min, distance);
    max = Math.max(max, distance);
  }
  return { min, max };
}
async function hollowed(shape: WorkplaneShape, wall: number, sides: ShellSide[]) {
  const result = await meshHollowPositions(shape, wall, sides, {}, runtime);
  if (!("positions" in result)) throw new Error(JSON.stringify(result));
  return result.positions;
}

describe("hollowing a body on its mesh", { timeout: 60_000 }, () => {
  it("takes the cavity out of a box that belongs there", async () => {
    const box = asMesh(catalog("box", { width: 40, depth: 30, height: 20, size: 40 }));
    const positions = await hollowed(box, 2, ["top"]);
    const cavity = volumeOf(meshForShape(box)) - volumeOf(meshOf(positions));
    expect(Math.abs(cavity / (36 * 26 * 18) - 1)).toBeLessThan(0.01);
  });

  it.each([[2, ["bottom"]], [0.8, ["bottom"]], [2, ["top"]], [2, ["top", "bottom"]], [2, []]] as [number, ShellSide[]][])("hollows a tapered and sloped cylinder with walls of %s mm, open %s", async (wall, sides) => {
    const outside = meshForShape(leg());
    const positions = await hollowed(leg(), wall, sides);
    // At an open side the cavity runs into the face; the wall counts from a wall's width inside it.
    const slope = flatFaces(outside).filter(({ normal }) => normal.y > 0.5).sort((a, b) => b.area - a.area)[0];
    const { min, max } = wallRange(outside, positions, (p) => (sides.includes("bottom") && p.y < wall * 1.1) || (sides.includes("top") && slope.normal.dot(p) > slope.offset - wall * 1.6));
    expect(min).toBeGreaterThan(wall * 0.998);
    expect(max).toBeLessThan(wall * 1.12);
    expect(volumeOf(meshOf(positions))).toBeLessThan(volumeOf(outside) * 0.75);
  });

  it("opens the side of a body that stands a few degrees askew", async () => {
    const askew = leg({ rotationX: 358 });
    const open = volumeOf(meshOf(await hollowed(askew, 2, ["bottom"])));
    expect(open).toBeLessThan(volumeOf(meshOf(await hollowed(askew, 2, []))) - 300);
  });

  it("hollows a free form closed, and says so when a side has no flat face or the wall is too thick", async () => {
    const stone = pebble();
    const { min, max } = wallRange(meshForShape(stone), await hollowed(stone, 2, []));
    expect(min).toBeGreaterThan(2 * 0.998);
    expect(max).toBeLessThan(2 * 1.12);
    expect(await meshHollowPositions(stone, 2, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
    expect(await meshHollowPositions(stone, 19, [], {}, runtime)).toEqual({ tooThick: true });
  });

  it("hollows bodies that lie in each other as one, and keeps what lies loose in a cavity", async () => {
    const at = (kind: string, x: number, size: number, elevation = 0) => {
      const mesh = meshForShape(catalog(kind, { x, width: size, depth: size, height: size, size, elevation }));
      return mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v]));
    };
    // Two boxes of 30 mm, 20 mm apart: 50 x 30 x 30 together, so the cavity is 46 x 26 x 26 without a web between them.
    const pair = meshBody([...at("box", -10, 30), ...at("box", 10, 30)]);
    const positions = await hollowed(pair, 2, []);
    expect(Math.abs((50 * 30 * 30 - volumeOf(meshOf(positions))) / (46 * 26 * 26) - 1)).toBeLessThan(0.01);
    // A hollow box with a smaller box standing free inside: both get walls, the space between them stays empty.
    const inner = at("box", 0, 34, 3);
    for (let i = 0; i < inner.length; i += 9) for (let k = 0; k < 3; k++) [inner[i + 3 + k], inner[i + 6 + k]] = [inner[i + 6 + k], inner[i + 3 + k]];
    const nested = meshBody([...at("box", 0, 40), ...inner, ...at("box", 0, 20, 10)]);
    const before = 40 ** 3 - 34 ** 3 + 20 ** 3;
    expect(volumeOf(meshForShape(nested)) / before).toBeCloseTo(1, 3);
    const cavities = before - volumeOf(meshOf(await hollowed(nested, 1, [])));
    expect(Math.abs(cavities / (18 ** 3 + 38 ** 3 - 36 ** 3) - 1)).toBeLessThan(0.05);
  });

  it("opens a small mouth with a sharp border, and no facet of a ball", async () => {
    const box = (width: number, depth: number, height: number) => {
      const mesh = meshForShape(catalog("box", { width, depth, height, size: width }));
      return mesh.faces.flatMap((face) => face.flatMap((v) => mesh.vertices[v]));
    };
    // The mouth is 1 % of the footprint.
    const chimney = meshBody([...box(100, 100, 20), ...box(10, 10, 40)]);
    const open = volumeOf(meshOf(await hollowed(chimney, 2, ["top"])));
    expect(open).toBeLessThan(volumeOf(meshOf(await hollowed(chimney, 2, []))) - 50);
    // One corner of the mouth a hair higher: two faces in the mesh, one mouth all the same.
    const uneven = box(10, 10, 40).map((value, i, all) => (i % 3 === 1 && value > 39 && all[i - 1] > 0 && all[i + 1] > 0 ? value + 0.005 : value));
    const body = meshBody([...box(100, 100, 20), ...uneven]);
    const mouth = flatFaces(meshForShape(body)).filter(({ normal, offset }) => normal.y > 0.999 && offset > 30);
    expect(mouth).toHaveLength(2);
    expect(Math.abs(volumeOf(meshOf(await hollowed(body, 2, ["top"]))) - open)).toBeLessThan(50);
    expect(await meshHollowPositions(asMesh(catalog("sphere", { width: 40, depth: 40, height: 40, size: 40 })), 1, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
    // So fine that the facets at the pole have only each other for neighbours.
    const fine = new THREE.SphereGeometry(20, 256, 400).toNonIndexed().getAttribute("position").array;
    expect(await meshHollowPositions(meshBody(Array.from(fine)), 1, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
  });

  it("keeps the wall of a part that rises above a sloped open side", async () => {
    // A block with its top sloped, and a tower at the low end that rises above the slope's plane.
    const at = (x0: number, x1: number, z0: number, z1: number, left: number, right: number): number[] => {
      const v: Vec3[] = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [x0, left, z0], [x1, right, z0], [x1, right, z1], [x0, left, z1]];
      return [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4]].flatMap((face) => face.flatMap((i) => v[i]));
    };
    const body = meshBody([...at(-30, 30, -20, 20, 70, 30), ...at(10, 28, -12, 12, 69, 69)]);
    const read = manifoldFromMeshData(runtime, meshForShape(body));
    const outside = meshOf(manifoldMeshToPositions(runtime.Manifold.union(read.decompose()).getMesh()));
    const slope = flatFaces(outside).filter(({ normal }) => normal.y > 0.5 && normal.y < 0.999).sort((a, b) => b.area - a.area)[0];
    // Measured from the sides that stay closed: the open one is no wall.
    const walls = { ...outside, faces: outside.faces.filter((_, t) => !slope.triangles.has(t)) };
    const { min } = wallRange(walls, await hollowed(body, 1.5, ["top"]), (p) => p.y < 1e-3);
    expect(min).toBeGreaterThan(1.5 * 0.99);
  });

  it("refuses a wall that is no number", async () => {
    for (const wall of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(await meshHollowPositions(leg(), wall, [], {}, runtime)).toEqual({ failed: true });
  });
});

/** A cylinder with slanted grooves on its side, its ends flat. */
const grooved = (over: Partial<WorkplaneShape> = {}) => {
  const plain = asMesh(catalog("cylinder", over));
  const settings = normalizeSurfaceTexture({ pattern: "grooves", spacing: 4, depth: 0.6, detail: "coarse" });
  return surfaceTexturedShape(plain, surfaceTexturePositions(applySurfaceTexture(meshForShape(plain).faces.flatMap((face) => face.flatMap((v) => meshForShape(plain).vertices[v])), settings)), settings);
};

describe("a textured body with a side open", { timeout: 60_000 }, () => {
  it("keeps the wall up to the very rim", async () => {
    const outside = meshForShape(grooved());
    const lid = flatFaces(outside).filter(({ normal }) => normal.y > 0.999).sort((x, y) => y.area - x.area)[0];
    const { min } = wallRange({ ...outside, faces: outside.faces.filter((_, t) => !lid.triangles.has(t)) }, await hollowed(grooved(), 1.2, ["top"]));
    expect(min).toBeGreaterThan(1.2 * 0.985);
  });

  it.each([[2, ["top"]], [0.8, ["top"]], [2, []]] as [number, ShellSide[]][])("keeps its walls of %s mm under the grooves, open %s", async (wall, sides) => {
    const body = grooved();
    const outside = meshForShape(body);
    const positions = await hollowed(body, wall, sides);
    const { min, max } = wallRange(outside, positions, (p) => sides.includes("top") && p.y > 20 - wall * 1.1);
    expect(min).toBeGreaterThan(wall * 0.995);
    expect(max).toBeLessThan(wall * 1.25);
    expect(volumeOf(meshOf(positions))).toBeLessThan(volumeOf(outside) * 0.9);
  });

  it("is hollowed again at another size, also after saving and reloading", async () => {
    const body = grooved();
    const made = splitShapeFromWorldPositions(body, await hollowed(body, 2, ["top"]), body.id, body.name)!;
    const feature = { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const };
    const hollow: WorkplaneShape = { ...made, edgeResizeMode: "preserve", edgeTreatments: [feature], edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before: body, appliedFrame: edgeTreatmentAppliedFrame(made) }] };
    expect(hollowedAsMesh(hollow)).toBe(true);
    const loaded = (await importLylProject(await exportLylProject({
      projectId: "p", projectName: "Grooves", createdAt: 1, modifiedAt: 2, shapes: [hollow], history: [editorHistoryEntry([hollow], [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    }))).shapes[0];
    for (const kept of [hollow, loaded]) {
      const stale = { ...kept, width: 30, depth: 30, size: 30, height: 28 };
      const entry = shellNeedingRebuild(stale)!;
      expect(entry.feature).toMatchObject({ kind: "shell", amount: 2, openings: "top" });
      const before = restoreShapeBeforeEdgeTreatment(stale, shellRebuildReference(stale, entry));
      expect(before.surfaceTexture?.pattern).toBe("grooves");
      expect(meshHollowRoute(before)).toBe("mesh");
      const outside = meshForShape(before);
      const top = Math.max(...outside.vertices.map((v) => v[1]));
      expect(top).toBeCloseTo(28, 3);
      const { min, max } = wallRange(outside, await hollowed(before, entry.feature.amount, ["top"]), (p) => p.y > top - 2.2);
      expect(min).toBeGreaterThan(2 * 0.995);
      expect(max).toBeLessThan(2 * 1.25);
    }
  });

  it("does not leave a side shut that was asked for open", async () => {
    // A bottle whose neck is thinner than two walls: hollowing its belly alone would look like nothing went wrong.
    const profile = [[0, 0], [20, 0], [20, 20], [6, 34], [6, 44], [0, 44]];
    const at = (n: number, step: number): Vec3 => [profile[n][0] * Math.cos((step * Math.PI) / 16), profile[n][1], profile[n][0] * Math.sin((step * Math.PI) / 16)];
    const positions: number[] = [];
    for (let n = 0; n < profile.length - 1; n++) for (let step = 0; step < 32; step++) {
      const [a, b, c, d] = [at(n, step), at(n + 1, step), at(n + 1, step + 1), at(n, step + 1)];
      if (n > 0) positions.push(...a, ...c, ...d);
      if (n < profile.length - 2) positions.push(...a, ...b, ...c);
    }
    const bottle = meshBody(positions);
    expect(volumeOf(meshForShape(bottle))).toBeGreaterThan(0);
    expect(await meshHollowPositions(bottle, 7, ["top"], {}, runtime)).toEqual({ tooThick: true });
    expect(await meshHollowPositions(bottle, 7, [], {}, runtime)).toHaveProperty("positions");
    expect(await meshHollowPositions(bottle, 2, ["top"], {}, runtime)).toHaveProperty("positions");
  });
});

describe("level by level before the grid", { timeout: 60_000 }, () => {
  it("takes the grid only where a body is not one outline from end to end", async () => {
    expect(await meshHollowPositions(asMesh(catalog("box")), 2, ["top"], { levels: true }, runtime)).toMatchObject({ onGrid: false });
    expect(await meshHollowPositions(pebble(), 2, [], { levels: true }, runtime)).toMatchObject({ onGrid: true });
    expect(await meshHollowPositions(grooved(), 2, ["top"], { levels: true }, runtime)).toMatchObject({ onGrid: true });
  });
});

describe("what the grid does not make", () => {
  it("is refused by name, in the words of the panel", () => {
    expect(notOnGrid("round", { stack: 0, grid: null, dividers: null, floor: null, outward: false })).toEqual([]);
    const asked = notOnGrid("sharp", { stack: 4, grid: {}, dividers: {}, shelf: { width: 3 }, floor: 1 });
    expect(asked).toEqual(["sharp edges", "floor", "stack", "gridCells", "dividers", "shelf"]);
    expect(notOnGrid("sharp", { outward: true })).toEqual(["outward"]);
    const raw = `${HOLLOW_GRID_PLAIN_ONLY}: ${asked.join(", ")}`;
    for (const said of [cadModifierUserErrorMessage(raw), localizedError(raw)]) {
      for (const key of ["shell.edges", "shell.floorOwn", "shell.stack", "shell.grid", "shell.dividers", "shell.shelf"] as const) expect(said).toContain(t(key));
      expect(said).not.toContain("{");
    }
  });
});

describe("kernel or mesh", { timeout: 60_000 }, () => {
  it("leaves to the kernel all it may hollow exactly", () => {
    for (const shape of [catalog("cylinder"), asMesh(catalog("box")), leg({ slopeEnd: undefined }), leg({ taperTopWidth: 16, taperTopDepth: 16 }), catalog("box", { taperTopWidth: 12, slopeEnd: 10, slopeSide: "back" }), pebble()]) {
      expect(meshHollowRoute(shape)).toBe("kernel");
    }
    // An STL of a round body has many faces, but the kernel finds the cylinder, ball or cone in it.
    for (const kind of ["cylinder", "sphere", "cone", "entryStairs", "archPart"]) expect(meshHollowRoute(asMesh(catalog(kind)))).toBe("kernel");
    // Straight sides all round, however many: the kernel draws the outline in, texture or not.
    expect(meshHollowRoute({ ...asMesh(catalog("cylinder", { sides: 96 })), surfaceTexture: {} as WorkplaneShape["surfaceTexture"] })).toBe("kernel");
  });

  it("leaves a dense body to the kernel that has it exactly, such as a STEP import", () => {
    const dense = asMesh(catalog("torus", { sides: 96, tubeSegments: 48 } as Partial<WorkplaneShape>));
    const mesh = dense.importedMesh!;
    const many = { ...dense, importedMesh: { ...mesh, positions: Array.from({ length: Math.ceil(4001 / (mesh.positions.length / 9)) }, () => Array.from(mesh.positions)).flat() } } as WorkplaneShape;
    expect(meshForShape(many).faces.length).toBeGreaterThan(4000);
    expect(exactBehindMesh(many)).toBe(false);
    expect(meshHollowRoute(many)).toBe("mesh");
    const step = { ...many, importedMesh: { ...many.importedMesh!, brepStep: "ISO-10303-21; ..." } } as WorkplaneShape;
    expect(exactBehindMesh(step)).toBe(true);
    expect(meshHollowRoute(step)).toBe("kernel");
  });

  it("goes to the mesh at once where the kernel is sure to refuse", () => {
    expect(meshHollowRoute(leg())).toBe("mesh");
    expect(meshHollowRoute(grooved())).toBe("mesh");
  });

  it("takes over only when the kernel gave up", () => {
    expect(kernelGaveUpHollowing(new Error(CANNOT_HOLLOW_MESSAGE))).toBe(true);
    expect(kernelGaveUpHollowing(new Error("Timed out waiting for the CAD worker"))).toBe(true);
    expect(kernelGaveUpHollowing(new Error(TOO_THICK_MESSAGE))).toBe(false);
    // On a mesh the kernel often manages a hair-thin wall and nothing more, so there the grid has a look.
    expect(kernelGaveUpHollowing(new Error(TOO_THICK_MESSAGE), true)).toBe(true);
    expect(kernelGaveUpHollowing(new Error("This body has no flat top face to leave open"))).toBe(false);
  });

  it("knows a body hollowed on its mesh from one the kernel hollowed", () => {
    const shell = { ...pebble(), edgeTreatments: [{ kind: "shell", amount: 2, edgeCount: 0 }] } as WorkplaneShape;
    expect(hollowedAsMesh(shell)).toBe(true);
    expect(hollowedAsMesh({ ...shell, cadBrep: "brep" })).toBe(false);
    expect(hollowedAsMesh(pebble())).toBe(false);
  });
});
