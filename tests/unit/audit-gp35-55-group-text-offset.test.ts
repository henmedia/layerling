import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { buildGroupedShapeFromSelection, groupOpensAsDrawn } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { offsetThroughOutlines, type JoinParts } from "@/lib/outlineOffset";
import { loadTextFonts } from "@/lib/textFonts";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { SketchStroke, WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-55: withLineOfGroup rejects textLogo, clamped textStroke and curved text edge/cable in resized groups", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  }, 60_000);

  const joinParts: JoinParts = async (parts) => (await buildGroupedShapeFromSelection(parts, 500_000)).group;
  const stroke = (align: SketchStroke["align"], width: number): SketchStroke => ({ align, width, join: "round", cap: "flat" });

  function text(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "t1",
      name: "Text",
      kind: "text",
      color: "#cf101b",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 40,
      depth: 16,
      size: 40,
      height: 4,
      text: "HI",
      ...extra,
    } as WorkplaneShape;
  }

  function resizeUniform(group: WorkplaneShape, factor: number): WorkplaneShape {
    return {
      ...group,
      width: shapeWidth(group) * factor,
      size: shapeWidth(group) * factor,
      depth: shapeDepth(group) * factor,
      height: group.height * factor,
    };
  }

  it("refuses a resized group containing a straight text with textLogo", async () => {
    const withLogo = text({
      id: "a",
      x: 0,
      textLogo: {
        rings: [[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]],
        size: 12,
        place: "left",
        draw: "with",
      },
    });
    const group = (await joinParts([withLogo, text({ id: "b", x: 55 })]))!;
    const scaled = resizeUniform(group, 2);
    expect(groupOpensAsDrawn(scaled)).toBe(true);
    expect(await offsetThroughOutlines(scaled, 0.2, false, "round", joinParts)).toBeNull();
  }, 60_000);

  it("refuses a resized group when a straight text's scaled textStroke.width falls outside [0.05, 500]", async () => {
    const narrow = (await joinParts([
      text({ id: "a", x: 0, textStroke: stroke("shrink", 0.15) }),
      text({ id: "b", x: 50 }),
    ]))!;
    // 0.15 * 0.2 = 0.03 < MIN_SKETCH_STROKE_WIDTH (0.05)
    expect(await offsetThroughOutlines(resizeUniform(narrow, 0.2), 0.2, false, "round", joinParts)).toBeNull();

    const wide = (await joinParts([
      text({ id: "a", x: 0, textStroke: stroke("grow", 300) }),
      text({ id: "b", x: 800 }),
    ]))!;
    // 300 * 2 = 600 > MAX_SKETCH_STROKE_WIDTH (500)
    expect(await offsetThroughOutlines(resizeUniform(wide, 2), 0.2, false, "round", joinParts)).toBeNull();
  }, 60_000);

  it("refuses a resized group when a curved text's textStroke.width is clamped or it carries textEdge/textCable", async () => {
    const curvedBase: Partial<WorkplaneShape> = {
      textCurved: true,
      textRadius: 30,
      textSize: 10,
      text: "HELLO",
      width: 45,
      depth: 25,
      size: 45,
    };

    const curvedStroke = (await joinParts([
      text({ id: "a", x: 0, ...curvedBase, textStroke: stroke("shrink", 0.15) }),
      text({ id: "b", x: 70 }),
    ]))!;
    // 0.15 * 0.25 = 0.0375 < MIN_SKETCH_STROKE_WIDTH (0.05) -> curvedTextPartPatch clamps to 0.05
    expect(await offsetThroughOutlines(resizeUniform(curvedStroke, 0.25), 0.2, false, "round", joinParts)).toBeNull();

    const curvedEdged = (await joinParts([
      text({ id: "a", x: 0, ...curvedBase, textEdge: { kind: "chamfer", size: 0.5 } }),
      text({ id: "b", x: 70 }),
    ]))!;
    expect(await offsetThroughOutlines(resizeUniform(curvedEdged, 0.5), 0.2, false, "round", joinParts)).toBeNull();
    expect(await offsetThroughOutlines({ ...curvedEdged, height: curvedEdged.height * 2 }, 0.2, false, "round", joinParts)).toBeNull();

    const curvedCable = (await joinParts([
      text({ id: "a", x: 0, ...curvedBase, textCable: { diameter: 4, grip: 1, play: 0.2 } }),
      text({ id: "b", x: 70 }),
    ]))!;
    expect(await offsetThroughOutlines(resizeUniform(curvedCable, 2), 0.2, false, "round", joinParts)).toBeNull();
  }, 60_000);
});
