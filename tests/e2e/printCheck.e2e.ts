import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { packValue, unpackValue } from "@/lib/geometryTransfer";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkLayers } from "@/lib/layerCheck";
import { checkPrint, printCheckFloating, printCheckSmallContacts, PRINT_CHECK_CONTACT_MM2_PER_MM } from "@/lib/printCheck";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * The print check with the real Manifold kernel: a plate too thin for the nozzle and one that is not, a hollowed box
 * with one wall too thin, a sphere on the plate, a box in the air and one resting on another, and the way the answer
 * crosses back from the geometry worker.
 */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
let runtime: ManifoldToplevel;
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => { loaded.setup(); rememberManifoldRuntime(loaded); return loaded; });
  runtime = (await kernel.runtime) as ManifoldToplevel;
});

const box = (id: string, patch: Partial<WorkplaneShape> = {}): WorkplaneShape => (
  { id, name: id, kind: "box", color: "#d97813", x: 0, z: 0, elevation: 0, rotation: 0, width: 10, depth: 10, size: 10, height: 10, locked: false, hidden: false, ...patch } as WorkplaneShape
);

/** A Manifold solid as a mesh object of the design (nine numbers a triangle, scene frame). */
function meshObject(id: string, solid: ReturnType<ManifoldToplevel["Manifold"]["cube"]>) {
  const mesh = solid.getMesh();
  const positions: number[] = [];
  for (const index of mesh.triVerts) positions.push(mesh.vertProperties[index * mesh.numProp], mesh.vertProperties[index * mesh.numProp + 1], mesh.vertProperties[index * mesh.numProp + 2]);
  solid.delete();
  return { ...clearanceMeshShape(id, id, "#19c37d", positions)!, importedMesh: { ...clearanceMeshShape(id, id, "#19c37d", positions)!.importedMesh!, sourceFormat: "stl" } } as WorkplaneShape;
}

describe("the print check (real Manifold kernel)", () => {
  it("does not count the underside of a letter that lies in the plate as an overhang (#2139)", async () => {
    // A plate 1.5 mm thick with a letter 0.8 mm high sunk into it, as a name plate printed upside down: the letter's
    // underside lies in the plate, and the slicer prints the two as one body.
    const plate = box("plate", { width: 30, depth: 20, height: 1.5 });
    const letter = box("letter", { x: -5, width: 6, depth: 8, height: 0.8, elevation: 0.5, color: "#ffffff" });
    const found = await checkPrint([plate, letter], { nozzle: 0.4 });
    expect(found.overhang).toEqual({ angle: 45, areaMm2: 0, steepest: null });
    // The same letter hanging below a lifted plate is still an overhang: nothing holds it up.
    const lifted = await checkPrint([box("plate", { width: 30, depth: 20, height: 1.5, elevation: 3 }), { ...letter, elevation: 2.5 }], { nozzle: 0.4 });
    expect(lifted.overhang.areaMm2).toBeGreaterThan(0);
  });

  it("finds a 0.5 mm plate too thin for a 0.4 mm nozzle, and a 2 mm plate fine", async () => {
    const thin = await checkPrint([box("plate", { width: 20, depth: 20, height: 0.5 })], { nozzle: 0.4 });
    expect(thin.minimumWallMm).toBeCloseTo(0.8, 12);
    expect(thin.thinWalls?.places.length).toBeGreaterThan(0);
    expect(thin.thinWalls!.places[0]).toMatchObject({ id: "plate" });
    expect(thin.thinWalls!.places[0].thinnestMm).toBeCloseTo(0.5, 3);
    const total = thin.thinWalls!.places.reduce((sum, place) => sum + place.areaMm2, 0);
    expect(total).toBeCloseTo(800, 0);
    expect(thin.thinWalls!.positions.length % 9).toBe(0);
    const thick = await checkPrint([box("plate", { width: 20, depth: 20, height: 2 })], { nozzle: 0.4 });
    expect(thick.thinWalls?.places).toEqual([]);
    expect(thick.thinWalls?.positions).toEqual([]);
  });

  it("finds the 0.6 mm wall of a hollowed box, on the side where it is", async () => {
    // 30 x 20 x 20, open at the top; the wall at x = -15 is 0.6 mm, the others 2 mm.
    const shell = runtime.Manifold.cube([30, 20, 20], true).translate([0, 10, 0])
      .subtract(runtime.Manifold.cube([30 - 2.6, 20, 16], true).translate([-0.7, 12, 0]));
    const result = await checkPrint([meshObject("tray", shell)], { nozzle: 0.4 });
    const places = result.thinWalls!.places;
    expect(places.length).toBeGreaterThan(0);
    expect(places[0].thinnestMm).toBeCloseTo(0.6, 3);
    for (const place of places) expect(place.box.max[0]).toBeLessThan(-15 + 0.6 + 0.01);
    // At 0.25 the wall is fine: 0.5 mm is enough.
    const finer = await checkPrint([meshObject("tray", runtime.Manifold.cube([30, 20, 20], true).translate([0, 10, 0])
      .subtract(runtime.Manifold.cube([30 - 2.6, 20, 16], true).translate([-0.7, 12, 0])))], { nozzle: 0.25 });
    expect(finer.thinWalls!.places).toEqual([]);
  });

  it("warns that a sphere stands on little of the plate, and lets a box stand", async () => {
    const result = await checkPrint([meshObject("ball", runtime.Manifold.sphere(10, 96).translate([0, 10, 0])), box("cube", { x: 40 })]);
    const [ball, cube] = result.pieces;
    expect(ball).toMatchObject({ ids: ["ball"], onPlate: true, floating: false, smallContact: true });
    // The first layer of a sphere of radius 10 at 0.1 mm: a disc of about 2π · 10 · 0.1 mm².
    expect(ball.footprintMm2!).toBeGreaterThan(5);
    expect(ball.footprintMm2!).toBeLessThan(6.6);
    expect(ball.footprintMm2! / ball.heightMm).toBeLessThan(PRINT_CHECK_CONTACT_MM2_PER_MM);
    expect(cube).toMatchObject({ ids: ["cube"], onPlate: true, smallContact: false });
    expect(cube.footprintMm2!).toBeCloseTo(100, 3);
    expect(printCheckSmallContacts(result).map((piece) => piece.ids)).toEqual([["ball"]]);
  });

  it("measures the footprint of a body lower than the first layer's middle through its own middle", async () => {
    // A 0.08 mm sheet: cut at 0.1 mm it had no footprint at all and was warned as standing on little of the plate.
    const result = await checkPrint([box("sheet", { width: 20, depth: 20, height: 0.08 })], { nozzle: 0.4 });
    expect(result.pieces[0].footprintMm2!).toBeCloseTo(400, 1);
    expect(result.pieces[0].smallContact).toBe(false);
  });

  it("finds a box in the air, and lets a box resting on another stand", async () => {
    const floating = await checkPrint([box("base"), box("up", { x: 30, elevation: 5 })]);
    expect(printCheckFloating(floating).map((piece) => piece.ids)).toEqual([["up"]]);
    expect(printCheckFloating(floating)[0].box.min[1]).toBeCloseTo(5, 6);
    // Stacked: joined into one piece that stands on the plate.
    const stacked = await checkPrint([box("base"), box("top", { elevation: 10 })]);
    expect(printCheckFloating(stacked)).toEqual([]);
    // 0.03 mm above it rests on it still; 0.2 mm above it is in the air.
    const resting = await checkPrint([box("base"), box("top", { elevation: 10.03 })]);
    expect(resting.pieces).toHaveLength(2);
    expect(printCheckFloating(resting)).toEqual([]);
    const lifted = await checkPrint([box("base"), box("top", { elevation: 10.2 })]);
    expect(printCheckFloating(lifted).map((piece) => piece.ids)).toEqual([["top"]]);
    // What rests only on a floating box floats too.
    const chain = await checkPrint([box("base"), box("air", { x: 30, elevation: 5 }), box("onAir", { x: 30, elevation: 15 })]);
    expect(printCheckFloating(chain).map((piece) => piece.ids).flat()).toEqual(["air", "onAir"]);
  });

  it("checks the separate parts of one object on their own, and joins overlapping bodies", async () => {
    // One imported object of two boxes, one standing, one in the air.
    const parts = runtime.Manifold.compose([runtime.Manifold.cube([10, 10, 10]), runtime.Manifold.cube([10, 10, 10]).translate([20, 5, 0])]);
    const result = await checkPrint([meshObject("pair", parts)], {}, (n) => `Part ${n}`);
    expect(result.pieces.map((piece) => piece.name).sort()).toEqual(["pair · Part 1", "pair · Part 2"]);
    expect(printCheckFloating(result)).toHaveLength(1);
    // A 0.5 mm plate sunk into a thick block is no thin wall: the two print as one.
    const sunk = await checkPrint([box("block", { width: 20, depth: 20, height: 10 }), box("plate", { width: 16, depth: 16, height: 0.5, elevation: 4 })]);
    expect(sunk.joined).toBe(true);
    expect(sunk.thinWalls!.places).toEqual([]);
    expect(sunk.pieces).toHaveLength(1);
    // Wholly inside, the plate leaves no face of its own: the piece is the block's.
    expect(sunk.pieces[0].ids).toEqual(["block"]);
    // Sticking out at one side, it is part of the piece too.
    const peeking = await checkPrint([box("block", { width: 20, depth: 20, height: 10 }), box("plate", { x: 4, width: 16, depth: 16, height: 2, elevation: 4 })]);
    expect(peeking.pieces).toHaveLength(1);
    expect(peeking.pieces[0].ids).toEqual(["block", "plate"]);
  });

  it("comes back from the geometry worker as the page would have worked it out", async () => {
    const source = [box("plate", { width: 20, depth: 20, height: 0.5 }), box("up", { x: 40, elevation: 3 })];
    const direct = await checkPrint(source, { nozzle: 0.4 });
    // The worker's way: the arguments packed and unpacked, the answer packed and unpacked (lib/geometryTransfer.ts).
    const request = packValue({ source, options: { nozzle: 0.4 } });
    const received = new Map<unknown[], number>();
    const args = unpackValue(structuredClone(request.value), request.buffers.map((buffer) => buffer.slice()), [], received) as { source: WorkplaneShape[]; options: { nozzle: number } };
    const answer = packValue(await checkPrint(args.source, args.options), received);
    const viaWorker = unpackValue(structuredClone(answer.value), answer.buffers.map((buffer) => buffer.slice()), request.lists);
    expect(viaWorker).toEqual(direct);
  });

  it("passes a closed imported cylinder whose seam straddles the 1e-4 mm grid in both checkPrint and checkLayers", async () => {
    const segs = 32;
    const radius = 10.000049;
    const height = 20;
    const seamEps = 2e-6;
    const soup: number[] = [];
    const push = (a: number[], b: number[], c: number[]) => soup.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const pt = (i: number, y: number, isEnd: boolean) => {
      if (isEnd && i === segs) return [radius + seamEps, y, seamEps];
      const ang = (i / segs) * Math.PI * 2;
      return [Math.cos(ang) * radius, y, Math.sin(ang) * radius];
    };
    for (let i = 0; i < segs; i += 1) {
      const end = i === segs - 1;
      const b0 = pt(i, 0, false), b1 = pt(i + 1, 0, end);
      const t0 = pt(i, height, false), t1 = pt(i + 1, height, end);
      push(b0, t0, t1);
      push(b0, t1, b1);
      push([0, 0, 0], b0, b1);
      push([0, height, 0], t1, t0);
    }
    const base = clearanceMeshShape("straddle-cyl", "straddle-cyl", "#19c37d", soup)!;
    const shape = { ...base, importedMesh: { ...base.importedMesh!, sourceFormat: "stl" as const } } as WorkplaneShape;
    const printRes = await checkPrint([shape], { nozzle: 0.4 });
    expect(printRes.openMeshes).toEqual([]);
    expect(printRes.unchecked).toEqual([]);
    const layerRes = await checkLayers([shape], { layerHeight: 0.4 });
    expect(layerRes.findings.filter((f) => f.kind === "openMesh")).toEqual([]);
    expect(layerRes.unchecked).toEqual([]);
  });
});
