import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { shapeToManifoldSolid } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-55: textOffsetAsFill guards textFlush.pocket and clamps height-clamped textEdge", () => {
  let runtime: Awaited<ReturnType<typeof manifoldModule>>;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    await loadTextFonts();
  }, 60_000);

  function text(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "t1",
      name: "Text",
      kind: "text",
      color: "#333333",
      x: 0,
      z: 0,
      elevation: 0,
      size: 30,
      width: 30,
      depth: 16,
      height: 4,
      rotation: 0,
      text: "HI",
      ...overrides,
    } as WorkplaneShape;
  }

  it("refuses a text with textFlush.pocket so offset goes through the 3D kernel", () => {
    const flushed = text({
      height: 4,
      textStroke: { align: "grow", width: 2, join: "round", cap: "flat" },
      textFlush: { depth: 1.2, height: 2, pocket: { grow: 0, join: "round" } },
    });
    expect(textOffsetAsFill(flushed, 0.2, false, "round")).toBeNull();
    expect(textOffsetAsFill(flushed, 0.2, true, "round")).toBeNull();
    // A flush layer without a pocket still offsets through textOffsetAsFill.
    const plainFlush = text({ height: 4, textFlush: { depth: 1.2, height: 2 } });
    expect(textOffsetAsFill(plainFlush, 0.2, false, "round")).not.toBeNull();
  });

  it("clamps height-clamped textEdge to the original built edge size so clearance is preserved", () => {
    const part = text({ height: 2, textEdge: { kind: "chamfer", size: 3 } });
    const grown = textOffsetAsFill(part, 0.5, false, "round");
    expect(grown).not.toBeNull();
    expect(grown!.textEdge?.size).toBe(2);

    const body = shapeToManifoldSolid(runtime, part, [])!;
    const cutter = shapeToManifoldSolid(runtime, grown!, [])!;
    const { min, max } = cutter.boundingBox();
    const block = runtime.Manifold.cube([max[0] - min[0] + 20, max[1] - min[1] + 20, max[2] - min[2] + 20], false)
      .translate([min[0] - 10, min[1] - 10, min[2] - 10]);
    const host = block.subtract(cutter);
    const room = body.minGap(host, 2);
    const overlap = body.intersect(host).volume();
    [body, cutter, block, host].forEach((s) => s.delete());

    expect(overlap).toBe(0);
    expect(room).toBeGreaterThan(0.49);

    // Side "both" clamps to height / 2 = 1.
    const both = text({ height: 2, textEdge: { kind: "chamfer", size: 3, side: "both" } });
    expect(textOffsetAsFill(both, 0.5, false, "round")?.textEdge?.size).toBe(1);

    // Unclamped edge stays unchanged.
    const normal = text({ height: 4, textEdge: { kind: "chamfer", size: 0.8 } });
    expect(textOffsetAsFill(normal, 0.5, false, "round")?.textEdge?.size).toBe(0.8);

    // Height below MIN_TEXT_EDGE cannot be represented as a clamped textEdge -> null.
    const tiny = text({ height: 0.04, textEdge: { kind: "chamfer", size: 1 } });
    expect(textOffsetAsFill(tiny, 0.5, false, "round")).toBeNull();
  });
});
