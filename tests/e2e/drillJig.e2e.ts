import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { DEFAULT_DRILL_JIG, normalizeDrillJig, planDrillJig, type DrillJigSettings, type JigPlan } from "@/lib/drillJig";
import { drillJigLabel, drillJigParts, jigFrameOnPart, jigFrameToPrint, jigText } from "@/lib/drillJigShapes";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { readHolePatternFace } from "@/lib/holePatternShapes";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkSpots, DEFAULT_SPOT_PATTERN, faceOfSpot, planSpots, type SpotPattern } from "@/lib/spotPattern";
import { loadTextFonts } from "@/lib/textFonts";
import { THREAD_INSERT_SIZES } from "@/lib/threadInsert";
import { makeThreadInsertHole, spotWorkplane, type FacePlace, type ThreadInsertFace } from "@/lib/threadInsertGeometry";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Several thread inserts at once and the drilling jig (Discussion #3241), made of ordinary shapes and grouped: the group
 * is one closed body, and in a STEP file every hole is a true cylinder with its axis where the spot is, the lettering
 * included in one valid solid.
 */
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});
const held = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => held.runtime,
}));

let runtime: ManifoldToplevel;
let cad: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  held.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = (await held.runtime) as ManifoldToplevel;
  await loadTextFonts();
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
});

type Vec = { x: number; y: number; z: number };
const body = (extra: Partial<WorkplaneShape>) =>
  canonicalizeShape({ id: "part", name: "part", kind: "box", color: "#fff", x: 0, z: 0, elevation: 0, size: 60, width: 60, depth: 40, height: 20, rotation: 0, locked: false, hidden: false, ...extra } as WorkplaneShape);
function trianglesOf(shape: WorkplaneShape) {
  const { vertices, faces } = meshForShape(shape);
  return Float64Array.from(faces.flatMap((face) => face.flatMap((index) => vertices[index])));
}
function faceAt(shape: WorkplaneShape, point: Vec, normal: Vec): ThreadInsertFace {
  const read = readHolePatternFace(trianglesOf(shape), point, normal);
  if (!read.ok) throw new Error(`no face: ${read.reason}`);
  return read.face;
}
async function grouped(shapes: WorkplaneShape[]) {
  const built = await buildGroupedShapeFromSelection(shapes, 1_000_000);
  if (!built.group) throw new Error(built.failureNotice || "no group");
  return canonicalizeShape({ ...built.group, groupOperation: "group" });
}

/** The group's mesh as the program exports it: closed, and how much of it there is. */
function measured(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  const made = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(mesh.vertices.flat()), triVerts: new Uint32Array(mesh.faces.flat()), tolerance: 1e-4 });
  made.merge();
  const solid = runtime.Manifold.ofMesh(made);
  const pieces = solid.decompose();
  const box = solid.boundingBox();
  const result = { status: solid.status(), volume: solid.volume(), pieces: pieces.length, box };
  [solid, ...pieces].forEach((value) => value.delete());
  return result;
}

type Bore = { radius: number; at: THREE.Vector3; along: THREE.Vector3 };
/** The STEP file read back: its volume and every cylinder face's radius, a point of its axis and its direction, in the editor's axes. */
async function throughStep(shape: WorkplaneShape) {
  const exported = await exportShapesToStep([shape]);
  expect(exported.skipped).toEqual([]);
  const read = cad.importStep(await exported.blob.text());
  expect(cad.isValid(read)).toBe(true);
  const solids = cad.getSubShapes(read, "solid");
  const volume = solids.reduce((sum, solid) => sum + Math.abs(cad.getVolume(solid)), 0);
  const bores: Bore[] = [];
  const kinds: Record<string, number> = {};
  for (const face of cad.getSubShapes(read, "face")) {
    const kind = cad.surfaceType(face);
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    if (kind !== "cylinder") continue;
    const samples = facePoints(face);
    const axis = axisOf(samples);
    if (axis) bores.push(axis);
  }
  cad.release(read);
  return { solids: solids.length, volume, bores, kinds };
}
const toEditor = ({ x, y, z }: Vec) => new THREE.Vector3(x, z, -y);
/** Two points and their outward normals on a cylinder face: where the lines through them along the normals meet is its axis. */
function facePoints(face: ShapeHandle) {
  const bounds = cad.uvBounds(face);
  const at = (part: number, up: number) => {
    const u = bounds.uMin + (bounds.uMax - bounds.uMin) * part;
    const v = bounds.vMin + (bounds.vMax - bounds.vMin) * up;
    return { point: toEditor(cad.pointOnSurface(face, u, v)), normal: toEditor(cad.surfaceNormal(face, u, v)).normalize() };
  };
  return [at(0.1, 0.5), at(0.35, 0.5)];
}
function axisOf([one, two]: { point: THREE.Vector3; normal: THREE.Vector3 }[]): Bore | null {
  const along = one.normal.clone().cross(two.normal);
  if (along.length() < 1e-6) return null;
  along.normalize();
  // p1 + r n1 and p2 + r n2 meet the axis at the same radius; the points lie at one height.
  const apart = two.point.clone().sub(one.point);
  const spread = one.normal.clone().sub(two.normal);
  const radius = apart.dot(spread) / spread.lengthSq();
  return { radius: Math.abs(radius), at: one.point.clone().addScaledVector(one.normal, radius), along };
}
/** How far a bore's axis passes from a point, and how much it leans from a direction. */
const offBy = (bore: Bore, point: Vec, direction: Vec) => {
  const from = new THREE.Vector3(point.x, point.y, point.z).sub(bore.at);
  const d = new THREE.Vector3(direction.x, direction.y, direction.z).normalize();
  return from.addScaledVector(bore.along, -from.dot(bore.along)).length() + (1 - Math.abs(bore.along.dot(d)));
};
const boresAt = (bores: Bore[], radius: number, point: Vec, direction: Vec) => bores.filter((bore) => Math.abs(bore.radius - radius) < 1e-3 && offBy(bore, point, direction) < 0.01);

const workspace = { units: "Metric (Default)", inchFormat: "fraction" } as const;
async function jigOn(face: ThreadInsertFace, places: FacePlace[], patch: Partial<DrillJigSettings>, frame: "part" | "print" = "part") {
  const settings = normalizeDrillJig({ ...DEFAULT_DRILL_JIG, ...patch });
  const words = settings.label ? jigText(drillJigLabel(settings, workspace)) : null;
  const plan = planDrillJig(face, places, settings, words);
  if ("problem" in plan) throw new Error(plan.problem);
  const parts = drillJigParts(plan, frame === "part" ? jigFrameOnPart(face, plan) : jigFrameToPrint(plan), words);
  return { plan, settings, jig: await grouped(parts) };
}
/** Every guide hole is one cylinder of its diameter on the spot's axis; the pieces the lines and lettering leave are the same cylinder. */
function expectGuides(face: ThreadInsertFace, places: FacePlace[], bores: Bore[], radius: number) {
  for (const place of places) {
    const at = spotWorkplane(face, place);
    expect(boresAt(bores, radius, at.origin, at.normal).length, `${place.u}, ${place.v}`).toBeGreaterThan(0);
  }
}
const lies = (plan: JigPlan, jig: WorkplaneShape) => {
  const { box } = measured(jig);
  return [box.max[0] - box.min[0], box.max[2] - box.min[2], box.max[1] - box.min[1]].map((value, index) => Math.abs(value - [plan.size.width, plan.size.depth, plan.size.height][index]));
};

describe("several thread inserts in one part (Discussion #3241)", () => {
  it("are true cylinders in the STEP file, in a circle on top and straight behind it below", async () => {
    const m3 = THREAD_INSERT_SIZES.find((size) => size.name === "M3")!;
    const block = body({ width: 60, depth: 60, height: 20 });
    const top = faceAt(block, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 });
    const pattern: SpotPattern = { ...DEFAULT_SPOT_PATTERN, arrangement: "circle", circleCount: 5, circleDiameter: 40, side: "opposite" };
    const spots = checkSpots(planSpots(top, "bottomLeft", pattern, m3, []), m3, pattern);
    expect(spots.map((spot) => spot.trouble ?? null)).toEqual(Array(10).fill(null));
    const group = await grouped([block, ...spots.map((spot) => makeThreadInsertHole(faceOfSpot(spot), m3))]);
    const mesh = measured(group);
    expect([mesh.status, mesh.pieces]).toEqual(["NoError", 1]);
    const step = await throughStep(group);
    const bore = Math.PI * (m3.d3 / 2) ** 2 * m3.L;
    expect(step.solids).toBe(1);
    expect(step.volume).toBeCloseTo(60 * 60 * 20 - 10 * bore, 0);
    for (const spot of spots) expect(boresAt(step.bores, m3.d3 / 2, spot.workplane.origin, spot.workplane.normal).length).toBeGreaterThan(0);
    const angles = spots.slice(0, 5).map((spot) => Math.atan2(-spot.workplane.origin.z, spot.workplane.origin.x) * 180 / Math.PI);
    expect(angles.map((angle) => Math.round((angle + 360) % 360))).toEqual([0, 72, 144, 216, 288]);
  });
});

describe("a drilling jig as one exact body (Discussion #3241)", () => {
  const up = { x: 0, y: 1, z: 0 };

  it("is a plate with stops over a turned box, its guide holes on the spots", async () => {
    const part = body({ width: 80, depth: 50, height: 16, rotation: 25, x: 12, z: -7, elevation: 3 });
    const face = faceAt(part, { x: 12, y: 19, z: -7 }, up);
    const places = [{ u: -20, v: 5 }, { u: 0, v: 5 }, { u: 20, v: 5 }];
    const { plan, jig } = await jigOn(face, places, {});
    expect([plan.stop, plan.noLabel]).toEqual(["two", undefined]);
    const mesh = measured(jig);
    expect([mesh.status, mesh.pieces]).toEqual(["NoError", 1]);
    const step = await throughStep(jig);
    expect(step.solids).toBe(1);
    expect(Math.abs(step.volume - mesh.volume) / mesh.volume).toBeLessThan(0.002);
    expectGuides(face, places, step.bores, 1.8);
    // Set on the part, jig and part share no room, and every guide hole stands free over it.
    const both = await buildGroupedShapeFromSelection([jig, { ...part, id: "p2" }], 1_000_000);
    const together = measured(both.group!);
    expect(Math.abs(together.volume - (mesh.volume + 80 * 50 * 16))).toBeLessThan(1);
  });

  it("lies on the plate as it prints, no larger than it says", async () => {
    const part = body({ width: 80, depth: 50, height: 16 });
    const face = faceAt(part, { x: 0, y: 16, z: 0 }, up);
    for (const patch of [{}, { stop: "none", screws: true }, { stop: "one", bushing: true }] as Partial<DrillJigSettings>[]) {
      const { plan, jig } = await jigOn(face, [{ u: -20, v: 5 }, { u: 20, v: 5 }], patch, "print");
      const mesh = measured(jig);
      expect([mesh.status, mesh.pieces], JSON.stringify(patch)).toEqual(["NoError", 1]);
      for (const off of lies(plan, jig)) expect(off, JSON.stringify(patch)).toBeLessThan(0.05);
    }
  });

  it("comes out mirrored for the side the part goes against, its lettering still to be read", async () => {
    const part = body({ width: 80, depth: 50, height: 16 });
    const face = faceAt(part, { x: 0, y: 16, z: 0 }, up);
    const settings = normalizeDrillJig({ ...DEFAULT_DRILL_JIG, stop: "two", sideAcross: "left", sideUp: "top" });
    const words = jigText(drillJigLabel(settings, workspace));
    const plan = planDrillJig(face, [{ u: -30, v: -12 }, { u: 5, v: 4 }], settings, words);
    if ("problem" in plan) throw new Error(plan.problem);
    const [plain, mirrored] = [false, true].map((mirror) => drillJigParts(plan, jigFrameOnPart(face, plan), words, mirror));
    const at = (shapes: WorkplaneShape[], name: string) => shapes.filter((shape) => shape.name === name).map((shape) => [Math.round(shape.x * 100) / 100, Math.round(shape.z * 100) / 100]);
    expect(at(plain, "Guide hole")).toEqual([[-30, -12], [5, 4]]);
    expect(at(mirrored, "Guide hole")).toEqual([[30, -12], [-5, 4]]);
    const [a, b] = [plain, mirrored].map((shapes) => shapes.find((shape) => shape.kind === "text")!);
    expect(b.x).toBeCloseTo(-a.x, 3);
    expect([b.mirrorX, b.rotation]).toEqual([a.mirrorX, a.rotation]);
    const mesh = measured(await grouped(mirrored));
    expect([mesh.status, mesh.pieces]).toEqual(["NoError", 1]);
    expect(mesh.volume).toBeCloseTo(measured(await grouped(plain)).volume, -1);
  });

  it("finds a ring by a pin in its bore or a rim round it", async () => {
    const ring = await grouped([
      body({ kind: "cylinder", width: 80, depth: 80, size: 80, height: 14, sides: 128 } as Partial<WorkplaneShape>),
      { ...body({ kind: "cylinder", width: 40, depth: 40, size: 40, height: 20, elevation: -3, sides: 128 } as Partial<WorkplaneShape>), id: "bore", hole: true },
    ]);
    const face = faceAt(ring, { x: 30, y: 14, z: 0 }, up);
    const pattern: SpotPattern = { ...DEFAULT_SPOT_PATTERN, arrangement: "circle", circleCount: 6 };
    const m4 = THREAD_INSERT_SIZES.find((size) => size.name === "M4")!;
    const places = planSpots(face, "bottomLeft", pattern, m4, []).layout.places;
    for (const [stop, radius] of [["pin", 19.9], ["rim", 40.1]] as const) {
      const { plan, jig } = await jigOn(face, places, { stop });
      expect(plan.stop).toBe(stop);
      const mesh = measured(jig);
      expect([mesh.status, mesh.pieces], stop).toEqual(["NoError", 1]);
      const step = await throughStep(jig);
      expect(step.solids, stop).toBe(1);
      expectGuides(face, places, step.bores, 1.8);
      // The pin or the rim's inside: the ring's own edge with its play, about the ring's axis.
      expect(step.bores.some((bore) => Math.abs(bore.radius - radius) < 0.03 && offBy(bore, { x: 0, y: 0, z: 0 }, up) < 0.02), stop).toBe(true);
    }
  });

  it("sits on a pipe as a saddle or a sleeve, its guide holes on the pipe's radii", async () => {
    const pipe = body({ kind: "cylinder", width: 50, depth: 50, size: 50, height: 90, sides: 128 } as Partial<WorkplaneShape>);
    const wall = faceAt(pipe, { x: 25 * Math.cos(Math.PI / 128) * Math.cos(Math.PI / 128), y: 45, z: 25 * Math.cos(Math.PI / 128) * Math.sin(Math.PI / 128) }, { x: Math.cos(Math.PI / 128), y: 0, z: Math.sin(Math.PI / 128) });
    const quarter = (Math.PI * 50) / 4;
    for (const [form, places] of [["saddle", [{ u: 0, v: -20 }, { u: 0, v: 10 }]], ["sleeve", [0, 1, 2, 3].map((i) => ({ u: i * quarter, v: 30 }))]] as const) {
      const { plan, jig } = await jigOn(wall, [...places], {});
      expect(plan.form).toBe(form);
      const mesh = measured(jig);
      expect([mesh.status, mesh.pieces], form).toEqual(["NoError", 1]);
      const step = await throughStep(jig);
      expect(step.solids, form).toBe(1);
      expect(Math.abs(step.volume - mesh.volume) / mesh.volume, form).toBeLessThan(0.004);
      expectGuides(wall, [...places], step.bores, 1.8);
    }
  });
});
