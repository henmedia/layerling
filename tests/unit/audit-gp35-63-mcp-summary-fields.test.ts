import { describe, expect, it } from "vitest";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp35-63: LayerlingMcpShapeSummary must emit sketchOperation, revolveSmoothness, cylinderWrap,
 * textCable, and textFlush when set, and omit them on plain shapes so MCP answers stay small.
 */
describe("Audit gp35-63: optional MCP shape summary fields", () => {
  const baseBox = canonicalizeShape({
    id: "box-1",
    kind: "box",
    name: "Box",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    rotation: 0,
    color: "#cc8844",
  } as WorkplaneShape);

  it("omits the optional fields on a plain shape", () => {
    const summary = mcpShapeSummary(baseBox);
    expect("sketchOperation" in summary).toBe(false);
    expect("revolveSmoothness" in summary).toBe(false);
    expect("cylinderWrap" in summary).toBe(false);
    expect("textCable" in summary).toBe(false);
    expect("textFlush" in summary).toBe(false);
  });

  it("emits sketchOperation and revolveSmoothness when set on a sketch body", () => {
    const revolved = {
      ...baseBox,
      id: "rev-1",
      sketchOperation: "revolve" as const,
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 32, quality: 24, smoothness: "extraFine" as const },
    };
    const summary = mcpShapeSummary(revolved);
    expect(summary.sketchOperation).toBe("revolve");
    expect(summary.revolveSmoothness).toBe("extraFine");

    const plainRevolved = {
      ...baseBox,
      id: "rev-2",
      sketchOperation: "revolve" as const,
      sketchRevolve: { startAngle: 0, sweepAngle: 360, sides: 32, quality: 24 },
    };
    const plainSummary = mcpShapeSummary(plainRevolved);
    expect(plainSummary.sketchOperation).toBe("revolve");
    expect("revolveSmoothness" in plainSummary).toBe(false);
  });

  it("emits cylinderWrap when set", () => {
    const wrapped = {
      ...baseBox,
      id: "wrap-1",
      cylinderWrap: { diameter: 60, inward: true, fullCircle: false },
    };
    const summary = mcpShapeSummary(wrapped);
    expect(summary.cylinderWrap).toEqual({ diameter: 60, inward: true, fullCircle: false });
  });

  it("emits textCable and textFlush on name tags and icon tags", () => {
    const nameTag = {
      ...baseBox,
      id: "tag-1",
      kind: "text" as const,
      text: "USB",
      textCable: { diameter: 5, grip: 0.6, play: 0.2 },
      textFlush: { depth: 0.8, height: 3, pocket: { grow: 1.5 } },
    };
    const tagSummary = mcpShapeSummary(nameTag);
    expect(tagSummary.textCable).toEqual({ diameter: 5, grip: 0.6, play: 0.2 });
    expect(tagSummary.textFlush).toEqual({ depth: 0.8, height: 3, pocket: { grow: 1.5 } });

    const iconLayer = {
      ...baseBox,
      id: "icon-1",
      sketchOperation: "extrude" as const,
      sketchProfile: {
        points: [],
        segments: [],
        flush: { depth: 0.6, height: 2.5 },
      },
    };
    const iconSummary = mcpShapeSummary(iconLayer);
    expect(iconSummary.sketchOperation).toBe("extrude");
    expect(iconSummary.textFlush).toEqual({ depth: 0.6, height: 2.5 });
  });
});
