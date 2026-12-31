import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import "./helpers/realSketchWorkerHarness";
import type { ManifoldToplevel } from "manifold-3d";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { lightLettersInPlaceOf, lightLettersOf, lightLettersShape, regeneratedLightLettersShape } from "@/lib/editorLightLetters";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { LIGHT_LETTERS_DEFAULTS, type LightLettersSettings } from "@/lib/lightLetters";
import type { WorkplaneShape } from "@/types/layerling";

/* What a sign stands on, built with the real kernels: the letters slide into their sockets with play and are held there. */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () => (ready ??= (async () => {
      raw = await OcctKernel.init({ wasm });
      brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
      return brep;
    })()),
  };
});

let runtime: ManifoldToplevel;
beforeAll(async () => { runtime = await getManifoldRuntime(); }, 60_000);

const set = (patch: Partial<LightLettersSettings> = {}): LightLettersSettings => ({ ...LIGHT_LETTERS_DEFAULTS, text: "AO", height: 80, stand: "whole", ...patch });
const bodies = (shape: WorkplaneShape): WorkplaneShape[] => (shape.groupedShapes?.length ? shape.groupedShapes.flatMap(bodies) : [shape]);

/** Edges of a triangle soup that do not have a triangle on either side, the other way round: 0 for a closed body. */
function openEdges(positions: ArrayLike<number>) {
  const ids = new Map<string, number>();
  const corners: number[] = [];
  for (let at = 0; at < positions.length; at += 3) {
    const cell = [0, 1, 2].map((axis) => Math.round(positions[at + axis] * 500));
    let id: number | undefined;
    // A corner on the border between two cells is still the one beside it.
    for (let near = 0; near < 27 && id === undefined; near += 1) id = ids.get(`${cell[0] + (near % 3) - 1},${cell[1] + (Math.floor(near / 3) % 3) - 1},${cell[2] + Math.floor(near / 9) - 1}`);
    if (id === undefined) ids.set(cell.join(), id = ids.size);
    corners.push(id);
  }
  const edges = new Map<string, number>();
  for (let at = 0; at < corners.length; at += 3) {
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      if (corners[at + a] === corners[at + b]) continue;
      const key = `${corners[at + a]}>${corners[at + b]}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return [...edges].filter(([key, count]) => (edges.get(key.split(">").reverse().join(">")) ?? 0) !== count).length;
}

/** A body where it stands in the design, as the exact 3D kernel's solid. */
function solidOf(body: WorkplaneShape) {
  const { positions } = body.importedMesh!;
  const vertices = new Float32Array(positions.length);
  for (let at = 0; at < positions.length; at += 3) {
    vertices[at] = positions[at] + body.x;
    vertices[at + 1] = positions[at + 1] + (body.elevation ?? 0);
    vertices[at + 2] = positions[at + 2] + body.z;
  }
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: vertices, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, index) => index) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status(), body.name).toBe("NoError");
  return solid;
}

const expectSound = (sign: WorkplaneShape) => {
  for (const body of bodies(sign)) {
    expect(body.cadBrep, `${body.name} is exact`).toBeTruthy();
    expect(openEdges(body.importedMesh!.positions), `${body.name} is closed`).toBe(0);
  }
};

/** The parts of a sign put together, as they lie before it is stood up: up is the front of the sign, its foot towards +z. */
const lying = async (patch: Partial<LightLettersSettings>) => {
  const sign = await lightLettersShape(set({ ...patch, layout: "assembled" }), null);
  expectSound(sign);
  const parts = restoreGroupedChildren({ ...sign, rotationX: 0, elevation: 0 }).flatMap((part) => (part.groupedShapes?.length ? restoreGroupedChildren(part) : [part]));
  return { sign, parts, of: (name: string) => parts.filter((part) => part.name.startsWith(name)).map(solidOf) };
};

describe("a sign on its sockets", () => {
  it.each([
    ["one for all", { stand: "whole" }],
    ["one for each", { stand: "each" }],
    ["joined ones", { stand: "linked" }],
    ["one for a plate", { stand: "whole", base: "contour" }],
  ] as [string, Partial<LightLettersSettings>][])("%s: the letters go in from behind, stop, and cannot be lifted out", async (_name, patch) => {
    const { of } = await lying(patch);
    const stands = of("Stand");
    const housings = of("Housing");
    expect(stands).toHaveLength(patch.stand === "whole" ? 1 : 2);
    for (const housing of housings) {
      const into = (x: number, y: number, z: number) => stands.reduce((sum, stand) => sum + stand.intersect(housing.translate([x, y, z])).volume(), 0);
      expect(into(0, 0, -0.01)).toBeLessThan(0.5);
      // Out behind it is free all the way, in front it comes to rest, upwards the dovetail holds it.
      for (const back of [-2, -12, -30]) expect(into(0, back, -0.01), `${back}`).toBeLessThan(0.5);
      expect(into(0, 1, -0.01)).toBeGreaterThan(5);
      expect(into(0, 0, -2)).toBeGreaterThan(20);
    }
  });

  it("are hollow, and let the cable through from the letter to the outside", async () => {
    const { parts, of } = await lying({ standScrews: true });
    const [stand] = of("Stand");
    const box = stand.boundingBox();
    const [width, depth, height] = [0, 1, 2].map((axis) => box.max[axis] - box.min[axis]);
    expect(height).toBeCloseTo(LIGHT_LETTERS_DEFAULTS.standHeight, 1);
    expect(depth).toBeCloseTo(LIGHT_LETTERS_DEFAULTS.standDepth, 1);
    expect(stand.volume()).toBeLessThan(0.5 * width * depth * height);
    // A wire down through the foot of the O meets neither its housing nor the socket.
    const o = parts.find((part) => part.name === "Housing O")!;
    const housing = of("Housing O")[0];
    const back = housing.boundingBox().min[1] + LIGHT_LETTERS_DEFAULTS.back;
    const wire = runtime.Manifold.cylinder(40, 1, 1, 16).translate([o.x, back + (LIGHT_LETTERS_DEFAULTS.cableDiameter + 0.5) / 2, box.min[2] - 8]);
    expect(housing.intersect(wire).volume()).toBeLessThan(0.01);
    expect(stand.intersect(wire).volume()).toBeLessThan(0.01);
  });

  it("join side by side without touching, and hold together", async () => {
    const { of } = await lying({ stand: "linked", clearance: 0.2 });
    const [first, second] = of("Stand");
    expect(first.intersect(second).volume()).toBeLessThan(0.5);
    expect(first.intersect(second.translate([2, 0, 0])).volume()).toBeGreaterThan(20);
    expect(first.intersect(second.translate([0, 0, 200])).volume()).toBe(0);
  });

  it("are printed on their tops, open side up, and are exact with a front in one piece too", async () => {
    for (const patch of [{ stand: "linked", standScrews: true }, { cover: "fused" }, { cover: "fused", base: "contour" }] as Partial<LightLettersSettings>[]) {
      const sign = await lightLettersShape(set(patch), null);
      expectSound(sign);
      expect(sign.rotationX ?? 0).toBe(0);
      const stands = restoreGroupedChildren(sign).filter(({ name }) => name.startsWith("Stand"));
      for (const stand of stands) {
        expect(stand.height).toBeCloseTo(25, 2);
        expect(meshAabb(stand).minY).toBeCloseTo(0, 3);
      }
      await lying(patch);
    }
  });

  it("stand up when they are put together, and the sign lies down again without them", async () => {
    const flat = await lightLettersShape(set({ stand: "none", layout: "assembled" }), null);
    expect(flat.rotationX ?? 0).toBe(0);
    const up = await regeneratedLightLettersShape(flat, set({ layout: "assembled" }), null);
    expect(up.rotationX).toBe(90);
    expect(meshAabb(up).minY).toBeCloseTo(0, 2);
    expect(meshAabb(up).maxY).toBeGreaterThan(100);
    expect(lightLettersOf(up)!.settings.stand).toBe("whole");
    const down = await regeneratedLightLettersShape(up, set({ stand: "none", layout: "assembled" }), null);
    expect(down.rotationX ?? 0).toBe(0);
    expect(meshAabb(down).minY).toBeCloseTo(0, 2);
  });

  it("stands on the ground of the body whose outline it takes, whether it lies or stands up", async () => {
    const outline = { rings: [[[-30, -40], [30, -40], [30, 0], [-30, 0]] as [number, number][]] };
    for (const layout of ["assembled", "print"] as const) {
      const sign = await lightLettersShape(set({ source: "outline", layout }), outline);
      const body = { ...sign, x: 40, z: -20, elevation: (sign.elevation ?? 0) + 12 };
      const placed = lightLettersInPlaceOf(sign, body);
      expect(meshAabb(placed).minY, layout).toBeCloseTo(meshAabb(sign).minY + 12, 3);
      expect(meshAabb(placed).minY).toBeCloseTo(12, 3);
      expect([placed.x, placed.z]).toEqual([40, -20]);
    }
  });
});
