import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { importedMeshFootprint, shapeMeshFootprint } from "@/components/SketchWorkspace";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

function corners(d: string | null) {
  const numbers = (d ?? "").match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];
  const points: Array<[number, number]> = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) points.push([numbers[index], numbers[index + 1]]);
  return points;
}

/** Closed 10x10x10 octagon prism centered at origin (10x10 square with 2 mm 45° vertical corner chamfers). */
function chamferedCornersPrism(): number[] {
  // CCW in XZ (seen from +Y, with Y up -> outward normals).
  const ring: Array<[number, number]> = [
    [-3, -5], [3, -5], [5, -3], [5, 3],
    [3, 5], [-3, 5], [-5, 3], [-5, -3],
  ];
  const out: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    out.push(...a, ...b, ...c);
  };
  // Bottom cap (y = 0, normal -Y) & top cap (y = 10, normal +Y)
  for (let i = 1; i + 1 < ring.length; i += 1) {
    const [x0, z0] = ring[0];
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[i + 1];
    // For (x,z) CCW in math coords (x right, z down): cross = (x1-x0)*(z2-z0) - (z1-z0)*(x2-x0) > 0
    // In 3D (x right, y up, z forward): (b-a) x (c-a) has y = (z1-z0)*(x2-x0) - (x1-x0)*(z2-z0) < 0 -> -Y normal!
    pushTri([x0, 0, z0], [x1, 0, z1], [x2, 0, z2]);
    pushTri([x0, 10, z0], [x2, 10, z2], [x1, 10, z1]);
  }
  // Side walls (outward normals)
  for (let i = 0; i < ring.length; i += 1) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    pushTri([x0, 0, z0], [x0, 10, z0], [x1, 10, z1]);
    pushTri([x0, 0, z0], [x1, 10, z1], [x1, 0, z1]);
  }
  return out;
}

/** 10x10x10 box centered at origin with a 1 mm bottom chamfer: bottom face is 8x8, upper walls are 10x10. */
function bottomChamferedBox(): number[] {
  const v = (x: number, y: number, z: number) => [x, y, z];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => [...a, ...b, ...c, ...a, ...c, ...d];
  return [
    // Bottom face at y=0 (8 x 8: -4..4)
    ...quad(v(-4, 0, -4), v(4, 0, -4), v(4, 0, 4), v(-4, 0, 4)),
    // Top face at y=10 (10 x 10: -5..5)
    ...quad(v(-5, 10, -5), v(-5, 10, 5), v(5, 10, 5), v(5, 10, -5)),
    // Four vertical walls from y=1 to y=10 (10 x 10)
    ...quad(v(-5, 1, -5), v(5, 1, -5), v(5, 10, -5), v(-5, 10, -5)),
    ...quad(v(-5, 1, 5), v(-5, 1, -5), v(-5, 10, -5), v(-5, 10, 5)),
    ...quad(v(5, 1, -5), v(5, 1, 5), v(5, 10, 5), v(5, 10, -5)),
    ...quad(v(-5, 1, 5), v(5, 1, 5), v(5, 10, 5), v(-5, 10, 5)),
    // Four 45-degree chamfer bevel faces from y=0 to y=1
    ...quad(v(-4, 0, -4), v(-5, 1, -5), v(5, 1, -5), v(4, 0, -4)),
    ...quad(v(4, 0, -4), v(5, 1, -5), v(5, 1, 5), v(4, 0, 4)),
    ...quad(v(4, 0, 4), v(5, 1, 5), v(-5, 1, 5), v(-4, 0, 4)),
    ...quad(v(-4, 0, 4), v(-5, 1, 5), v(-5, 1, -5), v(-4, 0, -4)),
  ];
}

const baseShape = (overrides: Partial<WorkplaneShape>): WorkplaneShape => ({
  id: "s",
  name: "Shape",
  kind: "mesh",
  color: "#2563eb",
  x: 0,
  z: 0,
  elevation: 0,
  rotation: 0,
  width: 10,
  depth: 10,
  height: 10,
  size: 10,
  ...overrides,
});

describe("Audit gp35-41: sketch reference footprints (SketchWorkspace.tsx 140-926)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("recomputes importedMeshSilhouette when edgeResizeMode toggles between preserve and scale on the same mesh", () => {
    const positions = chamferedCornersPrism();
    const sharedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions,
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: positions.length / 9,
      sourceFormat: "stl",
    };
    const sharedTreatments: WorkplaneShape["edgeTreatments"] = [
      { id: "et1", kind: "chamfer", amount: 2 },
    ];
    // Resized from 10x10 to 40x40:
    // - preserve: chamfer stays 2 mm -> chamfer corner reaches x = 18 on z = 20 edge
    // - scale: chamfer scales 4x to 8 mm -> chamfer corner reaches x = 12 on z = 20 edge
    const preserved = baseShape({
      width: 40,
      depth: 40,
      height: 10,
      size: 40,
      importedMesh: sharedMesh,
      edgeTreatments: sharedTreatments,
      edgeResizeMode: "preserve",
    });
    const scaled = { ...preserved, edgeResizeMode: "scale" as const };

    const maxXOnTopEdge = (d: string | null) => {
      const pts = corners(d).filter(([, z]) => Math.abs(Math.abs(z) - 20) < 0.2);
      return Math.max(...pts.map(([x]) => Math.abs(x)));
    };

    const preserveOut = importedMeshFootprint(preserved);
    expect(maxXOnTopEdge(preserveOut?.outlineD ?? null)).toBeCloseTo(18, 1);

    const scaleOut = importedMeshFootprint(scaled);
    expect(maxXOnTopEdge(scaleOut?.outlineD ?? null)).toBeCloseTo(12, 1);
  });

  it("shows a bottom-chamfered child inside a group by its outer wall, not its smaller bottom face", () => {
    const positions = bottomChamferedBox();
    const chamferedChild = baseShape({
      id: "chamfered",
      x: 0,
      z: 0,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      importedMesh: {
        positions,
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: positions.length / 9,
        sourceFormat: "stl",
      },
      edgeTreatments: [{ id: "et1", kind: "chamfer", amount: 1 }],
    });
    const group = baseShape({
      id: "grp",
      kind: "mesh",
      x: 0,
      z: 0,
      width: 10,
      depth: 10,
      height: 10,
      size: 10,
      groupedShapes: [chamferedChild],
    });
    const footprint = shapeMeshFootprint(group);
    const xs = corners(footprint?.outlineD ?? null).map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(10, 2);
  });
});
