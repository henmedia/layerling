import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { offsetThroughOutlines, type JoinParts } from "@/lib/outlineOffset";
import { loadTextFonts } from "@/lib/textFonts";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-55: keepPaint rebases and strips paint on texts taking textOffsetAsFill", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  }, 60_000);

  const joinParts: JoinParts = async (parts) => (await buildGroupedShapeFromSelection(parts, 500_000)).group;

  function paintedText(id = "t1", x = 0): WorkplaneShape {
    const dot: NonNullable<WorkplaneShape["paint"]>[number] = {
      mode: "circle",
      color: "#00ff00",
      diameter: 3,
      size: [25, 4, 16],
      point: [0, 4, 0],
      normal: [0, 1, 0],
    };
    return {
      id,
      name: "Text",
      kind: "text",
      color: "#cf101b",
      x,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 25,
      depth: 16,
      size: 25,
      height: 4,
      text: "I",
      paint: [dot],
    } as WorkplaneShape;
  }

  it("rebases paint.size when keepPaint is true and clears paint when keepPaint is false on a standalone text", async () => {
    const part = paintedText();
    const hole = await offsetThroughOutlines(part, 1.0, false, "round", joinParts, { keepPaint: false });
    expect(hole).not.toBeNull();
    expect(hole!.kind).toBe("text");
    expect(hole!.paint?.length ?? 0).toBe(0);

    const kept = await offsetThroughOutlines(part, 1.0, false, "round", joinParts, { keepPaint: true });
    expect(kept).not.toBeNull();
    expect(kept!.kind).toBe("text");
    expect(kept!.paint).toHaveLength(1);
    expect(kept!.paint![0].size[0]).toBeCloseTo(shapeWidth(kept!), 2);
    expect(kept!.paint![0].size[1]).toBeCloseTo(kept!.height, 2);
    expect(kept!.paint![0].size[2]).toBeCloseTo(shapeDepth(kept!), 2);
  });

  it("rebases paint.size when keepPaint is true and clears paint when keepPaint is false on a painted text in a group", async () => {
    const a = paintedText("a", 0);
    const b: WorkplaneShape = { ...paintedText("b", 40), paint: undefined };
    const group = { ...(await joinParts([a, b]))!, multicolor: true };

    const holeGroup = await offsetThroughOutlines(group, 1.0, false, "round", joinParts, { keepPaint: false });
    expect(holeGroup).not.toBeNull();
    expect(holeGroup!.groupedShapes!.map((p) => p.paint?.length ?? 0)).toEqual([0, 0]);

    const keptGroup = await offsetThroughOutlines(group, 1.0, false, "round", joinParts, { keepPaint: true });
    expect(keptGroup).not.toBeNull();
    const paintedPart = keptGroup!.groupedShapes!.find((p) => p.paint?.length);
    expect(paintedPart).toBeDefined();
    expect(paintedPart!.paint![0].size[0]).toBeCloseTo(shapeWidth(paintedPart!), 2);
    expect(paintedPart!.paint![0].size[1]).toBeCloseTo(paintedPart!.height, 2);
    expect(paintedPart!.paint![0].size[2]).toBeCloseTo(shapeDepth(paintedPart!), 2);
  }, 60_000);

  it("does not gate LayerlingEditor's outline-offset paint rebase on asOutline.importedMesh", () => {
    const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const start = editor.indexOf("const asOutline = cableTag ?? await offsetThroughOutlines(");
    expect(start).toBeGreaterThan(0);
    const snippet = editor.slice(start, start + 900);
    expect(snippet).not.toContain("asOutline.importedMesh");
  });
});
