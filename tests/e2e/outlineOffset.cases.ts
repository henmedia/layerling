// The tests of outlineOffset.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 6, 21]);
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { OcctKernel } from "occt-wasm";
import type { CrossSection } from "manifold-3d";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, groupOpensAsDrawn, restoreGroupedChildren, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import * as THREE from "three";
import { cadBrepTransformForShape, cadTransformToMatrix } from "@/lib/cadBakeMetadata";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { offsetThroughOutlines, outlineOffsetPlan, type JoinParts } from "@/lib/outlineOffset";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { sketchCadDeflection } from "@/lib/sketchCadDeflection";
import type { SketchCadBuildRequest } from "@/lib/sketchCadTypes";
import { pathWire } from "@/lib/sketchCadWire";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { sketchProfileFromSvg } from "@/lib/svgSketch";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import type { ShellEdges, SketchProfile, SketchStroke, WorkplaneShape } from "@/types/layerling";

/*
 * Offset and Cut out through a body's outline (Facebook group, 25.12.2026): a text with a line, a sketch, an SVG and a
 * group of them, each far over the 3,000 triangles the mesh way takes. What comes out must be the part grown by the
 * distance and nothing else: the clearance is measured all round, and the outline is held against the part's own outline
 * offset, so a sliver too many shows as well as room too little.
 */

let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;
let kernel: OcctKernel;

/** The sketch worker, with the real CAD kernel, in this process. */
class InProcessSketchWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor() {
    queueMicrotask(() => this.onmessage?.({ data: { type: "kernel-ready" } } as MessageEvent));
  }
  postMessage(request: SketchCadBuildRequest) {
    queueMicrotask(() => this.onmessage?.({ data: this.answer(request) } as MessageEvent));
  }
  answer(request: SketchCadBuildRequest) {
    try {
      if (request.type !== "build" || request.stroke || request.revolve || request.sweep || request.loft) throw new Error("Only plain extrusions here");
      const solids = cadSketchRegions(request.profile).map((region) => {
        const face = kernel.makeFace(pathWire(kernel, region.outer));
        return kernel.extrude(region.holes.length ? kernel.addHolesInFace(face, region.holes.map((hole) => pathWire(kernel, hole))) : face, 0, request.height, 0);
      });
      const solid = solids.length === 1 ? solids[0] : kernel.makeCompound(solids);
      const deflection = sketchCadDeflection(request.profile);
      const mesh = kernel.tessellate(solid, { linearDeflection: deflection.linear, angularDeflection: deflection.angular });
      return { type: "built", requestId: request.requestId, positions: new Float32Array(mesh.positions), normals: new Float32Array(mesh.normals), indices: new Uint32Array(mesh.indices), triangleCount: mesh.triangleCount, brep: kernel.toBREP(solid), deflection };
    } catch (error) {
      return { type: "error", requestId: request.requestId, message: error instanceof Error ? error.message : String(error) };
    } finally {
      kernel.releaseAll();
    }
  }
  terminate() {}
}

beforeAll(async () => {
  (globalThis as unknown as { Worker: unknown }).Worker = InProcessSketchWorker;
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  runtime = await getManifoldRuntime();
  kernel = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  await loadTextFonts();
}, 60_000);

const D = 0.2;
const joinParts: JoinParts = async (parts) => (await buildGroupedShapeFromSelection(parts, 500_000)).group;
const noExact = () => Promise.reject(new Error("no exact body"));
const triangles = (shape: WorkplaneShape) => meshForShape(shape).faces.length;
const stroke = (align: SketchStroke["align"], width: number, extra: Partial<SketchStroke> = {}): SketchStroke => ({ align, width, join: "round", cap: "flat", ...extra });

function text(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "t", name: "Text", kind: "text", color: "#cf101b", x: 5, z: -3, elevation: 1, rotation: 0, width: 60, depth: 14, size: 60, height: 3, text: "Name", ...extra } as WorkplaneShape;
}

/** A toothed disc with a round hole: `teeth` teeth, so 2 x `teeth` corners. */
function toothed(teeth: number, radius = 40, tooth = 1): SketchProfile {
  const points: SketchProfile["points"] = [];
  const segments: SketchProfile["segments"] = [];
  const ring = (count: number, at: (index: number) => [number, number], tag: string) => {
    for (let index = 0; index < count; index += 1) {
      const [x, z] = at(index);
      points.push({ id: `${tag}${index}`, x, z, mode: "corner" });
      segments.push({ id: `${tag}s${index}`, kind: "line", startId: `${tag}${index}`, endId: `${tag}${(index + 1) % count}` });
    }
  };
  ring(teeth * 2, (index) => {
    const angle = (index / teeth) * Math.PI;
    const r = radius + (index % 2 ? tooth : 0);
    return [r * Math.cos(angle), r * Math.sin(angle)];
  }, "o");
  ring(48, (index) => [10 * Math.cos((index / 48) * 2 * Math.PI), 10 * Math.sin((index / 48) * 2 * Math.PI)], "i");
  return { points, segments };
}

/** The outline seen from above, holes and all, in x and -z. */
function outlineOf(shape: WorkplaneShape): CrossSection {
  const solid = shapeToManifoldSolid(runtime, shape, [])!;
  expect(solid.status()).toBe("NoError");
  const { min, max } = solid.boundingBox();
  const upright = solid.rotate([90, 0, 0]);
  const cut = upright.slice((min[1] + max[1]) / 2);
  [solid, upright].forEach((item) => item.delete());
  return cut;
}

/** The area where the body's outline and the part's own outline moved by `by` are not the same, over that outline's length. */
function outlineError(part: WorkplaneShape, moved: WorkplaneShape, by: number, edges: ShellEdges = "round") {
  const from = outlineOf(part);
  const wanted = from.offset(by, edges === "sharp" ? "Miter" : "Round", 4, 64);
  const got = outlineOf(moved);
  const more = got.subtract(wanted);
  const less = wanted.subtract(got);
  const length = wanted.toPolygons().reduce((sum, ring) => sum + ring.reduce((part, [x, y], index) => part + Math.hypot(x - ring[(index + 1) % ring.length][0], y - ring[(index + 1) % ring.length][1]), 0), 0);
  const error = (more.area() + less.area()) / length;
  [from, wanted, got, more, less].forEach((item) => item.delete());
  return error;
}

/** The room between the part and the cavity its grown copy leaves in a block. */
function roomInCavity(part: WorkplaneShape, grown: WorkplaneShape) {
  const body = shapeToManifoldSolid(runtime, part, [])!;
  const cutter = shapeToManifoldSolid(runtime, grown, [])!;
  expect(cutter.status()).toBe("NoError");
  const { min, max } = cutter.boundingBox();
  const block = runtime.Manifold.cube([max[0] - min[0] + 20, max[1] - min[1] + 20, max[2] - min[2] + 20], false).translate([min[0] - 10, min[1] - 10, min[2] - 10]);
  const host = block.subtract(cutter);
  const room = body.minGap(host, 2);
  [body, cutter, block, host].forEach((solid) => solid.delete());
  return room;
}

function expectGrownBy(part: WorkplaneShape, grown: WorkplaneShape | null, by = D) {
  expect(grown).not.toBeNull();
  expect(roomInCavity(part, grown!)).toBeGreaterThan(by - 0.01);
  expect(roomInCavity(part, grown!)).toBeLessThan(by + 0.01);
}

/** The exact body behind the drawn mesh stands where the mesh does, seen from many sides (it is what STEP and fillets take). */
function expectExactBodyInPlace(shape: WorkplaneShape) {
  expect(shape.cadBrep).toBeTruthy();
  const transform = cadBrepTransformForShape(shape);
  const matrix = transform ? cadTransformToMatrix(transform) : new THREE.Matrix4();
  const { positions } = kernel.tessellate(kernel.fromBREP(shape.cadBrep!), { linearDeflection: 0.01, angularDeflection: 0.1 });
  const exact = Array.from({ length: positions.length / 3 }, (_, index) => new THREE.Vector3(positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]).applyMatrix4(matrix));
  const drawn = meshForShape(shape).vertices.map((vertex) => new THREE.Vector3(...(vertex as unknown as [number, number, number])));
  const reach = (points: THREE.Vector3[], way: THREE.Vector3) => points.reduce((most, point) => Math.max(most, point.dot(way)), -Infinity);
  for (let step = 0; step < 40; step += 1) {
    const y = 1 - (2 * step + 1) / 40;
    const angle = step * 2.4;
    const way = new THREE.Vector3(Math.sqrt(1 - y * y) * Math.cos(angle), y, Math.sqrt(1 - y * y) * Math.sin(angle));
    expect(Math.abs(reach(exact, way) - reach(drawn, way))).toBeLessThan(0.03);
  }
  kernel.releaseAll();
}

function expectLevels(part: WorkplaneShape, moved: WorkplaneShape, by: number) {
  expect(moved.height).toBeCloseTo(part.height + 2 * by, 3);
  expect(moved.elevation ?? 0).toBeCloseTo((part.elevation ?? 0) - by, 3);
}

describe("a text with a line round its letters", () => {
  const LONG = "The quick brown fox jumps over the lazy dog";
  const strokes: [string, SketchStroke][] = [
    ["Wider", stroke("grow", 0.4)],
    ["Wider with mitred corners", stroke("grow", 0.4, { join: "miter" })],
    ["Narrower", stroke("shrink", 0.15)],
    ["Outline", stroke("center", 0.6)],
    ["Outer line", stroke("outside", 0.6)],
    ["Inner line", stroke("inside", 0.3)],
  ];
  it.each(strokes)("%s: a long text gets the clearance all round, and nothing else", async (_name, textStroke) => {
    const part = text({ text: LONG, width: 240, depth: 12, size: 240, textStroke });
    expect(triangles(part)).toBeGreaterThan(3000);
    const grown = await offsetThroughOutlines(part, D, false, "round", joinParts);
    expectGrownBy(part, grown);
    expectLevels(part, grown!, D);
    if (textStroke.join !== "miter") expect(outlineError(part, grown!, D)).toBeLessThan(0.012);
  }, 60_000);

  it("stays a text where the fill can say it, and goes by the outline where it cannot", () => {
    const fill = (align: SketchStroke["align"], shrink = false) => textOffsetAsFill(text({ textStroke: stroke(align, 0.6) }), D, shrink, "round")?.textStroke;
    expect(fill("grow")).toMatchObject({ align: "grow", width: 0.8 });
    expect(fill("center")).toMatchObject({ align: "center", width: 1 });
    expect(fill("shrink", true)).toMatchObject({ align: "shrink", width: 0.8 });
    // A hairline lost to Narrower does not come back, nor does a counter that Wider closed open again.
    for (const [align, shrink] of [["shrink", false], ["grow", true], ["center", true], ["outside", false], ["inside", false]] as const) expect(fill(align, shrink), `${align} ${shrink}`).toBeUndefined();
  });

  it("does not bring back what Narrower took away", async () => {
    // Thin strokes go at this width; adding the numbers up would have drawn them again.
    const part = text({ textStroke: stroke("shrink", 0.5), text: "Name" });
    const grown = await offsetThroughOutlines(part, D, false, "round", joinParts);
    expect(outlineError(part, grown!, D)).toBeLessThan(0.012);
  });

  it("shrinks a wider text", async () => {
    const part = text({ textStroke: stroke("grow", 0.5) });
    const smaller = await offsetThroughOutlines(part, D, true, "round", joinParts);
    expectLevels(part, smaller!, -D);
    expect(outlineError(part, smaller!, -D)).toBeLessThan(0.012);
  });
});

describe("an extruded sketch or SVG", () => {
  it("grows and shrinks far over the triangle limit, as an exact body", async () => {
    const part = await cadShapeFromSketchProfile(toothed(420), 4);
    expect(triangles(part)).toBeGreaterThan(3000);
    const started = performance.now();
    const grown = await offsetThroughOutlines({ ...part, id: "disc", name: "Disc", elevation: 2 }, D, false, "round", joinParts);
    const took = performance.now() - started;
    expect(grown).toMatchObject({ id: "disc", name: "Disc" });
    expect(grown!.cadBrep).toBeTruthy();
    expect(took).toBeLessThan(20_000);
    expectGrownBy({ ...part, elevation: 2 }, grown);
    expect(outlineError(part, grown!, D)).toBeLessThan(0.012);
    const smaller = await offsetThroughOutlines(part, D, true, "sharp", joinParts);
    expectLevels(part, smaller!, -D);
    expect(outlineError(part, smaller!, -D, "sharp")).toBeLessThan(0.012);
  }, 90_000);

  it("takes the 2D kernel's own body where the CAD kernel cannot build the outline", async () => {
    const part = await cadShapeFromSketchProfile(toothed(420), 4);
    const grown = await offsetThroughOutlines(part, D, false, "round", joinParts, { extrude: noExact });
    expect(grown!.cadBrep).toBeUndefined();
    expectGrownBy(part, grown);
    expect(outlineError(part, grown!, D)).toBeLessThan(0.012);
  }, 60_000);

  it("takes an SVG with many small pieces", async () => {
    const dots = Array.from({ length: 90 }, (_, index) => `<circle cx="${(index % 15) * 6 + 4}" cy="${Math.floor(index / 15) * 6 + 4}" r="2"/>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="92mm" height="40mm" viewBox="0 0 92 40">${dots}</svg>`;
    const drawing = sketchProfileFromSvg(svg) as unknown as { profile?: SketchProfile } & SketchProfile;
    const part = await cadShapeFromSketchProfile(drawing.profile ?? drawing, 2);
    expect(triangles(part)).toBeGreaterThan(3000);
    expectGrownBy(part, await offsetThroughOutlines(part, D, false, "round", joinParts));
  }, 90_000);

  /** A blob with a hole, both of curves, and beside it `dots` round dots of four curves each. */
  function curved(dots: number, radius = 14): SketchProfile {
    const points: SketchProfile["points"] = [];
    const segments: SketchProfile["segments"] = [];
    const ring = (cx: number, cz: number, radii: number[], tag: string) => {
      const count = radii.length;
      const at = radii.map((r, index) => [cx + r * Math.cos((index / count) * 2 * Math.PI), cz + r * Math.sin((index / count) * 2 * Math.PI)]);
      at.forEach(([x, z], index) => {
        const [px, pz] = at[(index + count - 1) % count];
        const [nx, nz] = at[(index + 1) % count];
        const [tx, tz] = [(nx - px) * 0.276, (nz - pz) * 0.276];
        points.push({ id: `${tag}${index}`, x, z, mode: "smooth", handleIn: { x: x - tx, z: z - tz }, handleOut: { x: x + tx, z: z + tz } });
        segments.push({ id: `${tag}s${index}`, kind: "curve", startId: `${tag}${index}`, endId: `${tag}${(index + 1) % count}` });
      });
    };
    ring(0, 0, [radius, radius * 0.7, radius * 1.1, radius * 0.8], "o");
    ring(0, 0, [radius * 0.4, radius * 0.4, radius * 0.4, radius * 0.4], "i");
    for (let index = 0; index < dots; index += 1) ring(radius * 2 + (index % 10) * 5, Math.floor(index / 10) * 5, [2, 2, 2, 2], `d${index}-`);
    return { points, segments };
  }

  it("shrinks a drawing whose curved outlines overlap as one body, not cut along the walls inside it", async () => {
    const [one, two] = [curved(0), curved(0)];
    const moved = (at: { x: number; z: number }) => ({ x: at.x + 17, z: at.z + 6 });
    const beside: SketchProfile = {
      points: two.points.filter((point) => point.id.startsWith("o")).map((point) => ({ ...point, ...moved(point), id: `b${point.id}`, handleIn: moved(point.handleIn!), handleOut: moved(point.handleOut!) })),
      segments: two.segments.filter((segment) => segment.id.startsWith("o")).map((segment) => ({ ...segment, id: `b${segment.id}`, startId: `b${segment.startId}`, endId: `b${segment.endId}` })),
    };
    const part = await cadShapeFromSketchProfile({ points: [...one.points.filter((point) => point.id.startsWith("o")), ...beside.points], segments: [...one.segments.filter((segment) => segment.id.startsWith("o")), ...beside.segments] }, 6);
    const middle = shapeToManifoldSolid(runtime, part, []).rotate([90, 0, 0]);
    const level = (middle.boundingBox().min[2] + middle.boundingBox().max[2]) / 2;
    const outline = middle.slice(level);
    expect(outline.decompose()).toHaveLength(1);
    for (const distance of [0.2, 0.5, 1]) {
      const plan = outlineOffsetPlan(runtime, part, distance, true, "round")!;
      const wanted = outline.offset(-distance, "Round", 2, 64);
      // Before, the walls inside left gashes: less area than asked, by twice the distance along each of them.
      expect(Math.abs(plan.area - wanted.area()), String(distance)).toBeLessThan(0.01 * wanted.area());
    }
  });

  it("leaves a body to the kernel where the top and foot of one of its pieces have no triangles", async () => {
    const part = await cadShapeFromSketchProfile(curved(3), 6);
    expect(outlineOffsetPlan(runtime, part, 0.2, false, "round")).not.toBeNull();
    // As the CAD kernel draws a piece whose outlines cross: its walls only.
    const mesh = part.importedMesh!;
    const right = Math.max(...Array.from(mesh.positions).filter((_, index) => index % 3 === 0));
    const kept = Array.from({ length: mesh.positions.length / 9 }, (_, face) => face).filter((face) => {
      const at = (corner: number, axis: number) => mesh.positions[face * 9 + corner * 3 + axis];
      const flat = Math.abs(at(0, 1) - at(1, 1)) < 1e-4 && Math.abs(at(1, 1) - at(2, 1)) < 1e-4;
      return !(flat && [0, 1, 2].every((corner) => at(corner, 0) > right - 4.2));
    });
    expect(kept.length).toBeLessThan(mesh.positions.length / 9);
    const positions = kept.flatMap((face) => Array.from(mesh.positions.slice(face * 9, face * 9 + 9)));
    const normals = kept.flatMap((face) => Array.from(mesh.normals!.slice(face * 9, face * 9 + 9)));
    const open = { ...part, id: "open", importedMesh: { ...mesh, positions, normals, triangleCount: kept.length } } as WorkplaneShape;
    expect(outlineOffsetPlan(runtime, open, 0.2, false, "round")).toBeNull();
  });

  it("takes an outline of curves, whose walls have points of the kernel's own half way up", async () => {
    const plain = await cadShapeFromSketchProfile(curved(0), 6);
    const levels = plain.importedMesh!.positions.filter((_, index) => index % 3 === 1);
    expect(levels.some((y) => y > 0.1 && y < 5.9)).toBe(true);
    for (const extra of [
      {},
      { rotation: 200, rotationX: 40, rotationZ: -15, mirrorX: true },
      // The chords along its curves are stretched with it, off the curve by more than the kernel left them.
      { width: plain.width * 4, depth: plain.depth * 2.5 },
    ] as Partial<WorkplaneShape>[]) {
      const part = { ...plain, x: 7, z: -11, elevation: 3, ...extra };
      const grown = await offsetThroughOutlines(part, D, false, "round", joinParts);
      expectGrownBy(part, grown);
      expectExactBodyInPlace(grown!);
      const smaller = await offsetThroughOutlines(part, D, true, "round", joinParts);
      expectGrownBy(smaller!, part);
    }
  }, 90_000);

  it("takes a drawing of many curves, over the triangle limit", async () => {
    const part = await cadShapeFromSketchProfile(curved(60), 3);
    expect(triangles(part)).toBeGreaterThan(4000);
    expectGrownBy(part, await offsetThroughOutlines(part, D, false, "round", joinParts));
  }, 90_000);

  it("leaves a body with a step or a slope in small pieces to the CAD kernel", async () => {
    // The mesh of a sketch body changed so that it is no straight extrusion: its top rim rounded in steps of 0.04 mm.
    const plain = await cadShapeFromSketchProfile(toothed(9, 14, 3), 4);
    const rounded = runtime.Manifold.union(Array.from({ length: 20 }, (_, index) => runtime.Manifold.cylinder(4 - 0.04 * (20 - index), 10 - 0.04 * index, 10 - 0.04 * index, 96)));
    const mesh = rounded.getMesh();
    const positions = Array.from(mesh.triVerts).flatMap((vertex) => [mesh.vertProperties[vertex * mesh.numProp], mesh.vertProperties[vertex * mesh.numProp + 2], -mesh.vertProperties[vertex * mesh.numProp + 1]]);
    const stepped = { ...plain, width: 20, depth: 20, size: 20, importedMesh: { positions, baseWidth: 20, baseDepth: 20, baseHeight: 4, triangleCount: positions.length / 9, sourceFormat: "json" as const } };
    expect(outlineOffsetPlan(runtime, stepped, D, false, "round")).toBeNull();
    rounded.delete();
  });

  it("keeps the turn, the mirror and the stretch of the body", async () => {
    const plain = await cadShapeFromSketchProfile(toothed(9, 14, 3), 4);
    for (const extra of [
      { rotation: 25, rotationX: 90 },
      { rotation: 200, rotationX: 40, rotationZ: -15 },
      { mirrorX: true, rotation: 30 },
      { width: plain.width * 2, depth: plain.depth * 0.7 },
    ] as Partial<WorkplaneShape>[]) {
      const part = { ...plain, x: 7, z: -11, elevation: 3, ...extra };
      const grown = await offsetThroughOutlines(part, D, false, "round", joinParts);
      expectGrownBy(part, grown);
      expectExactBodyInPlace(grown!);
    }
  }, 60_000);

  it("has its exact body in the same place, turned, mirrored and stretched", async () => {
    // No symmetry, so a turn or a mirror gone wrong shows.
    const corners: [number, number][] = [[0, 0], [30, 0], [30, 6], [9, 8], [7, 21], [0, 17]];
    const profile: SketchProfile = {
      points: corners.map(([x, z], index) => ({ id: `p${index}`, x, z, mode: "corner" as const })),
      segments: corners.map((_, index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % corners.length}` })),
    };
    const plain = await cadShapeFromSketchProfile(profile, 4);
    for (const extra of [
      {},
      { rotation: 25, rotationX: 90 },
      { rotation: 200, rotationX: 40, rotationZ: -15 },
      { mirrorX: true, rotation: 30 },
      { mirrorY: true, mirrorZ: true, rotationX: 20 },
      { width: plain.width * 2, depth: plain.depth * 0.7, rotation: 40 },
    ] as Partial<WorkplaneShape>[]) {
      const grown = await offsetThroughOutlines({ ...plain, x: 7, z: -11, elevation: 3, ...extra }, D, false, "round", joinParts);
      expectExactBodyInPlace(grown!);
    }
  }, 60_000);

  it("takes a very large outline without the CAD kernel", async () => {
    const part = await cadShapeFromSketchProfile(toothed(1100, 100), 4);
    const grown = await offsetThroughOutlines(part, D, false, "round", joinParts);
    // More pieces than a sketch takes: the 2D kernel's body alone, without a try at the exact one.
    expect(grown).not.toBeNull();
    expect(grown!.cadBrep).toBeUndefined();
  }, 90_000);

  it("keeps the height when it goes sideways only", async () => {
    const part = await cadShapeFromSketchProfile(toothed(9, 14, 3), 4);
    const wider = await offsetThroughOutlines(part, 1, false, "sharp", joinParts, { sideways: true });
    expectLevels(part, wider!, 0);
    expect(outlineError(part, wider!, 1, "sharp")).toBeLessThan(0.012);
  });

  it("leaves everything that is no plain extrusion to the CAD kernel", async () => {
    const part = await cadShapeFromSketchProfile(toothed(9, 14, 3), 4);
    const others: Partial<WorkplaneShape>[] = [
      { extrudeTwist: 20 },
      { taperTopWidth: 10 },
      { sketchOperation: "revolve" },
      { sketchOperation: "sweep" },
      { edgeTreatments: [{ id: "e", kind: "fillet", edgeIds: [1], amount: 1 }] as unknown as WorkplaneShape["edgeTreatments"] },
    ];
    for (const extra of others) expect(outlineOffsetPlan(runtime, { ...part, ...extra }, D, false, "round"), JSON.stringify(extra)).toBeNull();
    expect(await offsetThroughOutlines({ ...part, kind: "box", sketchProfile: undefined, importedMesh: undefined }, D, false, "round", joinParts)).toBeNull();
    expect(await offsetThroughOutlines(text({ bevel: 0.5 }), D, false, "round", joinParts)).toBeNull();
    // Nothing is left of a body thinner than twice the distance.
    expect(await offsetThroughOutlines(part, 2.5, true, "round", joinParts)).toBeNull();
  });
});

describe("a group of flat bodies", () => {
  const texts = () => [
    text({ id: "a", text: "Grandmother's kitchen", width: 130, size: 130, depth: 13, z: -20 }),
    text({ id: "b", text: "since nineteen eighty-four", width: 130, size: 130, depth: 10, z: 0, textStroke: stroke("grow", 0.3) }),
    text({ id: "c", text: "open every day but Sunday", width: 130, size: 130, depth: 10, z: 20, textStroke: stroke("center", 0.5) }),
  ];

  it("grows several texts together over the triangle limit", async () => {
    const group = (await joinParts(texts()))!;
    expect(triangles(group)).toBeGreaterThan(3000);
    const grown = await offsetThroughOutlines(group, D, false, "round", joinParts);
    expect(grown!.id).toBe(group.id);
    expect(grown!.groupedShapes).toHaveLength(3);
    expectGrownBy(group, grown);
    expectLevels(group, grown!, D);
  }, 120_000);

  it("grows a group in a group, moved and turned as a whole", async () => {
    const inner = (await joinParts(texts().slice(1)))!;
    const outer = (await joinParts([texts()[0], inner]))!;
    const part = { ...outer, x: outer.x + 12, rotation: 35, elevation: 6 };
    expectGrownBy(part, await offsetThroughOutlines(part, D, false, "round", joinParts));
  }, 120_000);

  it("leaves a group with a hole, an intersection and a shrunk group to the other ways", async () => {
    const plate = await cadShapeFromSketchProfile(toothed(9, 30, 3), 4);
    const label = text({ id: "hole", width: 30, size: 30, depth: 8, x: 0, z: 18, elevation: -1, height: 8, hole: true });
    const cut = (await joinParts([plate, label]))!;
    expect(restoreGroupedChildren(cut).some((part) => part.hole)).toBe(true);
    // Part by part the letters would have grown with the plate: a wider cut where a grown body has a narrower one.
    expect(await offsetThroughOutlines(cut, D, false, "round", joinParts)).toBeNull();
    const nested = (await joinParts([cut, text({ id: "far", z: 60 })]))!;
    expect(await offsetThroughOutlines(nested, D, false, "round", joinParts)).toBeNull();
    const common = (await buildIntersectionShapeFromSelection([plate, { ...plate, id: "other", x: plate.x + 5 }], 500_000)) as unknown as { group: WorkplaneShape | null };
    expect(common.group).not.toBeNull();
    expect(await offsetThroughOutlines({ ...common.group!, groupOperation: "intersection" }, D, false, "round", joinParts)).toBeNull();
    expect(await offsetThroughOutlines((await joinParts(texts().slice(0, 2)))!, D, true, "round", joinParts)).toBeNull();
    // And a group with a part that is not flat.
    const boxed = (await joinParts([plate, { id: "box", name: "Box", kind: "box", color: "#111111", x: 60, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0 } as WorkplaneShape]))!;
    expect(await offsetThroughOutlines(boxed, D, false, "round", joinParts)).toBeNull();
  }, 120_000);

  it("leaves a group with a hidden part whole, so the part is not lost", async () => {
    const group = (await joinParts(texts().slice(0, 2)))!;
    const hidden = { ...group, groupedShapes: group.groupedShapes!.map((part, index) => (index ? { ...part, hidden: true } : part)) };
    expect(await offsetThroughOutlines(hidden, D, false, "round", joinParts)).toBeNull();
  }, 60_000);

  it("keeps the one colour of a group inside a multicolour one", async () => {
    const short = (id: string, color: string, x: number) => text({ id, text: "L", width: 10, size: 10, depth: 12, x, z: 0, color });
    const inner = { ...(await joinParts([short("a", "#00ff00", 0), short("b", "#ffff00", 20)]))!, multicolor: false, color: "#0000ff" };
    const outer = { ...(await joinParts([inner, short("c", "#ff0000", 40)]))!, multicolor: true };
    const grown = await offsetThroughOutlines(outer, D, false, "round", joinParts);
    expect(grown!.multicolor).toBe(true);
    expect(grown!.groupedShapes!.map((part) => part.color).sort()).toEqual(["#0000ff", "#0000ff", "#ff0000"]);
  }, 60_000);

  it("keeps the paint of a painted part", async () => {
    const plain = await cadShapeFromSketchProfile(toothed(9, 14, 3), 4);
    const dot: NonNullable<WorkplaneShape["paint"]>[number] = { mode: "circle", color: "#00ff00", diameter: 4, size: [plain.width, plain.height, plain.depth], point: [12, 2, 0], normal: [0, 1, 0] };
    const group = { ...(await joinParts([{ ...plain, id: "a", paint: [dot] }, { ...plain, id: "b", x: 40 }]))!, multicolor: true };
    const paintOf = (shape: WorkplaneShape | null) => shape!.groupedShapes!.map((part) => part.paint?.length ?? 0).sort();
    expect(paintOf(group)).toEqual([0, 1]);
    expect(paintOf(await offsetThroughOutlines(group, D, false, "round", joinParts, { keepPaint: true }))).toEqual([0, 1]);
    // A copy cut with is a hole, which shows no paint.
    expect(paintOf(await offsetThroughOutlines(group, D, false, "round", joinParts))).toEqual([0, 0]);
  }, 60_000);

  it("does not open a group of texts stretched unevenly, whose letters would come out narrower than drawn", async () => {
    const group = (await joinParts([text({ id: "a", text: "L", width: 20, size: 20, depth: 20, x: 0 }), text({ id: "b", text: "F", width: 20, size: 20, depth: 20, x: 25 })]))!;
    const wide = { ...group, width: shapeWidth(group) * 1.5 };
    expect(groupOpensAsDrawn(wide)).toBe(false);
    expect(await offsetThroughOutlines(wide, D, false, "round", joinParts)).toBeNull();
    const even = { ...group, width: shapeWidth(group) * 1.5, size: shapeWidth(group) * 1.5, depth: shapeDepth(group) * 1.5 };
    expect(groupOpensAsDrawn(even)).toBe(true);
    expectGrownBy(even, await offsetThroughOutlines(even, D, false, "round", joinParts));
  }, 60_000);

  it.each([["Outline", "center"], ["Wider", "grow"], ["Inner line", "inside"]] as const)("keeps the line round the letters as wide as a resized group draws it (%s)", async (_name, align) => {
    const lined = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) => text({ id, text: "Lf", width: 30, size: 30, depth: 20, x, textStroke: stroke(align, 1), ...extra });
    const group = (await joinParts([lined("a", 0), lined("b", 32, { rotation: 20 })]))!;
    for (const by of [2, 0.6]) {
      const resized = { ...group, width: shapeWidth(group) * by, size: shapeWidth(group) * by, depth: shapeDepth(group) * by, height: group.height * by };
      expectGrownBy(resized, await offsetThroughOutlines(resized, D, false, "round", joinParts));
    }
    // Other sizes in mm the group stretches go the kernel's way.
    const ringed = (await joinParts([lined("a", 0, { textKeyring: { side: "left", diameter: 4, offset: 3, ear: true } as WorkplaneShape["textKeyring"] }), lined("b", 60)]))!;
    expect(await offsetThroughOutlines({ ...ringed, width: shapeWidth(ringed) * 2, size: shapeWidth(ringed) * 2, depth: shapeDepth(ringed) * 2 }, D, false, "round", joinParts)).toBeNull();
  }, 60_000);
});
