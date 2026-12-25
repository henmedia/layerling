import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { JSDOM } from "jsdom";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withColorsBuiltAgain, withGroupColorBack, withGroupColorsAsPaint, withPaintedColorBack, withPaintSince } from "@/components/workplane/groupColorsAsPaint";
import type { CadModifierEdge, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { cloneWorkplaneShapeSnapshot, compactEdgeTreatmentHistory, restoreShapeBeforeEdgeTreatment, edgeTreatmentAppliedFrame } from "@/lib/edgeTreatmentHistory";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { cutAlongSolids } from "@/lib/facePaintCut";
import { closeSeams } from "@/lib/meshSeams";
import type { PaintStroke } from "@/lib/paint";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { paintedWorldMesh, withRebasedPaint } from "@/lib/paintMesh";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { meshExportFile } from "@/lib/meshExportFile";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { openWallPositions } from "@/lib/shellOpenWall";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A group cut into one body and showing its parts' colours (Multicolor), rounded, chamfered, hollowed or offset by the
 * real kernel: it becomes a body without parts, and its colours go over as paint.
 */

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => {
  const { dirname } = await import("node:path");
  const { fileURLToPath, pathToFileURL } = await import("node:url");
  return {
    ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
    CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(dirname(fileURLToPath(import.meta.resolve("occt-wasm")))).href,
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const { dirname, join } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const dir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(dir, "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});
if (typeof globalThis.DOMParser === "undefined") (globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const kernel = await manifoldModule();
  kernel.setup();
  rememberManifoldRuntime(kernel);
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;
let requestId = 0;
async function ask(request: object) {
  requestId += 1;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
  return replies.find((entry) => (entry as { requestId?: number }).requestId === requestId)!;
}


const RED = "#d41721", BLUE = "#2563eb", GREEN = "#16a34a";
function box(id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over } as unknown as WorkplaneShape;
}
const hole = (x: number, over: Partial<WorkplaneShape> = {}) => box("hole", "#888888", x, { hole: true, width: 6, depth: 6, size: 6, height: 30, elevation: -5, ...over });
async function group(parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) {
  const built = (await buildGroupedShapeFromSelection(parts, 250_000)).group!;
  expect(built.importedMesh).toBeTruthy();
  return { ...built, multicolor: true, ...over } as WorkplaneShape;
}
/** Two boxes side by side, red to the left and blue to the right, with a square hole through the blue one. */
const halves = (over: Partial<WorkplaneShape> = {}) => group([box("red", RED, -10), box("blue", BLUE, 10), hole(10)], over);

const asPart = (shape: WorkplaneShape) => {
  if (shape.cadBrep) return { brep: shape.cadBrep };
  const mesh = meshForShape(shape);
  return { positions: new Float32Array(mesh.vertices.flat()), indices: new Uint32Array(mesh.faces.flat()) };
};
/** What the kernel makes of the body, laid in as the editor does (cadModifiedShape, bakedEdgeTreatmentPreview). */
async function worked(shape: WorkplaneShape, kind: string, amount: number, pick: (edge: CadModifierEdge) => boolean, over: object = {}) {
  await import("@/workers/cadModifier.worker");
  const ready = await ask({ type: "prepare", parts: [asPart(shape)], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error(JSON.stringify(ready));
  const edgeIds = ready.edges.filter((edge) => edge.selectable && pick(edge)).map((edge) => edge.id);
  const made = await ask({ type: "preview", kind, edgeIds, amount, quality: "draft", chamferAngle: 45, ...over });
  if (made.type !== "preview") throw new Error(JSON.stringify(made));
  return withGroupColorsAsPaint(shape, shapeFromCadMesh(shape, made.positions, made.normals, made.indices, made.brep, made.deflection)!, { newSurface: kind !== "offset" });
}
const edgeWhere = (test: (x: number, y: number, z: number) => boolean) => (edge: CadModifierEdge) => {
  for (let at = 0; at + 2 < edge.points.length; at += 3) if (!test(edge.points[at], edge.points[at + 1], edge.points[at + 2])) return false;
  return true;
};
const none = () => false;

type Face = { color: string; area: number; middle: THREE.Vector3; normal: THREE.Vector3; low: number; high: number };
function facesOf(shape: WorkplaneShape): Face[] {
  const painted = paintedWorldMesh(shape);
  const mesh = painted?.mesh ?? meshForShape(shape);
  return mesh.faces.map((face, index) => {
    const triangle = new THREE.Triangle(...face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
    return { color: (painted?.faceColors[index] ?? shape.color).toLowerCase(), area: triangle.getArea(), middle: triangle.getMidpoint(new THREE.Vector3()), normal: triangle.getNormal(new THREE.Vector3()), low: Math.min(triangle.a.x, triangle.b.x, triangle.c.x), high: Math.max(triangle.a.x, triangle.b.x, triangle.c.x) };
  });
}
const areaOf = (faces: Face[], color: string, where: (face: Face) => boolean = () => true) => faces.reduce((sum, face) => sum + (face.color === color && where(face) ? face.area : 0), 0);
function isClosed(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  return closeSeams(mesh.vertices.flat(), mesh.faces.flat(), 1e-6).closed;
}
/** Nothing of the group is left on the body. */
function expectSingleBody(shape: WorkplaneShape) {
  expect(shape.groupedShapes).toBeUndefined();
  expect(shape.multicolor).toBeUndefined();
  expect(shape.groupOperation).toBeUndefined();
  expect(isClosed(shape)).toBe(true);
}

/** The same body whatever its paint: exact form, volume and surface. */
function expectSameBody(one: WorkplaneShape, other: WorkplaneShape) {
  expect(Boolean(one.cadBrep)).toBe(Boolean(other.cadBrep));
  const measure = (shape: WorkplaneShape) => {
    const mesh = meshForShape(shape);
    let [volume, area] = [0, 0];
    for (const face of mesh.faces) {
      const [a, b, c] = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner]));
      volume += a.dot(b.clone().cross(c)) / 6;
      area += new THREE.Triangle(a, b, c).getArea();
    }
    return { volume, area };
  };
  expect(measure(one).volume).toBeCloseTo(measure(other).volume, 1);
  expect(measure(one).area).toBeCloseTo(measure(other).area, 1);
}
/** Red reaches no further than the seam at `x`, and blue begins there. */
function expectSeamAt(faces: Face[], x: number) {
  expect(Math.max(...faces.filter(({ color }) => color === RED).map(({ high }) => high))).toBeCloseTo(x, 2);
  expect(Math.min(...faces.filter(({ color }) => color === BLUE).map(({ low }) => low))).toBeCloseTo(x, 2);
}

describe("a Multicolor cut group worked on by the kernel keeps its colours (gp33-111)", () => {
  it.each([["fillet", 2], ["chamfer", 2]] as const)("a %s on the edge of one part has that part's colour, all else stays", async (kind, amount) => {
    const body = await halves();
    const made = await worked(body, kind, amount, edgeWhere((x, y) => x > 19.9 && y > 19.9));
    expectSingleBody(made);
    const faces = facesOf(made);
    // Every face to the left of the seam is red, every one to the right blue, the new strip and the hole's walls too.
    expect(areaOf(faces, RED, ({ middle }) => middle.x > 0.01)).toBeCloseTo(0, 3);
    expect(areaOf(faces, BLUE, ({ middle }) => middle.x < -0.01)).toBeCloseTo(0, 3);
    expect(areaOf(faces, RED)).toBeCloseTo(5 * 400, 1);
    expect(areaOf(faces, RED) + areaOf(faces, BLUE)).toBeCloseTo(faces.reduce((sum, face) => sum + face.area, 0), 3);
  });

  it.each([["fillet", Math.PI], ["chamfer", 2 * Math.SQRT2]] as const)("a long %s over two parts changes colour where they meet, and the flat sides keep their seam", async (kind, width) => {
    const body = await halves();
    const edge = edgeWhere((_x, y, z) => y > 19.9 && z > 9.9);
    const made = await worked(body, kind, 2, edge);
    expectSingleBody(made);
    expectSameBody(made, await worked({ ...body, multicolor: false }, kind, 2, edge));
    const faces = facesOf(made);
    const strip = ({ normal }: Face) => normal.y > 0.02 && normal.z > 0.02;
    for (const color of [RED, BLUE]) {
      expect(areaOf(faces, color, strip) / (20 * width), color).toBeGreaterThan(0.99);
      expect(areaOf(faces, color, strip) / (20 * width), color).toBeLessThan(1.0001);
    }
    expectSeamAt(faces, 0);
    const flat = ({ normal, middle }: Face) => normal.y > 0.999 && middle.y > 19.9;
    expect(areaOf(faces, RED, flat)).toBeCloseTo(20 * 18, 0);
    expect(areaOf(faces, BLUE, flat)).toBeCloseTo(20 * 18 - 36, 0);
  });

  it("hollowed: the outside stays, the inside of each part has its colour", async () => {
    const body = await group([box("red", RED, -10), box("blue", BLUE, 10, { height: 12 }), hole(-10, { height: 8, elevation: 16 })]);
    const made = await worked(body, "shell", 1.5, none, { shellOpenings: "bottom" });
    expectSingleBody(made);
    const outside = (face: Face) => Math.abs(face.normal.z) > 0.99 && Math.abs(face.middle.z) > 9.99;
    expect(areaOf(facesOf(made), RED, outside)).toBeCloseTo(2 * 400, 1);
    expect(areaOf(facesOf(made), BLUE, outside)).toBeCloseTo(2 * 240, 1);
    expect(areaOf(facesOf(made), BLUE, ({ middle }) => middle.x < -1.6)).toBeCloseTo(0, 3);
  });

  it("a painted body with a hole: its paint stays, the fillet has the body's own colour", async () => {
    const patch: PaintStroke = { mode: "circle", size: [20, 20, 20], point: [-5, 20, 0], normal: [0, 1, 0], diameter: 6, color: RED } as PaintStroke;
    const body = await group([box("part", GREEN, 0, { paint: [patch] }), hole(5)]);
    const made = await worked(body, "fillet", 1.5, edgeWhere((x, y, z) => y > 19.9 && (Math.abs(x) > 9.9 || Math.abs(z) > 9.9)));
    expectSingleBody(made);
    expect(made.color.toLowerCase()).toBe(GREEN);
    const faces = facesOf(made);
    expect(areaOf(faces, RED) / (Math.PI * 9)).toBeGreaterThan(0.98);
    expect(areaOf(faces, RED) / (Math.PI * 9)).toBeLessThan(1.01);
    expect(areaOf(faces, RED, ({ normal }) => normal.y < 0.999)).toBeCloseTo(0, 3);
  });

  it("turned, resized, with a hidden part and a group inside", async () => {
    const inner = { ...(await buildGroupedShapeFromSelection([box("blue", BLUE, 10), hole(10)], 250_000)).group!, multicolor: true, id: "inner" } as WorkplaneShape;
    const body = await group([box("red", RED, -10), inner, box("ghost", GREEN, 0, { hidden: true, height: 8 }), hole(-10)], { rotation: 30, x: 7, elevation: 3 });
    const wide = { ...body, width: body.width! * 1.5 };
    const made = await worked(wide, "fillet", 1, edgeWhere((_x, y) => y > 22.9));
    expectSingleBody(made);
    const faces = facesOf(made);
    const total = faces.reduce((sum, face) => sum + face.area, 0);
    expect(areaOf(faces, GREEN)).toBe(0);
    expect(areaOf(faces, RED) / total).toBeGreaterThan(0.45);
    expect(areaOf(faces, BLUE) / total).toBeGreaterThan(0.45);
    // The seam stands where the parts meet, turned with the group.
    const along = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 6);
    const side = ({ middle }: Face) => (middle.x - 7) * along.x + middle.z * along.z;
    expect(areaOf(faces, RED, (face) => side(face) > 0.05)).toBeLessThan(0.05);
    expect(areaOf(faces, BLUE, (face) => side(face) < -0.05)).toBeLessThan(0.05);
  });

  it("the fillet taken off gives the group back with its parts and colours, its own colour too", async () => {
    const body = await halves({ color: "#ffcc00" });
    const made = await worked(body, "fillet", 2, edgeWhere((x, y) => x > 19.9 && y > 19.9));
    // A colour nobody saw does not come to light.
    expect([RED, BLUE]).toContain(made.color.toLowerCase());
    const entry = { id: "one", createdAt: 1, feature: { kind: "fillet" as const, amount: 2, edgeCount: 1 }, before: body, appliedFrame: edgeTreatmentAppliedFrame(made) };
    const back = withGroupColorBack(restoreShapeBeforeEdgeTreatment({ ...made, edgeTreatments: [entry.feature], edgeTreatmentHistory: [entry] }, entry), body);
    expect(back.multicolor).toBe(true);
    expect(back.groupedShapes!.map((part) => part.color)).toEqual(body.groupedShapes!.map((part) => part.color));
    expect(back.color).toBe("#ffcc00");
    expect(back.paint).toBeUndefined();
  });

  it("the fillet changed to a larger one, from the group as it was, has its colours fresh", async () => {
    const body = await halves();
    const corner = edgeWhere((x, y) => x > 19.9 && y > 19.9);
    const small = await worked(body, "fillet", 1, corner);
    const entry = { id: "one", createdAt: 1, feature: { kind: "fillet" as const, amount: 1, edgeCount: 1 }, before: body, appliedFrame: edgeTreatmentAppliedFrame(small) };
    const restored = withGroupColorBack(restoreShapeBeforeEdgeTreatment({ ...small, edgeTreatments: [entry.feature], edgeTreatmentHistory: [entry] }, entry), body);
    const large = await worked(restored, "fillet", 4, corner);
    expectSingleBody(large);
    const faces = facesOf(large);
    expect(areaOf(faces, RED)).toBeCloseTo(5 * 400, 1);
    expect(areaOf(faces, RED, ({ middle }) => middle.x > 0.01)).toBeCloseTo(0, 3);
  });

  it("hollowed again at another size it has its colours inside too, and paint laid on since", async () => {
    const body = await halves();
    const open = { shellOpenings: "top" };
    const once = await worked(body, "shell", 1.5, none, open);
    const stroke = { mode: "circle", size: [40, 20, 20], point: [-10, 10, 10], normal: [0, 0, 1], diameter: 6, color: GREEN } as PaintStroke;
    const stale = { ...once, width: 60, paint: [...once.paint!, stroke] };
    const placed = await worked({ ...body, width: 60 }, "shell", 1.5, none, open);
    const again = withColorsBuiltAgain(stale, placed)!;
    const faces = facesOf(again);
    // Inside and outside change colour where the parts meet.
    const outside = ({ middle, normal }: Face) => Math.abs(normal.z) > 0.99 && Math.abs(middle.z) > 9.99 || normal.y < -0.99 && middle.y < 0.01;
    expect(areaOf(faces, BLUE, (face) => outside(face) && face.middle.x < -0.01)).toBeCloseTo(0, 2);
    expect(areaOf(faces, RED, outside) + areaOf(faces, GREEN, outside)).toBeCloseTo(3 * 30 * 20, 0);
    const floor = ({ normal, middle }: Face) => normal.y > 0.99 && middle.y < 2;
    expect(areaOf(faces, RED, floor)).toBeCloseTo(28.5 * 17, 1);
    expect(areaOf(faces, BLUE, floor)).toBeGreaterThan(28.5 * 17 - 12.1 * 9.1);
    expect(areaOf(faces, GREEN)).toBeGreaterThan(38);
    // A colour changed on the hollowed body stays changed, on the new walls too.
    const changed = facesOf(withColorsBuiltAgain({ ...stale, paint: once.paint!.map((entry) => ({ ...entry, color: GREEN })) }, placed)!);
    expect(areaOf(changed, BLUE)).toBe(0);
    expect(areaOf(changed, GREEN, floor)).toBeCloseTo(areaOf(faces, BLUE, floor), 3);
  });

  it("hollowed, turned, rounded and given another wall, the new inside has each part's colour", async () => {
    // As the editor does it (rehollowedShape): the rounding laid on the turned body comes off, the group is hollowed again, the rounding goes on again.
    const body = await halves({ rotation: 90 });
    const open = { shellOpenings: "top" };
    const upright = edgeWhere((x, _y, z) => Math.abs(x) > 9.9 && Math.abs(z) > 19.9);
    const roundedWith = async (wall: number) => {
      const hollowed = await worked(body, "shell", wall, none, open);
      return withRebasedPaint(hollowed, { ...(await worked(hollowed, "fillet", 1, upright)), paint: undefined });
    };
    const [stale, placed] = [await roundedWith(1.5), await roundedWith(3.5)];
    const again = withColorsBuiltAgain(stale, placed)!;
    const inside = ({ middle }: Face) => middle.y > 3.6 && middle.y < 19.9 && Math.abs(middle.x) < 6.6 && Math.abs(middle.z) < 16.6;
    // The group turned by 90 degrees: its red part lies at one end of z, the blue one at the other.
    const [red, blue] = [RED, BLUE].map((color) => areaOf(facesOf(again), color, inside));
    expect(red).toBeGreaterThan(2 * 16.5 * 16 * 0.98);
    expect(blue).toBeGreaterThan(2 * 16.5 * 16 * 0.98);
    // Laid over from the body as it was, the walls that moved had no colour of their own.
    const moved = facesOf(withRebasedPaint(stale, placed));
    expect(Math.min(areaOf(moved, RED, inside) / red, areaOf(moved, BLUE, inside) / blue)).toBeLessThan(0.7);
  });

  it("a group that is not cut, two solids into each other with Multicolor on, a hidden part in it or not", async () => {
    for (const more of [[], [box("ghost", GREEN, 0, { hidden: true, height: 8 })]]) {
      const plain = { ...groupedShape([box("red", RED, -8), box("blue", BLUE, 8, { height: 14 }), ...more])!, multicolor: true, x: 5, elevation: 2, rotation: 25 } as WorkplaneShape;
      expect(plain.importedMesh).toBeUndefined();
      const fused = (await buildGroupedShapeFromSelection([box("red", RED, -8), box("blue", BLUE, 8, { height: 14 }), hole(8, { x: 8 })], 250_000)).group!;
      const whole = { ...fused, x: 5, elevation: 2, rotation: 25, groupedShapes: undefined, multicolor: undefined } as WorkplaneShape;
      const made = withGroupColorsAsPaint(plain, whole);
      expectSingleBody(made);
      const faces = facesOf(made);
      expect(areaOf(faces, GREEN)).toBe(0);
      const top = (y: number) => ({ normal, middle }: Face) => normal.y > 0.99 && Math.abs(middle.y - y) < 0.01;
      expect(areaOf(faces, RED, top(22))).toBeCloseTo(400, 1);
      expect(areaOf(faces, BLUE, top(22))).toBeCloseTo(0, 3);
      expect(areaOf(faces, BLUE, top(16))).toBeCloseTo(16 * 20 - 36, 1);
    }
  });

  it.each([["fillet", Math.PI], ["chamfer", 2 * Math.SQRT2]] as const)("a %s over three parts, turned and resized", async (kind, width) => {
    const body = await group([box("red", RED, -20), box("green", GREEN, 0), box("blue", BLUE, 20), hole(20)], { x: 4, elevation: 3, rotation: 90 });
    const made = await worked({ ...body, width: 90 }, kind, 2, edgeWhere((x, y) => y > 22.9 && x > 13.9));
    expectSingleBody(made);
    const faces = facesOf(made);
    const strip = ({ normal }: Face) => normal.y > 0.02 && normal.x > 0.02;
    for (const color of [RED, GREEN, BLUE]) {
      expect(areaOf(faces, color, strip) / (30 * width), color).toBeGreaterThan(0.99);
      expect(areaOf(faces, color, strip) / (30 * width), color).toBeLessThan(1.001);
    }
  });

  it.each([1.5, 3])("hollowed, open at the top and closed, with a wall of %s mm: each part's colour on its own half inside", async (wall) => {
    const body = await halves();
    for (const shellOpenings of ["top", "none"]) {
      const made = await worked(body, "shell", wall, none, { shellOpenings });
      expectSingleBody(made);
      expectSameBody(made, await worked({ ...body, multicolor: false }, "shell", wall, none, { shellOpenings }));
      const faces = facesOf(made);
      expectSeamAt(faces, 0);
      const open = shellOpenings === "top";
      const [long, deep, high] = [20 - wall, 20 - 2 * wall, open ? 20 - wall : 20 - 2 * wall];
      const inside = long * deep * (open ? 1 : 2) + 2 * long * high + deep * high;
      expect(areaOf(faces, RED), shellOpenings).toBeCloseTo(5 * 400 - (open ? long * deep : 0) + inside, 0);
    }
  });

  it("a part inside another shows on the floor of the hollow, a box and a round one", async () => {
    const above = hole(0, { elevation: 15, height: 10 });
    const floor = ({ normal, middle }: Face) => normal.y > 0.99 && Math.abs(middle.y - 2) < 0.01;
    const small = facesOf(await worked(await group([box("blue", BLUE, 0, { width: 10, depth: 10, height: 6 }), box("red", RED, 0), above]), "shell", 2, none, { shellOpenings: "top" }));
    expect(areaOf(small, BLUE, floor)).toBeCloseTo(100, 1);
    expect(areaOf(small, RED, floor)).toBeCloseTo(256 - 100, 1);
    const made = await worked(await group([box("blue", BLUE, 0, { kind: "cylinder", width: 12, depth: 12, height: 6 }), box("red", RED, 0), above]), "shell", 2, none, { shellOpenings: "top" });
    expectSingleBody(made);
    const round = facesOf(made);
    expect(areaOf(round, BLUE, floor) / (Math.PI * 36)).toBeGreaterThan(0.98);
    expect(areaOf(round, BLUE, floor) / (Math.PI * 36)).toBeLessThan(1.001);
    expect(areaOf(round, BLUE, floor) + areaOf(round, RED, floor)).toBeCloseTo(256, 1);
  });

  it("a cylinder standing in a box: its rim rounded is its own, the inner corner round its foot changes colour half way", async () => {
    const body = await group([box("red", RED, 0, { width: 30, depth: 30, height: 10 }), box("blue", BLUE, 0, { kind: "cylinder", width: 10, depth: 10, height: 20 }), hole(12)]);
    const rim = await worked(body, "fillet", 1.5, edgeWhere((_x, y) => y > 19.9));
    expectSingleBody(rim);
    expect(areaOf(facesOf(rim), RED, ({ middle }) => middle.y > 10.01)).toBeCloseTo(0, 3);
    expect(areaOf(facesOf(rim), BLUE, ({ middle }) => middle.y < 9.99)).toBeCloseTo(0, 3);
    const [a, r] = [5, 2];
    const foot = await worked(body, "fillet", r, edgeWhere((x, y, z) => Math.abs(y - 10) < 0.01 && Math.hypot(x, z) < 5.1));
    expectSingleBody(foot);
    const strip = ({ normal, middle }: Face) => normal.y > 0.02 && normal.y < 0.999 && middle.y > 10;
    const faces = facesOf(foot);
    const ring = (from: number, to: number) => 2 * Math.PI * r * ((a + r) * (to - from) - r * (Math.sin(to) - Math.sin(from)));
    expect(areaOf(faces, BLUE, strip) / ring(0, Math.PI / 4)).toBeCloseTo(1, 1);
    expect(areaOf(faces, RED, strip) / ring(Math.PI / 4, Math.PI / 2)).toBeCloseTo(1, 1);
  });

  it("an inner corner that runs along two parts standing on a third changes colour where they meet", async () => {
    const body = await group([box("green", GREEN, 0, { width: 40, depth: 40, height: 5 }), box("red", RED, -10, { height: 25 }), box("blue", BLUE, 10, { height: 25 }), hole(0, { z: 16 })]);
    const made = await worked(body, "fillet", 2, edgeWhere((_x, y, z) => Math.abs(y - 5) < 0.01 && Math.abs(z + 10) < 0.01));
    expectSingleBody(made);
    const strip = (face: Face) => face.normal.y > 0.02 && face.normal.z < -0.02 && face.middle.y > 5;
    const faces = facesOf(made);
    expect(areaOf(faces, RED, strip)).toBeCloseTo(areaOf(faces, BLUE, strip), 1);
    expect(areaOf(faces, GREEN, strip) / (40 * Math.PI / 2)).toBeCloseTo(1, 1);
    expect(areaOf(faces, RED, strip) / (20 * Math.PI / 2)).toBeCloseTo(1, 1);
  });

  it("the 3MF and the OBJ have the colours the body shows", async () => {
    const made = await worked(await halves(), "fillet", 2, edgeWhere((_x, y, z) => y > 19.9 && z > 9.9));
    const shownFaces = facesOf(made);
    const written = await meshExportFile([made], "3mf", "test");
    const back = importedShapesFrom3mf("test.3mf", written.bytes.slice().buffer as ArrayBuffer).shapes.flatMap((shape) => (shape.groupedShapes?.length ? shape.groupedShapes : [shape])).flatMap(facesOf);
    for (const color of [RED, BLUE]) expect(areaOf(back, color), color).toBeCloseTo(areaOf(shownFaces, color), 0);
    const obj = new TextDecoder().decode((await meshExportFile([made], "obj", "test")).bytes);
    // Colours on the points, 0 to 1.
    const points = new Set(obj.split("\n").filter((line) => line.startsWith("v ")).map((line) => `#${line.trim().split(/\s+/).slice(4, 7).map((value) => Math.round(Number(value) * 255).toString(16).padStart(2, "0")).join("")}`));
    expect([...points].sort()).toEqual([BLUE, RED].sort());
  });

  it("a Voronoi wall cut into the hollowed body leaves the colours on what stands", async () => {
    const body = await halves();
    const hollowed = await worked(body, "shell", 2, none, { shellOpenings: "top" });
    const cut = await openWallPositions(body, hollowed, { cell: 10, web: 2.5, seed: 1 }, 2, ["top"]);
    if (!("positions" in cut)) throw new Error(JSON.stringify(cut));
    // As withOpenWall in the editor lays it in.
    const opened = withRebasedPaint(hollowed, splitShapeFromWorldPositions(hollowed, cut.positions, hollowed.id, hollowed.name)!);
    expect(isClosed(opened)).toBe(true);
    const faces = facesOf(opened);
    const outside = ({ normal, middle }: Face) => Math.abs(normal.z) > 0.99 && Math.abs(middle.z) > 9.99;
    expect(areaOf(faces, RED, outside)).toBeGreaterThan(150);
    expect(areaOf(faces, BLUE, outside)).toBeGreaterThan(150);
    expect(areaOf(faces, BLUE, (face) => outside(face) && face.middle.x < -0.01)).toBeCloseTo(0, 2);
    expect(areaOf(faces, RED, (face) => outside(face) && face.middle.x > 0.01)).toBeCloseTo(0, 2);
  });

  it("an offset moves every face: no colour lands in the wrong place", async () => {
    const made = await worked(await halves(), "offset", 0.5, none, { shellEdges: "sharp" });
    expectSingleBody(made);
    const faces = facesOf(made);
    expect(areaOf(faces, BLUE, ({ middle }) => middle.x < -0.6)).toBeCloseTo(0, 2);
  });

  it("a group with Multicolor off stays in one colour", async () => {
    const made = await worked(await halves({ multicolor: false }), "fillet", 2, edgeWhere((x, y) => x > 19.9 && y > 19.9));
    expect(made.paint).toBeUndefined();
    expect(made.color).toBe((await halves()).color);
    expect(made.multicolor).toBeUndefined();
  });
});

describe("the next step on a body that was a Multicolor group (gp33-113)", () => {
  const TOP = { shellOpenings: "top" };
  let entries = 0;
  /** One step as the editor lays and records it (cadModifiedShape, bakedEdgeTreatmentPreview, shapeWithEdgeTreatmentRecord). */
  async function step(shape: WorkplaneShape, kind: string, amount: number, pick: (edge: CadModifierEdge) => boolean = none, over: object = {}) {
    await import("@/workers/cadModifier.worker");
    const ready = await ask({ type: "prepare", parts: [asPart(shape)], sharpAngle: 25, ...(kind === "deleteFace" ? { faces: true } : {}) });
    if (ready.type !== "ready") throw new Error(JSON.stringify(ready));
    const edgeIds = ready.edges.filter((edge) => edge.selectable && pick(edge)).map((edge) => edge.id);
    const faceIds = kind === "deleteFace" ? ready.faces!.list.flatMap((face, id) => ((over as { faces: (at: THREE.Vector3Like) => boolean }).faces(face.center) ? [id] : [])) : undefined;
    const made = await ask({ type: "preview", kind, edgeIds, amount, quality: "draft", chamferAngle: 45, ...over, faces: undefined, faceIds });
    if (made.type !== "preview") throw new Error(JSON.stringify(made));
    const baked = shapeFromCadMesh(shape, made.positions, made.normals, made.indices, made.brep, made.deflection)!;
    const outward = (over as { shellOutward?: boolean }).shellOutward === true;
    const laid = withGroupColorsAsPaint(shape, shape.paint?.length && !shape.groupedShapes?.length ? withRebasedPaint(shape, baked) : baked, { newSurface: kind !== "offset" && !outward, outward });
    entries += 1;
    const feature = { kind: kind as "fillet", amount, edgeCount: edgeIds.length, edgeIds, ...(outward ? { shellOutward: true as const } : {}) };
    return {
      ...laid,
      edgeTreatments: [...(shape.edgeTreatments ?? []), feature],
      edgeTreatmentHistory: [...compactEdgeTreatmentHistory(shape.edgeTreatmentHistory), { id: `step-${entries}`, createdAt: entries, feature, before: cloneWorkplaneShapeSnapshot(shape), appliedFrame: edgeTreatmentAppliedFrame(laid) }],
    } as WorkplaneShape;
  }
  /** The body as it was before one of its steps, with its paint of now (withPaintCarried). */
  const takenOff = (shape: WorkplaneShape, at: number) => withPaintSince(shape, restoreShapeBeforeEdgeTreatment(shape, shape.edgeTreatmentHistory![at]));
  const frontTop = edgeWhere((_x, y, z) => y > 19.9 && z > 9.9);
  const backTop = edgeWhere((_x, y, z) => y > 19.9 && z < -9.9);

  /** Red to the left of the seam and blue to the right, all of it, and the body the one it is with Multicolor off. */
  function expectHalves(shape: WorkplaneShape, x = 0) {
    expectSingleBody(shape);
    const faces = facesOf(shape);
    expect([...new Set(faces.map(({ color }) => color))].sort()).toEqual([BLUE, RED].sort());
    expect(areaOf(faces, BLUE, ({ middle }) => middle.x < x - 0.01)).toBeLessThan(0.05);
    expect(areaOf(faces, RED, ({ middle }) => middle.x > x + 0.01)).toBeLessThan(0.05);
    // A speck narrower than 0.02 mm goes with the piece beside it (MIN_PIECE): no border to see or print.
    expectSeamAt(faces.filter(({ area }) => area > 0.002), x);
  }

  it.each([
    ["fillet, hollow", [["fillet", 2, frontTop], ["shell", 3, none, TOP]]],
    ["hollow, fillet", [["shell", 3, none, TOP], ["fillet", 1, frontTop]]],
    ["two fillets", [["fillet", 2, frontTop], ["fillet", 3, backTop]]],
    ["chamfer, hollow closed", [["chamfer", 2, frontTop], ["shell", 2, none, { shellOpenings: "none" }]]],
    ["hollow, faces of the hole deleted", [["shell", 2, none, TOP], ["deleteFace", 1, none, { faces: ({ x, y, z }: THREE.Vector3Like) => Math.abs(x - 10) < 3.1 && Math.abs(z) < 3.1 && y > 5 && y < 15 }]]],
    ["fillet, fillet, hollow", [["fillet", 2, frontTop], ["fillet", 3, backTop], ["shell", 1.5, none, TOP]]],
  ] as [string, [string, number, (edge: CadModifierEdge) => boolean, object?][]][])("%s: the new faces have the colours of the parts", async (_name, steps) => {
    let [body, plain] = [await halves(), await halves({ multicolor: false })];
    for (const [kind, amount, pick, over] of steps) {
      body = await step(body, kind, amount, pick, over);
      plain = await step(plain, kind, amount, pick, over);
      expectHalves(body);
    }
    expectSameBody(body, plain);
  });

  it("moved, turned and made longer between the steps, the parts lie where the body lies", async () => {
    const rounded = await step(await halves(), "fillet", 2, frontTop);
    // The exact body stands where it was made: moved, the kernel gets the mesh.
    const moved = { ...rounded, cadBrep: undefined };
    const long = await step({ ...moved, x: rounded.x + 30, elevation: 5, width: rounded.width! * 1.5 }, "shell", 1.5, none, { shellOpenings: "bottom" });
    expectHalves(long, 30);
    const turned = await step({ ...moved, x: rounded.x - 12, rotation: 90 }, "shell", 1.5, none, TOP);
    expectSingleBody(turned);
    const faces = facesOf(turned);
    const inside = ({ middle }: Face) => middle.y > 3.1 && middle.y < 19.9 && Math.abs(middle.x + 12) < 7.1 && Math.abs(middle.z) < 17.1;
    // Turned by 90 degrees the red part lies at one end of z, whichever, and the blue one at the other.
    const side = Math.sign(faces.filter(({ color }) => color === BLUE).reduce((sum, { middle, area }) => sum + middle.z * area, 0));
    expect(areaOf(faces, BLUE, inside)).toBeGreaterThan(500);
    expect(areaOf(faces, BLUE, ({ middle }) => middle.z * side < -0.01)).toBeLessThan(0.05);
    expect(areaOf(faces, RED, ({ middle }) => middle.z * side > 0.01)).toBeLessThan(0.05);
  });

  it("fillet or chamfer, hollow, then another wall: rim and inside stay in the parts' colours, whichever way the wall changes", async () => {
    const wide = { width: 30, depth: 30, size: 30 };
    const body = await group([box("red", RED, -15, wide), box("blue", BLUE, 15, wide), hole(15, { kind: "cylinder", width: 12, depth: 12, size: 12 })]);
    for (const kind of ["fillet", "chamfer"]) {
      const rounded = await step(body, kind, kind === "fillet" ? 4 : 2, edgeWhere((_x, y, z) => y > 19.9 && z > 14.9));
      for (const [first, second] of kind === "fillet" ? [[3, 4], [4, 2]] : [[2, 3], [3, 1.5]]) {
        const stale = await step(rounded, "shell", first, none, TOP);
        const placed = await step(restoreShapeBeforeEdgeTreatment(stale, stale.edgeTreatmentHistory![1]), "shell", second, none, TOP);
        expectHalves(withPaintSince(stale, placed));
      }
    }
  });

  it("a colour changed since goes on inside and on the wider rim too", async () => {
    const rounded = { ...(await step(await halves(), "fillet", 2, frontTop)), color: "#ffcc00" };
    const stale = await step(rounded, "shell", 3, none, TOP);
    const asRed = (shape: WorkplaneShape) => ({ ...shape, color: shape.color.toLowerCase() === "#ffcc00" ? RED : shape.color });
    expect(stale.color.toLowerCase()).toBe("#ffcc00");
    expectHalves(asRed(stale));
    // Changed on the hollowed body, the group's own first colour, and the other one.
    const group0 = await halves();
    const hollowed = await step(group0, "shell", 3, none, TOP);
    const wider = await step(group0, "shell", 4, none, TOP);
    const yellow = withPaintSince({ ...hollowed, color: "#ffcc00" }, wider);
    expect(yellow.color.toLowerCase()).toBe("#ffcc00");
    expectHalves(asRed(yellow));
    const green = withPaintSince({ ...hollowed, paint: hollowed.paint!.map((entry) => ({ ...entry, color: GREEN })) }, wider);
    expect(areaOf(facesOf(green), BLUE)).toBe(0);
    expectHalves({ ...green, paint: green.paint!.map((entry) => ({ ...entry, color: BLUE })) });
  });

  it("a step taken off, the last or one in the middle, leaves the closed faces in the parts' colours", async () => {
    const hollowed = await step(await step(await halves(), "fillet", 2, frontTop), "shell", 3, none, TOP);
    const back = takenOff(hollowed, 1);
    expect(back.edgeTreatmentHistory).toHaveLength(1);
    expectHalves(back);
    const twice = await step(await step(await step(await halves(), "shell", 3, none, TOP), "fillet", 2, frontTop), "fillet", 1, backTop);
    expectHalves(await step(takenOff(twice, 1), "fillet", 1, backTop));
  });

  it("paint laid by hand since stays on top once", async () => {
    const stroke = { mode: "circle", size: [40, 20, 20], point: [-10, 10, -10], normal: [0, 0, -1], diameter: 6, color: GREEN } as PaintStroke;
    const rounded = await step(await halves(), "fillet", 2, frontTop);
    const stale = await step({ ...rounded, paint: [...rounded.paint!, stroke] }, "shell", 3, none, TOP);
    const placed = await step(restoreShapeBeforeEdgeTreatment(stale, stale.edgeTreatmentHistory![1]), "shell", 1.5, none, TOP);
    for (const shape of [stale, withPaintSince(stale, placed)]) {
      expect(shape.paint!.filter(({ mode }) => mode === "circle")).toHaveLength(1);
      expect(areaOf(facesOf(shape), GREEN) / (Math.PI * 9)).toBeGreaterThan(0.98);
      expect(areaOf(facesOf(shape), BLUE, ({ middle }) => middle.x < -0.01)).toBeLessThan(0.05);
      expect(areaOf(facesOf(shape), RED, ({ middle }) => middle.x > 0.01)).toBeLessThan(0.05);
    }
  });

  it("where the parts say nothing any more, a new face has the body's own colour: after an offset, a texture, all paint taken off", async () => {
    const rounded = await step(await halves(), "fillet", 2, frontTop);
    const bare = await step({ ...rounded, paint: undefined }, "shell", 3, none, TOP);
    expect(bare.paint).toBeUndefined();
    for (const kind of ["offset", "surfaceTexture"] as const) {
      const after = { ...rounded, edgeTreatmentHistory: [...rounded.edgeTreatmentHistory!, { ...rounded.edgeTreatmentHistory![0], id: kind, feature: { kind, amount: 1, edgeCount: 0 } }] } as WorkplaneShape;
      const hollowed = await step(after, "shell", 3, none, TOP);
      expect(areaOf(facesOf(hollowed), BLUE, ({ middle, normal }) => middle.y < 3.1 && normal.y > 0.99)).toBe(0);
    }
  });

  it.each([["hollowed at once", false], ["filleted first", true]] as const)("a Voronoi wall in a group %s: the cells' own walls have the colours of the parts", async (_name, first) => {
    const outer = first ? await step(await halves(), "fillet", 2, frontTop) : await halves();
    const hollowed = await step(outer, "shell", 2, none, TOP);
    const cut = await openWallPositions(outer, hollowed, { cell: 10, web: 2.5, seed: 1 }, 2, ["top"]);
    if (!("positions" in cut)) throw new Error(JSON.stringify(cut));
    // As withOpenWall in the editor lays it in: the hollow is in the body's history by then.
    const opened = withGroupColorsAsPaint(hollowed, withRebasedPaint(hollowed, splitShapeFromWorldPositions(hollowed, cut.positions, hollowed.id, hollowed.name)!));
    expect(isClosed(opened)).toBe(true);
    const faces = facesOf(opened);
    expect(areaOf(faces, BLUE)).toBeGreaterThan(300);
    expect(areaOf(faces, BLUE, ({ middle }) => middle.x < -0.01)).toBeLessThan(0.05);
    expect(areaOf(faces, RED, ({ middle }) => middle.x > 0.01)).toBeLessThan(0.05);
  });

  it("a part inside another that only a thicker wall lays open shows its colour there, on the second step too", async () => {
    const core = await group([box("blue", BLUE, 0, { width: 10, depth: 10, height: 6, elevation: 3 }), box("red", RED, 0), hole(0, { elevation: 18, height: 10, width: 2, depth: 2, size: 2 })]);
    const floor = ({ normal, middle }: Face) => normal.y > 0.99 && Math.abs(middle.y - 4) < 0.01;
    const thin = await step(core, "shell", 2, none, TOP);
    expect(thin.paint).toBeUndefined();
    const thick = await step(core, "shell", 4, none, TOP);
    const changed = withPaintSince({ ...thin, color: "#ffcc00" }, thick);
    expect(changed.color).toBe("#ffcc00");
    expect(areaOf(facesOf(changed), BLUE, floor)).toBeCloseTo(100, 1);
    expect(areaOf(facesOf(changed), BLUE)).toBeCloseTo(100, 1);
    const rounded = await step(core, "fillet", 1, frontTop);
    expect(rounded.paint).toBeUndefined();
    expect(areaOf(facesOf(await step(rounded, "shell", 4, none, TOP)), BLUE, floor)).toBeCloseTo(100, 1);
    // All paint taken off a body that showed both colours stays off.
    const both = await step(await halves(), "shell", 3, none, TOP);
    expect(withPaintSince({ ...both, paint: undefined }, await step(await halves(), "shell", 4, none, TOP)).paint).toBeUndefined();
  });

  it("a single body with faces painted in a file keeps its colour on a rim grown wider, and on the lid closed again", async () => {
    const mesh = meshForShape(box("lid", RED, 0));
    const single = splitShapeFromWorldPositions(box("lid", RED, 0), mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner])), "lid", "lid")!;
    const up = facesOf(single).flatMap(({ normal }, face) => (normal.y > 0.99 ? [face] : []));
    const painted = { ...single, paint: [{ mode: "faces", color: BLUE, size: [20, 20, 20], faceCount: 12, faces: paintFaceRuns(up) }] } as WorkplaneShape;
    const stale = await step(painted, "shell", 3, none, TOP);
    for (const [from, wall] of [[stale, 4], [await step(painted, "shell", 1, none, TOP), 7]] as const) {
      const wider = withPaintSince(from, await step(painted, "shell", wall, none, TOP));
      expect(areaOf(facesOf(wider), BLUE)).toBeCloseTo(400 - (20 - 2 * wall) ** 2, 1);
      expect(areaOf(facesOf(wider), RED, ({ middle }) => middle.y > 19.99)).toBeCloseTo(0, 2);
      // The inside is no painted face: it has the body's own colour.
      expect(areaOf(facesOf(wider), BLUE, ({ middle }) => middle.y < 19.9)).toBe(0);
    }
    expect(areaOf(facesOf(takenOff(stale, 0)), BLUE)).toBeCloseTo(400, 1);
  });

  /** What the kernel makes of a body's mesh, laid into the body. */
  async function reshaped(shape: WorkplaneShape, work: (solid: InstanceType<Awaited<ReturnType<typeof getManifoldRuntime>>["Manifold"]>) => typeof solid) {
    const runtime = await getManifoldRuntime();
    const { vertices, faces } = meshForShape(shape);
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(vertices.flat()), triVerts: new Uint32Array(faces.flat()) });
    mesh.merge();
    const made = work(new runtime.Manifold(mesh)).getMesh();
    return splitShapeFromWorldPositions(shape, [...made.triVerts].flatMap((corner) => [...made.vertProperties.slice(corner * made.numProp, corner * made.numProp + 3)]), shape.id, shape.name)!;
  }

  it("round 3, 1: a part whose outlines all lie beside a face leaves the others' border in it", async () => {
    const runtime = await getManifoldRuntime();
    const flat = { name: "flat", vertices: [[0, 0, 0], [10, 0, 0], [0, 10, 0]], faces: [[0, 1, 2]] } as unknown as Parameters<typeof cutAlongSolids>[1];
    const square = (x: number, y: number, size: number) => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]].map(([a, b]) => new THREE.Vector3(a, b, 0));
    const cut = cutAlongSolids(runtime, flat, new Map([[0, [{ color: GREEN, loops: [square(50, 50, 4)] }, { color: RED, loops: [square(-5, -5, 20)] }]]]));
    expect(cut !== "tooLong" && cut.whole.get(0)).toBe(RED);
  });

  it("round 3, 1: a ball and a cylinder with a hole, pressed flat, keep their colours", async () => {
    const body = await group([box("red", RED, -6, { kind: "sphere" }), box("blue", BLUE, 6, { kind: "cylinder", width: 16, depth: 16, size: 16 }), hole(6)]);
    for (const height of [18, 16, 13]) {
      const made = withGroupColorsAsPaint(body, await reshaped(body, (solid) => solid.trimByPlane([0, -1, 0], -height)));
      expectSingleBody(made);
      expect(new Set(facesOf(made).map(({ color }) => color))).toEqual(new Set([RED, BLUE]));
    }
  });

  it("round 3, 1: whatever fails while colouring, the step's body stays", async () => {
    const body = await halves();
    const rounded = await step(body, "fillet", 2, frontTop);
    const runtime = await getManifoldRuntime();
    // The kernel gives up on a cut: every face whole, in one of the colours.
    rememberManifoldRuntime({ ...runtime, CrossSection: class { constructor() { throw new Error("no cut"); } } } as unknown as typeof runtime);
    try {
      const uncut = withGroupColorsAsPaint(body, rounded);
      expectSingleBody(uncut);
      expect(new Set(facesOf(uncut).map(({ color }) => color))).toEqual(new Set([RED, BLUE]));
    } finally {
      rememberManifoldRuntime(runtime);
    }
    // The colours cannot be read at all: the body is there, in one colour or with the paint it had.
    const broken = { ...body, groupedShapes: body.groupedShapes!.map((part) => ({ ...part, kind: "mesh" as const, importedMesh: { triangleCount: 1 } as WorkplaneShape["importedMesh"] })) };
    const plain = withGroupColorsAsPaint(broken, { ...rounded, paint: undefined });
    expectSingleBody(plain);
    expect(plain.importedMesh!.triangleCount).toBe(rounded.importedMesh!.triangleCount);
    const hollowed = await step(rounded, "shell", 3, none, TOP);
    const history = rounded.edgeTreatmentHistory!.map((entry) => ({ ...entry, before: broken }));
    expect(withGroupColorsAsPaint({ ...rounded, edgeTreatmentHistory: history }, hollowed)).toBe(hollowed);
  });

  /** The body with each of its colours changed as `to` says, as the colour list does. */
  const recolored = (shape: WorkplaneShape, to: Record<string, string>): WorkplaneShape => ({ ...shape, color: to[shape.color.toLowerCase()] ?? shape.color, paint: shape.paint?.map((stroke) => ({ ...stroke, color: stroke.color && (to[stroke.color.toLowerCase()] ?? stroke.color) })) });
  const YELLOW = "#ffcc00";
  const inLeft = ({ middle }: Face) => middle.x < -10.01, inMiddle = ({ middle }: Face) => Math.abs(middle.x) < 9.99, inRight = ({ middle }: Face) => middle.x > 10.01;
  const three = () => group([box("red", RED, -20), box("green", GREEN, 0), box("blue", BLUE, 20), hole(20)]);
  function expectThirds(shape: WorkplaneShape, [left, middle, right]: string[]) {
    expectSingleBody(shape);
    const faces = facesOf(shape);
    for (const [part, own] of [[inLeft, left], [inMiddle, middle], [inRight, right]] as const) {
      const all = faces.filter(part).reduce((sum, { area }) => sum + area, 0);
      expect(all).toBeGreaterThan(500);
      expect(all - areaOf(faces, own, part)).toBeLessThan(0.05);
    }
  }

  it.each([
    ["red to green and green to yellow", { [RED]: GREEN, [GREEN]: YELLOW }, [GREEN, YELLOW, BLUE]],
    ["red and blue exchanged", { [RED]: BLUE, [BLUE]: RED }, [BLUE, GREEN, RED]],
    ["all three passed on", { [RED]: GREEN, [GREEN]: BLUE, [BLUE]: RED }, [GREEN, BLUE, RED]],
    ["red to a colour another part has", { [RED]: GREEN }, [GREEN, GREEN, BLUE]],
  ] as [string, Record<string, string>, string[]][])("round 3, 2: %s on the body goes on into new faces, another wall and a step taken off", async (_name, to, expected) => {
    const body = await three();
    const rounded = await step(body, "fillet", 2, frontTop);
    expectThirds(await step(recolored(rounded, to), "shell", 2, none, TOP), expected);
    const hollowed = await step(rounded, "shell", 2, none, TOP);
    // Built again from the state before, as rehollowedShape has it: with the group first, and with the fillet between.
    for (const stale of [recolored(hollowed, to), recolored(await step(body, "shell", 2, none, TOP), to)]) {
      const { before } = stale.edgeTreatmentHistory!.at(-1)!;
      const again = withPaintedColorBack(withGroupColorBack(restoreShapeBeforeEdgeTreatment(stale, stale.edgeTreatmentHistory!.at(-1)!), before), before);
      expectThirds(withPaintSince(stale, await step(again, "shell", 3, none, TOP)), expected);
    }
    expectThirds(takenOff(recolored(hollowed, to), 1), expected);
  });

  it("round 3, 2: a small part's new colour is found among many faces, a part's own paint does not pass for its colour", async () => {
    const ball = await group([box("red", RED, -25, { kind: "sphere", width: 40, depth: 40, height: 40, size: 40 }), box("blue", BLUE, 0), hole(4)]);
    const rounded = await step(ball, "fillet", 1, edgeWhere((x, y, z) => x > 9.9 && z > 9.9));
    const made = await step(recolored(rounded, { [BLUE]: YELLOW }), "fillet", 1, edgeWhere((x, y, z) => x > 9.9 && z < -9.9));
    expect(areaOf(facesOf(made), BLUE)).toBe(0);
    const stroke = { mode: "fill", size: [20, 20, 20], point: [0, 10, -10], normal: [0, 0, -1], angle: 170, color: YELLOW } as PaintStroke;
    const mesh = meshForShape(box("red", RED, -10));
    const part = { ...splitShapeFromWorldPositions(box("red", RED, -10), mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner])), "red", "red")!, paint: [stroke] };
    const painted = await group([part, box("blue", BLUE, 10), hole(10)]);
    const second = await step(await step(painted, "fillet", 2, edgeWhere((x, y, z) => x > 19.9 && y > 19.9)), "shell", 2, none, TOP);
    const floor = ({ normal, middle }: Face) => normal.y > 0.99 && Math.abs(middle.y - 2) < 0.01;
    expect(areaOf(facesOf(second), YELLOW, floor)).toBe(0);
    expect(areaOf(facesOf(second), BLUE, floor)).toBeGreaterThan(150);
  });

  it("round 3, 3: paint taken off by hand stays off with another wall and on new faces, on a group with a part inside another too", async () => {
    const core = await group([box("blue", BLUE, 0, { width: 10, depth: 10, height: 6, elevation: 3 }), box("red", RED, 0), hole(0, { elevation: 18, height: 10, width: 2, depth: 2, size: 2 })]);
    const shown = await step(core, "shell", 4, none, TOP);
    expect(areaOf(facesOf(shown), BLUE)).toBeCloseTo(100, 1);
    const cleared = { ...shown, paint: undefined };
    expect(withPaintSince(cleared, await step(core, "shell", 5, none, TOP)).paint).toBeUndefined();
    // A corner filled up over the floor, where the blue part shows.
    const corner = edgeWhere((x, y, z) => Math.abs(y - 4) < 0.01 && Math.abs(z - 6) < 0.01 && Math.abs(x) < 6.01);
    expect(areaOf(facesOf(await step(shown, "fillet", 2, corner)), BLUE, ({ normal }) => normal.y > 0.1 && normal.y < 0.95)).toBeGreaterThan(1);
    expect((await step(cleared, "fillet", 2, corner)).paint).toBeUndefined();
  });

  it("round 3, 4: hollowed outward every face is new: the body's own colour, the same on each run, and the colours are back with the step taken off or a wall inward", async () => {
    const OUT = { shellOpenings: "top", shellOutward: true };
    const body = await halves();
    const rounded = await step(body, "fillet", 2, frontTop);
    for (const source of [body, rounded]) for (const _run of [1, 2, 3]) {
      const outward = await step(source, "shell", 2, none, OUT);
      expectSingleBody(outward);
      expect(new Set(facesOf(outward).map(({ color }) => color))).toEqual(new Set([RED]));
      expect(facesOf(await step(outward, "fillet", 0.5, edgeWhere((x, y) => x > 21.9 && y > 19.9))).some(({ color }) => color !== RED)).toBe(false);
    }
    const outward = await step(rounded, "shell", 2, none, OUT);
    expectHalves(takenOff(outward, 1));
    expectHalves(withPaintSince(outward, await step(rounded, "shell", 2, none, TOP)));
  });

  it("round 4, 1: paint taken off by hand stays off when a step is taken off that is under or is an offset or an outward hollow", async () => {
    const OUT = { shellOpenings: "top", shellOutward: true };
    const clear = (shape: WorkplaneShape) => ({ ...shape, paint: undefined });
    const rounded = await step(await halves(), "fillet", 2, frontTop);
    const twice = await step(rounded, "fillet", 1, backTop);
    // Cleared before the step that moves every face, then that step or the one under it taken off.
    for (const [kind, amount, over] of [["offset", 0.5, { shellEdges: "sharp" }], ["shell", 2, OUT]] as const) {
      const last = await step(clear(twice), kind, amount, none, over);
      expect(takenOff(last, 1).paint).toBeUndefined();
      expect(takenOff(last, 2).paint).toBeUndefined();
    }
    // Cleared after an offset that left the top its colour, and after an outward hollow of a body painted in a file.
    const mesh = meshForShape(box("lid", RED, 0));
    const single = splitShapeFromWorldPositions(box("lid", RED, 0), mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner])), "lid", "lid")!;
    const up = facesOf(single).flatMap(({ normal }, face) => (normal.y > 0.99 ? [face] : []));
    const painted = { ...single, paint: [{ mode: "faces", color: BLUE, size: [20, 20, 20], faceCount: 12, faces: paintFaceRuns(up) }] } as WorkplaneShape;
    const sideways = await step(painted, "offset", 0.5, none, { shellEdges: "sharp", offsetSideways: true });
    expect(areaOf(facesOf(sideways), BLUE)).toBeCloseTo(400, 0);
    for (const last of [sideways, await step(painted, "shell", 2, none, OUT)]) expect(takenOff(clear(last), 0).paint).toBeUndefined();
    // Not cleared, the outward hollow alone took the colours: they are back, taken off by itself or with the step under it.
    const outward = await step(twice, "shell", 2, none, OUT);
    expectHalves(takenOff(outward, 2));
    expectHalves(takenOff(outward, 1));
    expectHalves(withPaintSince(outward, await step(twice, "shell", 1.5, none, TOP)));
  });

  it("round 4, 2: colours passed on hold when a step is taken off that had laid open a hidden part", async () => {
    const PURPLE = "#7c3aed";
    const body = await group([box("red", RED, -20), box("green", GREEN, 0), box("purple", PURPLE, 20, { width: 10, depth: 10, height: 6, elevation: 1.5 }), box("blue", BLUE, 20), hole(-20)]);
    const rounded = await step(body, "fillet", 2, frontTop);
    const hollowed = await step(rounded, "shell", 2, none, TOP);
    expect(areaOf(facesOf(hollowed), PURPLE)).toBeGreaterThan(50);
    expect(rounded.color.toLowerCase()).toBe(RED);
    for (const [to, expected] of [[{ [RED]: GREEN, [GREEN]: YELLOW }, [GREEN, YELLOW, BLUE]], [{ [RED]: BLUE, [BLUE]: RED }, [BLUE, GREEN, RED]]] as [Record<string, string>, string[]][]) {
      expectThirds(takenOff(recolored(hollowed, to), 1), expected);
    }
    // Black, the first colour a label for the bare ground could be, and a thinner wall, on which the hidden part is hidden again.
    expectThirds(withPaintSince(recolored(hollowed, { [RED]: "#000000" }), await step(rounded, "shell", 1, none, TOP)), ["#000000", GREEN, BLUE]);
  });
});
