import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShellPanel } from "@/components/workplane/ShellPanel";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { shellInwardThickness, shellOutwardGrowth } from "@/lib/shellLimits";
import { shellPreviewKey } from "@/lib/shellPreview";
import { hollowStretchSincePicture, shellSizingBody } from "@/lib/workplaneShapes";
import { lidNeckFitPatch } from "@/lib/lidTool";
import { readFileSync } from "node:fs";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2753: Hollow with the wall outward, and the box extras folded away.
const frame = (width: number, depth: number, height: number, elevation: number) => ({ x: 0, z: 0, elevation, width, depth, height, rotation: 0, rotationX: 0, rotationZ: 0, mirrorX: false, mirrorY: false, mirrorZ: false });

describe("a wall grown outward", () => {
  it("adds one wall for each closed side", () => {
    expect(shellOutwardGrowth({ amount: 2, openings: "top", shellOutward: true })).toEqual({ x: 4, y: 2, z: 4 });
    expect(shellOutwardGrowth({ amount: 2, openings: ["left", "right", "front"], shellOutward: true })).toEqual({ x: 0, y: 4, z: 2 });
    expect(shellOutwardGrowth({ amount: 2, openings: "none" })).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("stretches only the cavity when the body is resized, so it comes out the size asked for", () => {
    const before = { id: "a", kind: "box", name: "Box", x: 0, z: 0, elevation: 0, width: 40, depth: 30, height: 20, size: 40, rotation: 0, color: "#fff" } as unknown as WorkplaneShape;
    const entry = { id: "h", createdAt: 1, feature: { kind: "shell" as const, amount: 2, edgeCount: 0, openings: "top" as const, shellOutward: true }, before, appliedFrame: frame(44, 34, 22, -2) };
    const pulled = { ...before, width: 54, depth: 34, height: 32, size: 54, elevation: -2, edgeTreatmentHistory: [entry] } as WorkplaneShape;
    const stretch = hollowStretchSincePicture(pulled, entry);
    expect(stretch.x * 40 + 4).toBeCloseTo(54, 6);
    expect(stretch.z).toBeCloseTo(1, 6);
    expect(stretch.height * 20 + 2).toBeCloseTo(32, 6);
    const restored = restoreShapeBeforeEdgeTreatment(pulled, entry);
    expect([restored.width, restored.depth, restored.height]).toEqual([50, 30, 30]);
    // The cavity still stands one wall above the underside.
    expect(restored.elevation).toBeCloseTo(0, 6);
  });

  const hollowed = (kind: string, inner: number[], wall: number) => {
    const [width, depth, height] = inner;
    const before = { id: "a", kind, name: "Body", x: 0, z: 0, elevation: 0, width, depth, height, size: width, rotation: 0, color: "#fff" } as unknown as WorkplaneShape;
    const entry = { id: "h", createdAt: 1, feature: { kind: "shell" as const, amount: wall, edgeCount: 0, openings: "top" as const, shellOutward: true }, before, appliedFrame: frame(width + 2 * wall, depth + 2 * wall, height + wall, -wall) };
    return { ...before, kind: "mesh", importedMesh: { vertices: [], faces: [] }, width: width + 2 * wall, depth: depth + 2 * wall, height: height + wall, size: width + 2 * wall, elevation: -wall, edgeTreatments: [entry.feature], edgeTreatmentHistory: [entry] } as unknown as WorkplaneShape;
  };

  it("takes the limits from the cavity when the body goes back to walls inward (Antigravity, round 1)", () => {
    const sizing = shellSizingBody(hollowed("box", [20, 20, 20], 12));
    expect([sizing.width, sizing.depth, sizing.height]).toEqual([20, 20, 20]);
    expect(shellInwardThickness(12, 10)).toBe(2);
    expect(shellInwardThickness(3, 10)).toBe(3);
    expect(shellInwardThickness(3, 2)).toBe(0.8);
    const plain = { kind: "box", width: 20, depth: 20, height: 20 } as unknown as WorkplaneShape;
    expect(shellSizingBody(plain)).toBe(plain);
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    expect(editor).toContain("outward ? Math.min(current.thickness, MAX_SHELL_OUTWARD_WALL)");
  });

  it("offers no neck fit where the walls alone are wider than the neck (Antigravity, round 1)", () => {
    expect(lidNeckFitPatch(hollowed("cylinder", [10, 10, 30], 15), "pco1881")).toBeNull();
    expect(lidNeckFitPatch(hollowed("cylinder", [10, 10, 30], 2), "pco1881")).not.toBeNull();
  });

  it("has a preview of its own", () => {
    const settings = { thickness: 2, openings: "top", edges: "sharp" };
    expect(shellPreviewKey("body", { ...settings, outward: true })).not.toBe(shellPreviewKey("body", settings));
  });
});

describe("the Hollow panel", () => {
  const noop = () => undefined;
  const panel = (extra: Record<string, unknown>) => renderToStaticMarkup(createElement(ShellPanel, {
    targetName: "Box", thickness: 2, maxThickness: 10, openings: "top", edges: "round", stack: 0, stackOffered: true, gridCells: 0, gridFit: false, gridMagnets: false, gridScrews: false, gridMax: 1, gridColumns: 1, gridRows: 1,
    dividers: null, shelf: 0, shelfHeight: 20, shelfOffered: true, workspace: DEFAULT_WORKPLANE_WORKSPACE, busy: false, error: null, appliedFeatureCount: 0, reversibleFeatureCount: 0, historyOptions: [],
    onOutwardChange: noop, onThicknessChange: noop, onOpeningsChange: noop, onEdgesChange: noop, onStackChange: noop, onGridChange: noop, onGridSize: noop, onDividersChange: noop, onShelfChange: noop, onShelfHeightChange: noop, onApply: noop, onCancel: noop,
    ...extra,
  } as unknown as Parameters<typeof ShellPanel>[0]));
  const extras = (markup: string) => /<details[^>]*data-testid="shell-extras"[^>]*>/.exec(markup)?.[0] ?? null;

  it("folds the box extras away until one is in use", () => {
    expect(extras(panel({}))).not.toContain("open");
    for (const used of [{ stack: 3 }, { gridCells: 1 }, { shelf: 2 }, { dividers: { x: 1, z: 0 } }]) expect(extras(panel(used))).toContain("open");
  });

  it("offers no box extras with the wall outward", () => {
    const markup = panel({ outward: true, stackOffered: false, shelfOffered: false, openings: ["top", "front"] });
    expect(extras(markup)).toBeNull();
    expect(markup).not.toContain("shell-drawer");
  });
});
