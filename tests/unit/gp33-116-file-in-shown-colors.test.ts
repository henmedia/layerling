import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { strFromU8, unzipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { meshExportFileInColors } from "@/components/workplane/groupColorsAsPaint";
import { getPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, exportColorOrder, groupedShape } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { paintedExportFaceColors } from "@/lib/paintMesh";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const RED = "#d41721";
const BLUE = "#2563eb";

const body = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over,
});
const hole = (x: number) => body("hole", "#888888", x, { kind: "cylinder", hole: true, size: 6, width: 6, depth: 6, height: 40, elevation: -5 });

/** The parts cut into one body showing their own colours. */
async function cutGroup(parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) {
  const { group } = await buildGroupedShapeFromSelection(parts, 250_000);
  expect(group?.importedMesh).toBeTruthy();
  return canonicalizeShape({ ...group!, multicolor: true, ...over });
}

function shownAreas(group: WorkplaneShape) {
  const geometry = getPartColoredMeshGeometry(group)!;
  const [position, color] = [geometry.getAttribute("position"), geometry.getAttribute("color")];
  const areas: Record<string, number> = {};
  const triangle = new THREE.Triangle();
  for (let corner = 0; corner < position.count; corner += 3) {
    triangle.setFromAttributeAndIndices(position, corner, corner + 1, corner + 2);
    const key = `#${new THREE.Color(color.getX(corner), color.getY(corner), color.getZ(corner)).getHexString()}`;
    areas[key] = (areas[key] ?? 0) + triangle.getArea();
  }
  return areas;
}

function fileAreas(bytes: Uint8Array) {
  const areas: Record<string, number> = {};
  const { shapes } = importedShapesFrom3mf("t.3mf", bytes.slice().buffer as ArrayBuffer);
  for (const shape of shapes) {
    const mesh = meshForShape(shape);
    const colors = paintedExportFaceColors(mesh, shape);
    mesh.faces.forEach((face, index) => {
      const key = (colors?.[index] ?? shape.color).toLowerCase();
      const corners = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      areas[key] = (areas[key] ?? 0) + new THREE.Triangle(...corners).getArea();
    });
  }
  return { areas, bodies: shapes.length };
}

const listedColors = (bytes: Uint8Array) => [...strFromU8(unzipSync(bytes)["3D/3dmodel.model"]).matchAll(/displaycolor="(#\w+)"/g)].map((match) => match[1]);

describe("a cut Multicolor group in a file has the colours the view shows (gp33-116)", () => {
  beforeAll(async () => {
    globalThis.DOMParser ??= new JSDOM("").window.DOMParser;
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const inlay = () => [
    body("label", BLUE, 0, { kind: "cylinder", size: 10, width: 10, depth: 10, height: 4, elevation: 16 }),
    body("plate", RED, 0, { size: 40, width: 40 }),
    hole(14),
  ];
  const side = () => [body("red", RED, -10), body("blue", BLUE, 10), hole(10)];

  it.each([
    ["a label let in flush with the top", inlay, {}],
    ["two boxes side by side", side, {}],
    ["two boxes, turned and mirrored", side, { rotation: 33, rotationX: 40, mirrorX: true }],
  ] as const)("%s", async (_, parts, over) => {
    const group = await cutGroup(parts(), over);
    const shown = shownAreas(group);
    const { bytes, bodies } = await meshExportFileInColors([group], "3mf", "t");
    const file = fileAreas(bytes);
    expect(bodies).toBe(1);
    expect(file.bodies).toBe(1);
    expect(shown[BLUE]).toBeGreaterThan(70);
    // A round border may take a rim triangle of the hole either way: a square millimetre.
    expect(Math.abs(file.areas[BLUE] - shown[BLUE])).toBeLessThan(1);
    expect(Math.abs(file.areas[RED] - shown[RED])).toBeLessThan(1);
    // The filaments keep the numbers the export window lists.
    expect(listedColors(bytes)).toEqual(exportColorOrder([group]));
  });

  it("paint from a file that ends within a face", async () => {
    // Red all over, a blue square of 4 mm in the middle of the top as its own triangles.
    const grid = [-10, -2, 2, 10];
    const positions: number[] = [];
    const quad = (...corners: [number, number, number][]) => [0, 1, 2, 0, 2, 3].forEach((at) => positions.push(...corners[at]));
    const strips = grid.slice(1).map((to, at) => [grid[at], to] as const);
    for (const [x0, x1] of strips) for (const [z0, z1] of strips) {
      quad([x0, 20, z0], [x0, 20, z1], [x1, 20, z1], [x1, 20, z0]);
      quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
    }
    for (const [from, to] of strips) {
      quad([from, 0, 10], [to, 0, 10], [to, 20, 10], [from, 20, 10]);
      quad([to, 0, -10], [from, 0, -10], [from, 20, -10], [to, 20, -10]);
      quad([10, 0, to], [10, 0, from], [10, 20, from], [10, 20, to]);
      quad([-10, 0, from], [-10, 0, to], [-10, 20, to], [-10, 20, from]);
    }
    const middle = 4 * 4; // the fifth pair of quads, two triangles each: its top comes first
    const painted = body("painted", RED, 0, {
      kind: "mesh",
      importedMesh: { format: "3mf", positions, triangleCount: positions.length / 9, baseWidth: 20, baseHeight: 20, baseDepth: 20 },
      paint: [{ mode: "faces", color: BLUE, size: [20, 20, 20], faces: [middle, 2], faceCount: positions.length / 9 }],
    } as Partial<WorkplaneShape>);
    const group = await cutGroup([painted, hole(6)]);
    expect(shownAreas(group)[BLUE]).toBeCloseTo(16, 1);
    expect(fileAreas((await meshExportFileInColors([group], "3mf", "t")).bytes).areas[BLUE]).toBeCloseTo(16, 1);
  });

  it("in a bundle as well, and an OBJ", async () => {
    const group = await cutGroup(inlay());
    const bundle = canonicalizeShape({ ...body("bundle", RED, 0, { size: 40, width: 40 }), kind: "mesh", groupOperation: "bundle", groupedBaseWidth: 40, groupedBaseDepth: 20, groupedBaseHeight: 20, groupedShapes: [group] } as WorkplaneShape);
    expect(Math.abs(fileAreas((await meshExportFileInColors([bundle], "3mf", "t")).bytes).areas[BLUE] - shownAreas(group)[BLUE])).toBeLessThan(1);
    // An OBJ carries the colours at its corners.
    const obj = strFromU8((await meshExportFileInColors([group], "obj", "t")).bytes);
    expect(new Set([...obj.matchAll(/^v \S+ \S+ \S+ (.+)$/gm)].map((match) => match[1])).size).toBe(2);
  });

  it("in a group that is not cut itself, and in a group in that one", async () => {
    const label = await cutGroup(inlay());
    const shown = shownAreas(label);
    const other = body("other", BLUE, 60);
    const outer = groupedShape([label, other])!;
    for (const shape of [outer, { ...outer, multicolor: true }, groupedShape([outer, body("third", RED, 120)])!]) {
      expect(shape.importedMesh).toBeUndefined();
      const { bytes } = await meshExportFileInColors([shape], "3mf", "t");
      // The other body is a cube of 20 mm in the label's colour.
      expect(Math.abs(fileAreas(bytes).areas[BLUE] - shown[BLUE] - 2400)).toBeLessThan(1);
      expect(listedColors(bytes)).toEqual(exportColorOrder([shape]));
    }
    // Set to one colour, the outer group goes in that one.
    const single = await meshExportFileInColors([{ ...outer, multicolor: false }], "3mf", "t");
    expect(Object.keys(fileAreas(single.bytes).areas)).toHaveLength(1);
  });

  it("a loose hole and a body of another colour cut into it show the part they run through", async () => {
    const GREEN = "#16a34a";
    // The label comes first, so the group itself is blue; hole and peg meet the red plate alone.
    const group = await cutGroup(inlay());
    const shown = shownAreas(group);
    const loose = { ...hole(-14), id: "loose" };
    const peg = body("peg", GREEN, -14, { size: 6, width: 6, depth: 6, height: 30, elevation: 10 });
    for (const [other, rim] of [[loose, Math.PI * 6 * 20 - 2 * Math.PI * 9], [peg, 4 * 6 * 10]] as const) {
      for (const [target, more] of [[group, 0], [groupedShape([group, body("other", BLUE, 60)])!, 2400]] as const) {
        const { areas } = fileAreas((await meshExportFileInColors([target, other], "3mf", "t")).bytes);
        expect(Math.abs(areas[BLUE] - shown[BLUE] - more)).toBeLessThan(1);
        // The hole's circle is a polygon.
        expect(Math.abs(areas[RED] - shown[RED] - rim)).toBeLessThan(4);
      }
    }
  });

  it("an STL and bodies in one colour are written as before", async () => {
    const group = await cutGroup(side());
    for (const [shapes, format] of [[[group], "stl"], [[{ ...group, multicolor: undefined }, body("other", BLUE, 60)], "3mf"]] as const) {
      const [now, before] = [await meshExportFileInColors(shapes, format, "t"), await meshExportFile(shapes, format, "t")];
      expect(now.triangles).toBe(before.triangles);
      expect(now.bytes.length).toBe(before.bytes.length);
    }
  });

  it("the export window and the AI bridge write their files this way", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("meshExportFileInColors as meshExportFileOffThread");
    expect(editor.match(/await meshExportFileOffThread\(/g)).toHaveLength(2);
  });
});
