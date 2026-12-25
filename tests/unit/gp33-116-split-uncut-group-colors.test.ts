import path from "node:path";
import { pathToFileURL } from "node:url";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { splitShapesByPlaneInColors } from "@/components/workplane/groupColorsAsPaint";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { modelSplitPlane } from "@/lib/modelSplit";
import { paintedExportFaceColors } from "@/lib/paintMesh";
import { SPLIT_CONNECTOR_DEFAULTS, type SplitConnectorKind } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A group that is not cut shows its parts' colours. Split with connectors, or mirrored, it is joined and cut as one body:
 * up to 1.213.0 both halves came out in the group's one colour.
 */
const RED = "#d41721";
const BLUE = "#2563eb";
const GREEN = "#16a34a";
const body = (id: string, color: string, x: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...over,
});

function areas(shapes: WorkplaneShape[]) {
  const sums: Record<string, number> = {};
  for (const shape of shapes) {
    const mesh = meshForShape(shape);
    const colors = paintedExportFaceColors(mesh, shape);
    mesh.faces.forEach((face, index) => {
      const key = (colors?.[index] ?? shape.color).toLowerCase();
      const corners = face.map((corner) => new THREE.Vector3(...mesh.vertices[corner])) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      sums[key] = (sums[key] ?? 0) + new THREE.Triangle(...corners).getArea();
    });
  }
  return sums;
}

async function halves(group: WorkplaneShape, axis: "x" | "y", at: number, kind: SplitConnectorKind) {
  const plane = modelSplitPlane(meshForShape(group).vertices, axis, at)!;
  const outcome = await splitShapesByPlaneInColors([group], plane, () => true, undefined, { ...SPLIT_CONNECTOR_DEFAULTS, kind });
  if (outcome.status !== "done") throw new Error(outcome.status);
  return outcome.replacements.get(group.id)!;
}

describe("a split group that is not cut keeps its parts' colours (gp33-116)", () => {
  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });
  const pair = () => groupedShape([body("red", RED, -10), body("blue", BLUE, 10)])!;

  it("with dowels", async () => {
    const parts = await halves(pair(), "y", 10, "dowels");
    expect(parts.length).toBeGreaterThan(2);
    // Five faces of the blue cube are seen; the cut faces are the group's colour, as those of a cut group.
    expect(areas(parts.slice(0, 2))[BLUE]).toBeCloseTo(2000, 0);
    // A dowel is no part of the group and has one colour.
    expect(parts.slice(2).every((part) => !part.paint?.length)).toBe(true);
  });

  it("mirrored, without connectors", async () => {
    const parts = await halves(canonicalizeShape({ ...pair(), mirrorX: true, rotation: 25 }), "y", 10, "none");
    expect(parts).toHaveLength(2);
    expect(areas(parts)[BLUE]).toBeCloseTo(2000, 0);
  });

  it("a cut group in it with the walls of its hole", async () => {
    const hole = body("hole", "#888888", 5, { kind: "cylinder", hole: true, size: 6, width: 6, depth: 6, height: 40, elevation: -5 });
    const cut = canonicalizeShape({ ...(await buildGroupedShapeFromSelection([body("green", GREEN, 0), hole], 250_000)).group!, multicolor: true });
    const shown = areas([cut])[GREEN];
    expect(shown).toBeGreaterThan(2700);
    const parts = await halves(groupedShape([body("red", RED, 60), cut])!, "y", 10, "none");
    expect(Math.abs(areas(parts)[GREEN] - shown)).toBeLessThan(1);
  });

  it("set to one colour it stays in one", async () => {
    const parts = await halves({ ...pair(), multicolor: false }, "y", 10, "dowels");
    expect(Object.keys(areas(parts))).toHaveLength(1);
  });
});
