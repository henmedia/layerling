import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { deformKeepingZones, scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintLassoStroke, paintSideLasso, paintedBodyMesh, paintedWorldMesh } from "@/lib/paintMesh";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { getManifoldRuntime, meshForShape, meshDataPositions, positionsBoundaryEdges, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { showsForeignPaint } from "@/lib/groupPaint";

function box(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Painted Box",
    kind: "box",
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 40,
    width: 40,
    depth: 30,
    height: 24,
    ...overrides,
  } as WorkplaneShape);
}

function zone(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "zone-1",
    name: "Keep Zone",
    kind: "box",
    color: "#06b6d4",
    x: -10,
    z: 0,
    elevation: 0,
    rotation: 0,
    size: 16,
    width: 16,
    depth: 24,
    height: 24,
    keepShapeZone: true,
    ...overrides,
  } as WorkplaneShape);
}

function paintedTop(shape: WorkplaneShape): WorkplaneShape {
  const { view, outline } = paintSideLasso("top", [
    [-25, -20],
    [25, -20],
    [25, 20],
    [-25, 20],
  ]);
  const stroke = paintLassoStroke(shape, view, outline, { ...DEFAULT_PAINT_TOOL, mode: "lasso", color: "#ef4444" });
  expect(stroke).not.toBeNull();
  return canonicalizeShape({ ...shape, paint: [stroke!] });
}

// The kernel divides the faces along a patch's edge; the editor has it by the time a body can be painted.
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  await getManifoldRuntime();
});

describe("Audit gp45-05: keep-shape zones preserve paint", () => {
  it("preserves painted colours when scaling a painted body with a keep-shape zone", () => {
    const painted = paintedTop(box());
    const z = zone();
    const res = scaleShapesByPercentKeepingZones([painted], 125, "each", () => 1000, [painted, z]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const replaced = res.patches.find((p) => p.id === painted.id)?.replace;
    expect(replaced).toBeDefined();
    expect(showsForeignPaint(replaced!)).toBe(true);
    const pmesh = paintedBodyMesh(replaced!);
    expect(pmesh).not.toBeNull();
    expect(pmesh!.colors.some((c) => c?.toLowerCase() === "#ef4444")).toBe(true);
    expect(positionsBoundaryEdges(meshDataPositions(meshForShape(replaced!))).length).toBe(0);
  });

  it("preserves painted colours when deforming a tapered/twisted painted body with a keep-shape zone", () => {
    const painted = paintedTop(box({ taperTopWidth: 28, extrudeTwist: 20 }));
    const z = zone();
    const res = deformKeepingZones(painted, [painted, z]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(showsForeignPaint(res.shape)).toBe(true);
    const pmesh = paintedBodyMesh(res.shape);
    expect(pmesh).not.toBeNull();
    expect(pmesh!.colors.some((c) => c?.toLowerCase() === "#ef4444")).toBe(true);
    expect(positionsBoundaryEdges(meshDataPositions(meshForShape(res.shape))).length).toBe(0);
  });

  /** Middle and area of what is red on the body, as it stands in the scene. */
  function redPatch(shape: WorkplaneShape) {
    const { mesh, faceColors } = paintedWorldMesh(shape)!;
    let area = 0;
    const middle = [0, 0, 0];
    mesh.faces.forEach((face, index) => {
      if (faceColors[index]?.toLowerCase() !== "#ef4444") return;
      const [a, b, c] = face.map((corner) => mesh.vertices[corner]);
      const u = b.map((value, k) => value - a[k]);
      const v = c.map((value, k) => value - a[k]);
      const size = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      area += size;
      for (let k = 0; k < 3; k += 1) middle[k] += (size * (a[k] + b[k] + c[k])) / 3;
    });
    return { area, middle: middle.map((value) => value / area) };
  }

  it.each([["twisted by 90°", { extrudeTwist: 90 }], ["tapered to 12 mm", { taperTopWidth: 12, taperTopDepth: 12 }]])("a small patch stays where it was seen on a body %s", (_name, deform) => {
    const body = box({ depth: 40, height: 40, ...deform });
    const { view, outline } = paintSideLasso("front", [[-5, 25], [5, 25], [5, 34], [-5, 34]]);
    const stroke = paintLassoStroke(body, view, outline, { ...DEFAULT_PAINT_TOOL, mode: "lasso", color: "#ef4444" });
    expect(stroke).not.toBeNull();
    const painted = canonicalizeShape({ ...body, paint: [stroke!] });
    const res = deformKeepingZones(painted, [painted, zone({ x: 0, width: 6, depth: 6, height: 6, size: 6 })]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const before = redPatch(painted);
    const after = redPatch(res.shape);
    expect(before.area).toBeGreaterThan(10);
    before.middle.forEach((value, axis) => expect(Math.abs(after.middle[axis] - value)).toBeLessThan(1));
    expect(Math.abs(after.area / before.area - 1)).toBeLessThan(0.1);
  });

  it.each([["twisted by 90°", { extrudeTwist: 90 }], ["tapered to 12 mm", { taperTopWidth: 12, taperTopDepth: 12 }]])("colours read from a file stay on their triangles on an imported body %s", (_name, deform) => {
    // The front of the box in 8 × 8 fields, the middle ones red by their triangles.
    const positions: number[] = [];
    const red: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    const steps = Array.from({ length: 9 }, (_, i) => -20 + i * 5);
    const sides: Array<(u: number, v: number) => number[]> = [
      (u, v) => [u, v + 20, 20], (u, v) => [-u, v + 20, -20], (u, v) => [20, v + 20, -u], (u, v) => [-20, v + 20, u], (u, v) => [u, 40, -v], (u, v) => [u, 0, v],
    ];
    sides.forEach((at, side) => {
      for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) {
        if (side === 0 && i >= 3 && i <= 4 && j >= 4 && j <= 6) red.push(positions.length / 9, 2);
        quad(at(steps[i], steps[j]), at(steps[i + 1], steps[j]), at(steps[i + 1], steps[j + 1]), at(steps[i], steps[j + 1]));
      }
    });
    const triangleCount = positions.length / 9;
    const body = canonicalizeShape({
      ...box({ depth: 40, height: 40, ...deform }), kind: "mesh",
      importedMesh: { positions, triangleCount, baseWidth: 40, baseDepth: 40, baseHeight: 40 },
      paint: [{ mode: "faces", color: "#ef4444", size: [40, 40, 40], faces: red, faceCount: triangleCount }],
    } as unknown as WorkplaneShape);
    const before = redPatch(body);
    // The zone lies at the painted wall, where the surface moves away from the plain deformation the most.
    const res = deformKeepingZones(body, [body, zone({ x: 0, z: 17, elevation: 22, width: 6, depth: 6, height: 6, size: 6 })]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const after = redPatch(res.shape);
    expect(before.area).toBeGreaterThan(20);
    // The zone keeps its size inside, so the patch may grow, but never tears.
    expect(after.area / before.area).toBeGreaterThan(0.9);
    expect(res.shape.paint!.every((stroke) => stroke.mode !== "faces" || stroke.faceCount === res.shape.importedMesh!.triangleCount)).toBe(true);
  });

  it("leaves unpainted bodies identical to the plain path", () => {
    const plain = box();
    const z = zone();
    const res = scaleShapesByPercentKeepingZones([plain], 125, "each", () => 1000, [plain, z]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const replaced = res.patches.find((p) => p.id === plain.id)?.replace;
    expect(replaced?.paint).toBeUndefined();
    expect(positionsBoundaryEdges(meshDataPositions(meshForShape(replaced!))).length).toBe(0);
  });
});
