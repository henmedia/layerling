import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cylinderWrappedShapes } from "@/components/LayerlingEditor";
import { lostItsColors } from "@/components/workplane/groupColorsAsPaint";
import { DEFAULT_PAINT_TOOL } from "@/lib/paint";
import { paintLassoStroke, paintSideLasso } from "@/lib/paintMesh";
import { canonicalizeShape } from "@/lib/workplaneShapes";

describe("Audit gp45-05: wrapping a painted body around a cylinder notifies that paint was cleared", () => {
  const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8").replaceAll("\r\n", "\n");

  it("lostItsColors detects paint cleared by cylinderWrappedShapes", () => {
    const box = canonicalizeShape({
      id: "wrap-box",
      name: "Painted Plate",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      size: 40,
      width: 40,
      depth: 10,
      height: 20,
    } as WorkplaneShape);
    const { view, outline } = paintSideLasso("top", [
      [-25, -10],
      [25, -10],
      [25, 10],
      [-25, 10],
    ]);
    const stroke = paintLassoStroke(box, view, outline, { ...DEFAULT_PAINT_TOOL, mode: "lasso", color: "#ef4444" });
    expect(stroke).not.toBeNull();
    const painted = canonicalizeShape({ ...box, paint: [stroke!] });
    const wrapped = cylinderWrappedShapes([painted], 80, false);
    expect(Array.isArray(wrapped)).toBe(true);
    if (!Array.isArray(wrapped)) return;
    expect(lostItsColors(painted, wrapped[0])).toBe(true);
    expect(lostItsColors(box, (cylinderWrappedShapes([box], 80, false) as WorkplaneShape[])[0])).toBe(false);
  });

  it("wrapSelectionAroundCylinder appends status.paintCleared when paint is lost", () => {
    const start = editor.indexOf("const wrapSelectionAroundCylinder = useCallback(");
    const end = editor.indexOf("/** Puts a mesh's turn into its points", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end);
    expect(block).toContain("lostItsColors(");
    expect(block).toContain('t("status.paintCleared")');
  });

  it("MCP wrap_around_cylinder reports paintRemoved when paint is lost", () => {
    const start = editor.indexOf('if (command.action === "wrap_around_cylinder")');
    const end = editor.indexOf("committedSummary(wrapped[0])", start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    const block = editor.slice(start, end + 120);
    expect(block).toContain("lostItsColors(");
    expect(block).toContain("paintRemoved: true");
  });
});
