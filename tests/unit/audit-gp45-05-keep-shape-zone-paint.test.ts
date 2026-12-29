import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { deformKeepingZones, scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintLassoStroke, paintSideLasso, paintedBodyMesh } from "@/lib/paintMesh";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { meshForShape, meshDataPositions, positionsBoundaryEdges } from "@/lib/editorMeshCore";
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
