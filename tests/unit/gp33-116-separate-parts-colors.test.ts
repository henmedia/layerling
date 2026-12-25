import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { separateMeshPartsInColors } from "@/components/workplane/groupColorsAsPaint";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { paintedWorldMesh, paintStrokeAt } from "@/lib/paintMesh";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const [RED, BLUE, GREEN] = ["#d41721", "#2563eb", "#16a34a"];

const box = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over,
});
const slot = (over: Partial<WorkplaneShape>) => box("slot", "#888888", 0, { hole: true, height: 60, elevation: -10, ...over });

async function cutGroup(parts: WorkplaneShape[], over: Partial<WorkplaneShape> = {}) {
  const { group } = await buildGroupedShapeFromSelection(parts, 250_000);
  expect(group?.importedMesh).toBeTruthy();
  return canonicalizeShape({ ...group!, multicolor: true, ...over });
}

function areasOf(shape: WorkplaneShape) {
  const painted = paintedWorldMesh(shape);
  const mesh = painted?.mesh ?? meshForShape(shape);
  const areas: Record<string, number> = {};
  mesh.faces.forEach((face, index) => {
    const corners = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const key = (painted?.faceColors[index] ?? shape.color).toLowerCase();
    areas[key] = (areas[key] ?? 0) + new THREE.Triangle(...corners).getArea();
  });
  return areas;
}

describe("Separate parts of a cut Multicolor group keeps the colours (gp33-116)", () => {
  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("a slot along both boxes: each piece is half red, half blue", async () => {
    const group = await cutGroup([box("red", RED, -10), box("blue", BLUE, 10), slot({ size: 90, width: 90, depth: 4 })], { color: GREEN });
    const parts = separateMeshPartsInColors(group);
    expect(parts).toHaveLength(2);
    for (const part of parts) {
      const areas = areasOf(part);
      expect(Object.keys(areas).sort()).toEqual([BLUE, RED]);
      expect(Math.abs(areas[RED] - areas[BLUE])).toBeLessThan(0.5);
    }
  });

  it("a slot between them: each piece in its own colour, without paint", async () => {
    const parts = separateMeshPartsInColors(await cutGroup([box("red", RED, -10), box("blue", BLUE, 10), slot({ size: 60, width: 4, depth: 60 })], { color: GREEN }));
    expect(parts.map((part) => [part.color, part.paint])).toEqual([[RED, undefined], [BLUE, undefined]]);
  });

  it("a painted circle stays whole on its piece, and the other stays plain", async () => {
    const plate = box("plate", RED, 0, { size: 40, width: 40 });
    const stroke = paintStrokeAt(plate, { x: -10, y: 20, z: 0 }, { x: 0, y: 1, z: 0 }, { ...DEFAULT_PAINT_TOOL, mode: "circle", diameter: 12, color: BLUE });
    expect(stroke).toBeTruthy();
    const parts = separateMeshPartsInColors(await cutGroup([{ ...plate, paint: [stroke!] }, slot({ size: 60, width: 4, depth: 60 })]));
    const blue = parts.map((part) => areasOf(part)[BLUE] ?? 0).sort((a, b) => a - b);
    expect(blue[0]).toBe(0);
    expect(Math.abs(blue[1] - Math.PI * 36)).toBeLessThan(3);
  });

  it("the panel and the AI bridge separate this way", () => {
    expect(readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8")).toContain("separateMeshPartsInColors as separateMeshParts");
  });
});
