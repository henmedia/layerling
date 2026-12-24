import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import { JSDOM } from "jsdom";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withColorsBuiltAgain, withGroupColorBack, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import type { CadModifierEdge, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { restoreShapeBeforeEdgeTreatment, edgeTreatmentAppliedFrame } from "@/lib/edgeTreatmentHistory";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { shapeFromCadMesh } from "@/lib/editorSketchCad";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { closeSeams } from "@/lib/meshSeams";
import type { PaintStroke } from "@/lib/paint";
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
    // Colours changed on the hollowed body stay changed: then its own paint goes over instead.
    expect(withColorsBuiltAgain({ ...stale, paint: stale.paint.map((entry) => ({ ...entry, color: GREEN })) }, placed)).toBeNull();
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
