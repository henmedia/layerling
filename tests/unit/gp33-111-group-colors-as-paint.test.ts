import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { coloredGroupAsPaintedBody, isColoredCutGroup, largeFaceColors, lostItsColors, partsByMatrix, withGroupColorsAsPaint } from "@/components/workplane/groupColorsAsPaint";
import { buildPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { colorSplitSource, splitShapesByColors } from "@/lib/colorSplitShapes";
import { buildGroupedShapeFromSelection, exportColorOrder, exportFaceColors, groupedShape, multicolorExportSolids, splitShapeIfCrossed, splitShapesByPlane } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { simplifyTrianglePositions } from "@/lib/meshSimplify";
import type { PaintStroke } from "@/lib/paint";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { meshIsClosed } from "@/lib/punchTool";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { SHAPE_FINISHES } from "@/lib/shapeFinish";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const RED = "#D41721", BLUE = "#2563EB", GREEN = "#16A34A";
const box = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}) => ({ id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over }) as unknown as WorkplaneShape;
const hole = (x: number, over: Partial<WorkplaneShape> = {}) => box(`hole${x}`, "#888888", x, { hole: true, width: 6, depth: 6, size: 6, height: 30, elevation: -5, ...over });
const group = async (parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) => ({ ...(await buildGroupedShapeFromSelection(parts, 250_000)).group!, multicolor: true, ...over }) as WorkplaneShape;
const halves = (over: Partial<WorkplaneShape> = {}) => group([box("red", RED, -10), box("blue", BLUE, 10), hole(10)], over);

const add = (out: Record<string, number>, color: string, area: number) => { out[color.toUpperCase()] = (out[color.toUpperCase()] ?? 0) + area; };
/** The area of each colour as a painted body is drawn and written. */
function painted(shape: WorkplaneShape) {
  const world = paintedWorldMesh(shape);
  const mesh = world?.mesh ?? meshForShape(shape);
  const out: Record<string, number> = {};
  mesh.faces.forEach((face, index) => add(out, world?.faceColors[index] ?? shape.color, new THREE.Triangle(...face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]).getArea()));
  return out;
}
/** The area of each colour as the view draws a group. */
function shown(shape: WorkplaneShape) {
  const geometry = buildPartColoredMeshGeometry(shape.importedMesh!, shape.groupedShapes!)!;
  const [position, color] = [geometry.getAttribute("position"), geometry.getAttribute("color")];
  const triangle = new THREE.Triangle();
  const out: Record<string, number> = {};
  for (let at = 0; at < position.count; at += 3) {
    triangle.setFromAttributeAndIndices(position, at, at + 1, at + 2);
    add(out, `#${new THREE.Color(color.getX(at), color.getY(at), color.getZ(at)).getHexString()}`, triangle.getArea());
  }
  return out;
}
function expectSameAreas(one: Record<string, number>, other: Record<string, number>) {
  expect(Object.keys(one).sort()).toEqual(Object.keys(other).sort());
  for (const color of Object.keys(one)) expect(one[color], color).toBeCloseTo(other[color], 1);
}
const closed = (shape: WorkplaneShape) => meshIsClosed(meshForShape(shape));

describe("a Multicolor cut group as one painted body (gp33-111)", () => {
  it("shows the same areas in the same colours and is closed, also where two parts share a face", async () => {
    const patch = { mode: "circle", size: [20, 20, 20], point: [-5, 20, 0], normal: [0, 1, 0], diameter: 6, color: RED } as PaintStroke;
    const bodies = {
      halves: await halves(),
      raised: await halves({ elevation: 7, x: 30, rotation: 40 }),
      painted: await group([box("part", GREEN, 0, { paint: [patch] }), hole(5)]),
      apart: await group([box("red", RED, -30), box("blue", BLUE, 30), hole(30)]),
    };
    for (const [name, body] of Object.entries(bodies)) {
      const made = coloredGroupAsPaintedBody(body);
      expect(made.groupedShapes, name).toBeUndefined();
      expect(made.multicolor, name).toBeUndefined();
      expect(made.groupOperation, name).toBeUndefined();
      expect(closed(made), name).toBe(true);
      expectSameAreas(painted(made), shown(body));
      const [before, after] = [body, made].map((shape) => new THREE.Box3().setFromPoints(meshForShape(shape).vertices.map((at) => new THREE.Vector3(...at))));
      expect(before.min.distanceTo(after.min) + before.max.distanceTo(after.max), name).toBeLessThan(0.001);
    }
  });

  it("leaves every other shape as it is: a bundle, a hole, Multicolor off, a group without a mesh, a single body", async () => {
    const plain = groupedShape([box("red", RED, -10), box("blue", BLUE, 10)])!;
    for (const shape of [plain, { ...plain, groupOperation: "bundle" } as WorkplaneShape, await halves({ multicolor: false }), await halves({ hole: true }), box("one", RED, 0)]) {
      expect(isColoredCutGroup(shape)).toBe(false);
      expect(coloredGroupAsPaintedBody(shape)).toBe(shape);
    }
  });

  it("a paint the group carries unseen does not come to light", async () => {
    const body = await halves({ paint: [{ mode: "fill", size: [40, 20, 20], point: [-10, 20, 0], normal: [0, 1, 0], angle: 30, color: GREEN } as PaintStroke] });
    expect(Object.keys(painted(coloredGroupAsPaintedBody(body)))).not.toContain(GREEN);
    expect(Object.keys(painted(withGroupColorsAsPaint(body, { ...body })))).not.toContain(GREEN);
  });

  it("places the parts by a matrix where the file writer places them", async () => {
    const mesh = async (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}) => ({ ...(await group([box(`${id}a`, color, x), hole(x)])), id, color, groupedShapes: undefined, groupOperation: undefined, multicolor: undefined, ...over }) as WorkplaneShape;
    const inner = { ...(await group([await mesh("in", BLUE, 12), box("by", GREEN, 30), hole(30)])), id: "inner" } as WorkplaneShape;
    // The hole takes the foot off the group, so that its mesh does not stand on its parts' lowest point.
    const foot = hole(5, { width: 200, depth: 200, size: 200, height: 9, elevation: -5 });
    const parts = [await mesh("m", RED, -10, { rotation: 20, mirrorX: true, width: 26 }), inner, box("ghost", GREEN, 0, { hidden: true }), foot];
    for (const over of [{}, { rotation: 35, rotationX: 15, elevation: 6, x: -9, mirrorZ: true }]) {
      const plain = await group(parts, over);
      const body = { ...plain, width: plain.width! * 1.4, height: plain.height * 0.8 };
      const [quick, writer] = [partsByMatrix(body)!, multicolorExportSolids(body, false)!];
      expect(quick.map(({ color }) => color)).toEqual(writer.map(({ color }) => color));
      expect(quick).toHaveLength(3);
      quick.forEach(({ probe, box: around }, index) => {
        const [one, other] = [probe, writer[index].probe].map((entry) => entry.geometry.getAttribute("position").array);
        expect(one.length).toBe(other.length);
        expect(around.min.distanceTo(writer[index].box.min) + around.max.distanceTo(writer[index].box.max)).toBeLessThan(0.001);
      });
    }
    expect(partsByMatrix(await group([box("red", RED, -10), box("blue", BLUE, 10), hole(10)], { extrudeTwist: 40 }))).toBeNull();
  });

  it("a large group's faces have the colours the file writer gives them", async () => {
    for (const body of [await halves({ rotation: 25, x: 4 }), await group([box("red", RED, -6), box("blue", BLUE, 8, { height: 14 }), hole(8)]), await group([box("red", RED, -30, { kind: "sphere" }), box("blue", BLUE, 30), hole(30)])]) {
      const solids = multicolorExportSolids(body)!;
      expect(largeFaceColors(body)).toEqual(exportFaceColors(meshForShape(body), solids, body.color));
    }
    const patch = { mode: "circle", size: [20, 20, 20], point: [-5, 20, 0], normal: [0, 1, 0], diameter: 6, color: RED } as PaintStroke;
    expect(largeFaceColors(await group([box("part", GREEN, 0, { paint: [patch] }), hole(5)]))).toBeNull();
  });

  it("a material look and a see-through part do not change a colour", async () => {
    for (const finish of SHAPE_FINISHES) {
      const body = await group([box("red", RED, -10, { finish }), box("blue", BLUE, 10, { finish: "matte", transparent: true }), hole(10)]);
      expect(Object.keys(painted(coloredGroupAsPaintedBody(body))).sort(), finish).toEqual(exportColorOrder([body]).sort());
    }
  });

  it("where two parts of an uncut group share ground, the one higher in the list wins, as in the file", async () => {
    for (const [first, second] of [[RED, BLUE], [BLUE, RED]]) {
      const parts = [box("one", first, first === RED ? -8 : 8), box("two", second, second === RED ? -8 : 8)];
      const plain = { ...groupedShape(parts)!, multicolor: true } as WorkplaneShape;
      const fused = { ...(await group([...parts, hole(8)])), groupedShapes: undefined, multicolor: undefined } as WorkplaneShape;
      const made = withGroupColorsAsPaint(plain, fused);
      expect(closed(made)).toBe(true);
      // The front, 36 mm wide: 4 mm of it are both parts'.
      const world = paintedWorldMesh(made)!;
      const front: Record<string, number> = {};
      world.mesh.faces.forEach((face, index) => {
        const triangle = new THREE.Triangle(...face.map((corner) => new THREE.Vector3(...world.mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]);
        if (triangle.getNormal(new THREE.Vector3()).z > 0.99 && triangle.a.z > 9.99) add(front, world.faceColors[index] ?? made.color, triangle.getArea());
      });
      expect(front[first]).toBeCloseTo(400, 1);
      expect(front[second]).toBeCloseTo(320, 1);
    }
  });

  it("a group left in one colour keeps the paint the step laid, and no Multicolor flag without parts", async () => {
    const body = await halves({ multicolor: false });
    const paint = [{ mode: "fill", size: [40, 20, 20], point: [-10, 20, 0], normal: [0, 1, 0], angle: 30, color: GREEN } as PaintStroke];
    const made = withGroupColorsAsPaint(body, { ...body, paint });
    expect(made.paint).toHaveLength(1);
    expect(made.multicolor).toBeUndefined();
    expect(made.groupedShapes).toBeUndefined();
  });

  it("simplified, it keeps its colours", async () => {
    const body = await group([box("red", RED, -10, { kind: "sphere", width: 40, depth: 40, height: 40 }), box("blue", BLUE, 25), hole(25)]);
    expect(body.importedMesh!.triangleCount).toBeGreaterThan(500);
    // From the group's own triangles, as the editor asks.
    const fewer = await simplifyTrianglePositions(body.importedMesh!.positions, body.importedMesh!.triangleCount * 0.5, { keepEdges: false });
    const simplified = simplifiedMeshShape(coloredGroupAsPaintedBody(body), fewer.positions)!;
    expect(simplified.importedMesh!.triangleCount).toBeLessThan(body.importedMesh!.triangleCount);
    const [before, after] = [shown(body), painted(simplified)];
    for (const color of [RED, BLUE]) expect(after[color] / before[color], color).toBeGreaterThan(0.9);
    expect(closed(simplified)).toBe(true);
  });

  it("split as one body, both pieces keep their colours", async () => {
    const body = await halves();
    const outcome = await splitShapesByPlane([body], { axis: "y", normal: [0, 1, 0], position: 8 }, () => true, (shape, plane) => splitShapeIfCrossed(coloredGroupAsPaintedBody(shape), plane));
    if (outcome.status !== "done") throw new Error(outcome.status);
    const pieces = outcome.replacements.get(body.id)!;
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) {
      expect(closed(piece)).toBe(true);
      expect(piece.multicolor).toBeUndefined();
      expect(painted(piece)[RED]).toBeGreaterThan(400);
      expect(painted(piece)[BLUE]).toBeGreaterThan(400);
    }
  });

  it("split by colours cuts the group as shown into a closed body per colour, the hole still in it", async () => {
    const body = await halves();
    expect(colorSplitSource([body])).toEqual({ refusal: "groupParts" });
    const source = colorSplitSource([coloredGroupAsPaintedBody(body)]);
    if ("refusal" in source) throw new Error(source.refusal);
    expect(source.colors.map(({ color }) => color.toUpperCase()).sort()).toEqual([BLUE, RED].sort());
    const result = await splitShapesByColors([coloredGroupAsPaintedBody(body)]);
    if (!result.parts) throw new Error(result.error);
    expect(result.parts.map((part) => part.color.toUpperCase()).sort()).toEqual([BLUE, RED].sort());
    const volume = (shape: WorkplaneShape) => {
      const mesh = meshForShape(shape);
      return mesh.faces.reduce((sum, face) => {
        const [a, b, c] = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner]));
        return sum + a.dot(b.cross(c)) / 6;
      }, 0);
    };
    result.parts.forEach((part) => expect(closed(part)).toBe(true));
    expect(Math.abs(result.parts.reduce((sum, part) => sum + volume(part), 0)) / Math.abs(volume(body))).toBeCloseTo(1, 2);
  });

  it("says when a step took the colours off", async () => {
    const body = await halves();
    const bare = canonicalizeShape({ ...withGroupColorsAsPaint(body, { ...body }), paint: undefined });
    expect(lostItsColors(body, bare)).toBe(true);
    expect(lostItsColors(body, withGroupColorsAsPaint(body, { ...body }))).toBe(false);
    expect(lostItsColors(await halves({ multicolor: false }), bare)).toBe(false);
    expect(lostItsColors(box("one", RED, 0), box("one", RED, 0))).toBe(false);
  });
});

// What the editor does with them: read from its source, as the steps themselves need the running page.
describe("the editor's steps on a Multicolor cut group (gp33-111)", () => {
  const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replaceAll("\r\n", "\n");
  const times = (text: string) => editor.split(text).length - 1;

  it("fillet, chamfer, hollow, offset and deleted faces lay the colours on as paint", () => {
    expect(editor).toContain("return withGroupColorsAsPaint(base, shape, { newSurface: !offset });");
    expect(times("bakedEdgeTreatmentPreview(")).toBe(6);
    expect(editor).toContain("bakedEdgeTreatmentPreview(preview, shape, Boolean(offset))");
    expect(editor).toContain("return withGroupColorsAsPaint(source, offset, { newSurface: false });");
  });

  it("Simplify, the split as one body and Split by colours take the group as a painted body", () => {
    expect(times("coloredGroupAsPaintedBody(target)")).toBe(2);
    expect(times(".map(coloredGroupAsPaintedBody)")).toBe(3);
    expect(times("splitShapesByColorsOffThread(")).toBe(2);
    expect(editor).toContain("splitShapesByPlaneInColors as splitShapesByPlaneOffThread");
  });

  it("offset and surface texture say when they took the colours off", () => {
    expect(times("lostItsColors(")).toBe(4);
  });

  it("a Voronoi wall keeps the paint, a hollow built again its fresh colours, a group brought back its own colour", () => {
    expect(editor).toContain("return hollowed.paint?.length && canPaintShape(opened) ? withRebasedPaint(hollowed, opened) : opened;");
    expect(editor).toContain("groupShowsPartColors(entry.before) ? withColorsBuiltAgain(stale, placed) : null;\n    if (fresh) return fresh;");
    expect(times("withGroupColorBack(")).toBe(3);
  });

  it("waits for the kernel that divides shared faces before it asks for the colours", () => {
    expect(times("await readyForGroupColors(")).toBe(3);
  });
});
