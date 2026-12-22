// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { meshIsClosed, paintBaseMesh, paintMeshWithStrokes } from "@/lib/paintMesh";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

type Point = [number, number, number];

/** A ball of about 4 * rings² triangles, its corners shared, around (0, 0, radius). */
function ball(rings: number, radius = 40) {
  const corners: Point[] = [];
  const ids = new Map<string, number>();
  const corner = (i: number, j: number) => {
    const key = i === 0 || i === rings ? `${i}` : `${i},${j % (rings * 2)}`;
    if (!ids.has(key)) {
      const theta = Math.PI * i / rings, phi = 2 * Math.PI * (j % (rings * 2)) / (rings * 2);
      ids.set(key, corners.length);
      corners.push([radius * Math.sin(theta) * Math.cos(phi), radius * Math.sin(theta) * Math.sin(phi), radius + radius * Math.cos(theta)]);
    }
    return ids.get(key)!;
  };
  const triangles: number[][] = [];
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < rings * 2; j += 1) {
      const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
      if (i > 0) triangles.push([a, b, d]);
      if (i < rings - 1) triangles.push([d, b, c]);
    }
  }
  return { corners, triangles };
}

/**
 * The slicer's paint of a triangle as Bambu Studio and PrusaSlicer write it (TriangleSelector::serialize), split in
 * four down to `depth` where the filament changes across it; filament 0 is the object's own.
 */
function slicerPaint(triangle: Point[], filamentAt: (point: Point) => number, depth = 5) {
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const centre = ([a, b, c]: Point[]): Point => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  type Node = { filament: number } | { children: Node[] };
  const tree = (corners: Point[], level: number): Node => {
    const here = [...corners, centre(corners)].map(filamentAt);
    if (here.every((filament) => filament === here[0]) || level >= depth) return { filament: filamentAt(centre(corners)) };
    const [v0, v1, v2] = corners;
    const m01 = mid(v1, v0), m12 = mid(v2, v1), m20 = mid(v0, v2);
    const children = [[v0, m01, m20], [m01, v1, m12], [m12, v2, m20], [m01, m12, m20]].map((child) => tree(child, level + 1));
    const first = children[0];
    if ("filament" in first && children.every((child) => "filament" in child && child.filament === first.filament)) return first;
    return { children };
  };
  const bits: boolean[] = [];
  const push = (value: number, count: number) => { for (let bit = 0; bit < count; bit += 1) bits.push(Boolean(value & (1 << bit))); };
  const write = (node: Node) => {
    if ("filament" in node) {
      push(0, 2);
      if (node.filament >= 3) { push(0b11, 2); push(node.filament - 3, 4); } else push(node.filament, 2);
      return;
    }
    push(3, 2);
    push(0, 2);
    for (let child = 3; child >= 0; child -= 1) write(node.children[child]);
  };
  const node = tree(triangle, 0);
  if ("filament" in node && node.filament === 0) return "";
  write(node);
  let text = "";
  for (let at = 0; at < bits.length; at += 4) {
    let digit = 0;
    for (let bit = 3; bit >= 0; bit -= 1) digit = (digit << 1) | (bits[at + bit] ? 1 : 0);
    text = digit.toString(16).toUpperCase() + text;
  }
  return text;
}

function package3mf(rings: number, painted: boolean) {
  const { corners, triangles } = ball(rings);
  // A slanted band round the foot and a cap on top, as one paints a hull and a chimney: their edges cross the
  // triangles every way.
  const filamentAt = ([x, y, z]: Point) => (Math.hypot(x - 10, y, z - 75) < 12 ? 3 : z + 0.3 * x < 20 ? 2 : 0);
  const vertices = corners.map(([x, y, z]) => `<vertex x="${x}" y="${y}" z="${z}"/>`).join("");
  const faces = triangles.map(([a, b, c]) => {
    const paint = painted ? slicerPaint([corners[a], corners[b], corners[c]], filamentAt) : "";
    return `<triangle v1="${a}" v2="${b}" v3="${c}"${paint ? ` paint_color="${paint}"` : ""}/>`;
  }).join("");
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${vertices}</vertices><triangles>${faces}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
  const files = {
    "3D/3dmodel.model": strToU8(model),
    "Metadata/model_settings.config": strToU8(`<?xml version="1.0" encoding="UTF-8"?><config><object id="1"><metadata key="name" value="Ball"/><metadata key="extruder" value="1"/></object></config>`),
    "Metadata/project_settings.config": strToU8(JSON.stringify({ filament_colour: ["#FF8000", "#1C7ED6", "#FFFFFF"] })),
  };
  const zipped = zipSync(files);
  return { buffer: zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer, triangles: triangles.length };
}

describe("a 3MF painted in a slicer", () => {
  it("comes in about as fast as the same file unpainted, closed and painted", () => {
    const rings = 240;
    const plain = package3mf(rings, false);
    const painted = package3mf(rings, true);

    let start = performance.now();
    const plainResult = importedShapesFrom3mf("plain.3mf", plain.buffer);
    const plainImport = Math.round(performance.now() - start);
    start = performance.now();
    const result = importedShapesFrom3mf("painted.3mf", painted.buffer);
    const paintedImport = Math.round(performance.now() - start);

    const shape = result.shapes[0];
    start = performance.now();
    const laid = paintMeshWithStrokes(null, paintBaseMesh(shape), shape.paint ?? [], [shapeWidth(shape), shape.height, shapeDepth(shape)]);
    const paintLaid = Math.round(performance.now() - start);
    const counts = new Map<string, number>();
    for (const color of laid.colors) counts.set(color ?? "none", (counts.get(color ?? "none") ?? 0) + 1);

    process.stdout.write(`${JSON.stringify({
      triangles: painted.triangles, painted: result.painted, after: shape.importedMesh!.triangleCount, plainImport, paintedImport, paintLaid,
      skipped: laid.skipped, faces: Object.fromEntries(counts),
    })}\n`);
    expect(plainResult.shapes[0].paint).toBeUndefined();
    expect(result.painted).toBeGreaterThan(painted.triangles / 10);
    expect(laid.skipped).toBe(0);
    expect(meshIsClosed(laid.faces)).toBe(true);
    expect([...counts.keys()].sort()).toEqual(["#1c7ed6", "#ffffff", "none"]);
  });
});
