import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as THREE from "three";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { shellSolid } from "@/lib/cadShell";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { circleOfEdgePoints } from "@/lib/tapeCircle";
import { tapeEdgeMatchesTopology, tapeResizedRoundEdge } from "@/components/WorkplaneViewport";
import { rebuildShapes, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { followTapeEdges, tapeEdgesOfShape } from "@/components/workplane/viewportTape";
import type { TapeEdgeAttachment, TapeModel, ThreeState } from "@/components/workplane/ViewportOverlays";
import type { WorkplaneShape } from "@/types/layerling";

// Layerling is Y-up; OCCT primitives are built along Z.
const ROTATE_Z_TO_Y: number[] = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

describe("tape diameter measurement on a cylinder across hollow, resize and bevel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function plainCylinder(diameter: number, height: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!;
    return {
      ...makeShapeFromAsset(asset, { x: 0, z: 0 }),
      id: "cyl",
      width: diameter,
      depth: diameter,
      height,
      size: diameter,
      ...extra,
    };
  }

  function meshShapeFromSolid(
    solid: ShapeHandle,
    feature: Record<string, unknown>,
    extra: Partial<WorkplaneShape> = {},
  ): WorkplaneShape {
    const { positions, indices } = kernel.tessellate(solid, { linearDeflection: 0.05, angularDeflection: 0.2 });
    const box = new THREE.Box3();
    const points = Array.from(indices, (index) => new THREE.Vector3(positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]));
    points.forEach((point) => box.expandByPoint(point));
    const [size, middle] = [box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3())];
    const flat = points.flatMap((point) => [point.x - middle.x, point.y - box.min.y, point.z - middle.z]);
    const wire = kernel.wireframe(solid, 0.05);
    const cadDisplayEdges: Array<{ points: number[] }> = [];
    for (let group = 0; group < wire.edgeGroupsIndexed.length; group += 1) {
      const start = wire.edgeGroups[group * 3];
      const count = wire.edgeGroups[group * 3 + 1];
      if (count < 6) continue;
      const pts: number[] = [];
      for (let i = start; i + 2 < start + count; i += 3) {
        pts.push(wire.points[i] - middle.x, wire.points[i + 1] - box.min.y, wire.points[i + 2] - middle.z);
      }
      cadDisplayEdges.push({ points: pts });
    }
    return {
      id: "cyl",
      name: "Cylinder",
      kind: "mesh",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      color: "#fff",
      width: size.x,
      height: size.y,
      depth: size.z,
      size: Math.max(size.x, size.z),
      importedMesh: { positions: flat, normals: [], baseWidth: size.x, baseHeight: size.y, baseDepth: size.z, triangleCount: flat.length / 9 },
      cadDisplayEdges,
      cadDisplayEdgesVersion: 2,
      edgeTreatmentHistory: [{ id: "h", createdAt: 1, feature, before: {} }],
      ...extra,
    } as unknown as WorkplaneShape;
  }

  function hollowedCylinder(radius: number, height: number, wall: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const raw = kernel.makeCylinder(radius, height);
    const solid = kernel.transform(raw, ROTATE_Z_TO_Y);
    const shelled = shellSolid(kernel, solid, wall, "top");
    const shape = meshShapeFromSolid(shelled, { kind: "shell", amount: wall, edgeCount: 0, openings: "top" }, extra);
    [raw, solid, shelled].forEach((handle) => kernel.release(handle));
    return shape;
  }

  function bevelledCylinder(radius: number, height: number, amount: number, kind: "chamfer" | "fillet" = "chamfer", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    const raw = kernel.makeCylinder(radius, height);
    const solid = kernel.transform(raw, ROTATE_Z_TO_Y);
    const topEdges = kernel.getSubShapes(solid, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.ymin > height - 0.01 && b.ymax > height - 0.01;
    });
    const treated = kind === "chamfer" ? kernel.chamfer(solid, topEdges, amount) : kernel.fillet(solid, topEdges, amount);
    const shape = meshShapeFromSolid(treated, { kind, amount, edgeCount: topEdges.length }, extra);
    [raw, solid, treated].forEach((handle) => kernel.release(handle));
    return shape;
  }

  function buildState(shape: WorkplaneShape): ThreeState {
    const state = {
      scene: new THREE.Scene(),
      shapeLayer: new THREE.Group(),
      helperLayer: new THREE.Group(),
      shapeRecords: new Map(),
      sectionPlane: null,
      officialShapeLayerActive: false,
      needsRender: false,
    } as unknown as ThreeState;
    rebuildShapes(state, [shape], [shape.id]);
    return state;
  }

  /** Picks the top-plane circle on `shape` nearest to `targetRadius` as a tape diameter measurement. */
  function measureTopRim(shape: WorkplaneShape, targetRadius: number): TapeModel {
    const topY = shape.height / 2;
    const candidates: THREE.Vector3[][] = shape.cadDisplayEdges?.length
      ? shape.cadDisplayEdges.map((entry) => {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i + 2 < entry.points.length; i += 3) {
            pts.push(new THREE.Vector3(entry.points[i], entry.points[i + 1] - topY, entry.points[i + 2]));
          }
          return pts;
        })
      : tapeEdgesOfShape(shape);
    const picked = candidates.find((path) => {
      const c = circleOfEdgePoints(path);
      return c && Math.abs(c.center.y - topY) < 0.05 && Math.abs(c.radius - targetRadius) < 0.1;
    });
    expect(picked, `expected rim of radius ${targetRadius} on top of ${shape.kind}`).toBeDefined();
    const w = shape.width!;
    const h = shape.height;
    const d = shape.depth!;
    const norm = (p: THREE.Vector3): [number, number, number] => [p.x / w, p.y / h, p.z / d];
    const topologyKey = tapeShapeTopologyKey(shape);
    const p0 = picked![0];
    const p1 = picked![Math.floor(picked!.length / 2)];
    const edge: TapeEdgeAttachment = {
      key: "rim",
      shapeId: shape.id,
      topologyKey,
      normalizedPoints: picked!.map(norm),
    };
    return {
      points: [
        { id: "p0", x: p0.x, y: p0.y, z: p0.z, attachment: { shapeId: shape.id, kind: "edge", topologyKey, normalized: norm(p0) } },
        { id: "p1", x: p1.x, y: p1.y, z: p1.z, attachment: { shapeId: shape.id, kind: "edge", topologyKey, normalized: norm(p1) } },
      ],
      segments: [{ id: "s0", startId: "p0", endId: "p1", edge }],
      startPointId: null,
      hover: null,
    };
  }

  /**
   * Runs the same transition pipeline as WorkplaneViewport's tape reconciliation effect:
   * 1. followTapeEdges (edge graph match),
   * 2. tapeEdgeMatchesTopology (still lies on the body as-is),
   * 3. tapeResizedRoundEdge (concentric coplanar circle fallback with `before` edges).
   * Returns the surviving rim diameter in mm, or null when the measurement disappears.
   */
  function transitionDiameter(model: TapeModel, before: WorkplaneShape, after: WorkplaneShape): number | null {
    const state = buildState(after);
    const seg = model.segments[0];
    const edge = seg.edge!;
    const { edges } = followTapeEdges(model, new Map([[before.id, before]]), new Map([[after.id, after]]));
    const followed = edges.get(seg.id);
    const toWorldDiameter = (normalizedPoints: Array<[number, number, number]>) => {
      const pts = normalizedPoints.map(([nx, ny, nz]) => new THREE.Vector3(nx * after.width!, ny * after.height, nz * after.depth!));
      const c = circleOfEdgePoints(pts);
      return c ? c.radius * 2 : null;
    };
    if (followed) return toWorldDiameter(followed);
    if (tapeEdgeMatchesTopology(state, edge)) return toWorldDiameter(edge.normalizedPoints);
    const resized = tapeResizedRoundEdge(state, edge, before);
    if (!resized) return null;
    return toWorldDiameter(resized.edge.normalizedPoints);
  }

  it("drops the inner rim diameter when hollow is removed (even rotated and elevated)", () => {
    const pose = { rotation: 33, rotationX: 15, x: 12, z: -8, elevation: 5 };
    const before = hollowedCylinder(20, 30, 2, pose);
    const after = plainCylinder(40, 30, pose);
    const model = measureTopRim(before, 18);
    expect(transitionDiameter(model, before, after)).toBeNull();
  });

  it("keeps the outer rim diameter when hollow is removed", () => {
    const before = hollowedCylinder(20, 30, 2);
    const after = plainCylinder(40, 30);
    const model = measureTopRim(before, 20);
    const diameter = transitionDiameter(model, before, after);
    expect(diameter).not.toBeNull();
    expect(Math.abs(diameter! - 40)).toBeLessThan(0.05);
  });

  it("follows when a plain cylinder is resized", () => {
    const before = plainCylinder(40, 30);
    const after = plainCylinder(60, 30);
    const model = measureTopRim(before, 20);
    expect(transitionDiameter(model, before, after)).toBeCloseTo(60, 2);
  });

  it("follows the inner rim when a hollowed cylinder is resized", () => {
    const before = hollowedCylinder(20, 30, 2);
    const after = hollowedCylinder(30, 30, 2);
    const model = measureTopRim(before, 18);
    expect(transitionDiameter(model, before, after)).toBeCloseTo(56, 2);
  });

  it("follows when a plain cylinder is hollowed", () => {
    const before = plainCylinder(40, 30);
    const after = hollowedCylinder(20, 30, 2);
    const model = measureTopRim(before, 20);
    const diameter = transitionDiameter(model, before, after);
    expect(diameter).not.toBeNull();
    expect(Math.abs(diameter! - 40)).toBeLessThan(0.05);
  });

  it.each(["chamfer", "fillet"] as const)("follows when a plain cylinder is bevelled (%s)", (kind) => {
    const before = plainCylinder(40, 30);
    const after = bevelledCylinder(20, 30, 2, kind);
    const model = measureTopRim(before, 20);
    const diameter = transitionDiameter(model, before, after);
    expect(diameter).not.toBeNull();
    expect(Math.abs(diameter! - 36)).toBeLessThan(0.05);
  });

  it.each(["chamfer", "fillet"] as const)("follows when a bevelled cylinder's bevel (%s) is removed", (kind) => {
    const before = bevelledCylinder(20, 30, 2, kind);
    const after = plainCylinder(40, 30);
    const model = measureTopRim(before, 18);
    const diameter = transitionDiameter(model, before, after);
    expect(diameter).not.toBeNull();
    expect(Math.abs(diameter! - 40)).toBeLessThan(0.05);
  });
});
