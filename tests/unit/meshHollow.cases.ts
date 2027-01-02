// The tests of meshHollow.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import type { ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 4, 6, 8]);
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/cadShell";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshForShape, type Vec3 } from "@/lib/editorMeshCore";
import { HOLLOW_GRID_PLAIN_ONLY, notOnGrid } from "@/lib/hollowGridLimits";
import { t } from "@/lib/i18n";
import { exactBehindMesh, flatFaces, hollowedAsMesh, kernelGaveUpHollowing, meshHollowPositions, meshHollowRoute } from "@/lib/meshHollow";
import { cadModifierUserErrorMessage } from "@/lib/cadModifierRuntime";
import { localizedError } from "@/lib/userErrors";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";
import { asMesh, catalog, grooved, hollowed, initMeshHollowRuntime, leg, meshBody, meshOf, pebble, volumeOf, wallRange } from "./helpers/meshHollowFixtures";

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await initMeshHollowRuntime();
});

describe("hollowing a body on its mesh", { timeout: 60_000 }, () => {
  it("takes the cavity out of a box that belongs there", async () => {
    const box = asMesh(catalog("box", { width: 40, depth: 30, height: 20, size: 40 }));
    const positions = await hollowed(runtime, box, 2, ["top"]);
    const cavity = volumeOf(runtime, meshForShape(box)) - volumeOf(runtime, meshOf(positions));
    expect(Math.abs(cavity / (36 * 26 * 18) - 1)).toBeLessThan(0.01);
  });

  it.each([[2, ["bottom"]], [0.8, ["bottom"]], [2, ["top"]], [2, ["top", "bottom"]], [2, []]] as [number, ShellSide[]][])("hollows a tapered and sloped cylinder with walls of %s mm, open %s", async (wall, sides) => {
    const outside = meshForShape(leg());
    const positions = await hollowed(runtime, leg(), wall, sides);
    // At an open side the cavity runs into the face; the wall counts from a wall's width inside it.
    const slope = flatFaces(outside).filter(({ normal }) => normal.y > 0.5).sort((a, b) => b.area - a.area)[0];
    const { min, max } = wallRange(outside, positions, (p) => (sides.includes("bottom") && p.y < wall * 1.1) || (sides.includes("top") && slope.normal.dot(p) > slope.offset - wall * 1.6));
    expect(min).toBeGreaterThan(wall * 0.998);
    expect(max).toBeLessThan(wall * 1.12);
    expect(volumeOf(runtime, meshOf(positions))).toBeLessThan(volumeOf(runtime, outside) * 0.75);
  });

  it("opens the side of a body that stands a few degrees askew", async () => {
    const askew = leg({ rotationX: 358 });
    const open = volumeOf(runtime, meshOf(await hollowed(runtime, askew, 2, ["bottom"])));
    expect(open).toBeLessThan(volumeOf(runtime, meshOf(await hollowed(runtime, askew, 2, []))) - 300);
  });

  it("hollows a free form closed, and says so when a side has no flat face or the wall is too thick", async () => {
    const stone = pebble();
    const { min, max } = wallRange(meshForShape(stone), await hollowed(runtime, stone, 2, []));
    expect(min).toBeGreaterThan(2 * 0.998);
    expect(max).toBeLessThan(2 * 1.12);
    expect(await meshHollowPositions(stone, 2, ["top"], {}, runtime)).toEqual({ noFlatSide: "top" });
    expect(await meshHollowPositions(stone, 19, [], {}, runtime)).toEqual({ tooThick: true });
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
    const { min } = wallRange(walls, await hollowed(runtime, body, 1.5, ["top"]), (p) => p.y < 1e-3);
    expect(min).toBeGreaterThan(1.5 * 0.99);
  });

  it("refuses a wall that is no number", async () => {
    for (const wall of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(await meshHollowPositions(leg(), wall, [], {}, runtime)).toEqual({ failed: true });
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
