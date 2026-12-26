import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { offsetThroughOutlines, type JoinParts } from "@/lib/outlineOffset";
import { textOffsetAsFill } from "@/lib/textFillChoice";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

describe("Audit gp35-86: growing an unbridged text with textLogo does not fabricate a bridge", () => {
  let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;

  beforeAll(async () => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
    runtime = await getManifoldRuntime();
    await loadTextFonts();
  }, 60_000);

  const joinParts: JoinParts = async (parts) => (await buildGroupedShapeFromSelection(parts, 500_000)).group;

  function textWithLogo(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
    return {
      id: "logo-text",
      name: "Text",
      kind: "text",
      color: "#cf101b",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 50,
      depth: 16,
      size: 50,
      height: 4,
      text: "HI",
      textLogo: {
        rings: [[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]],
        size: 12,
        place: "left",
        draw: "with",
      },
      ...overrides,
    } as WorkplaneShape;
  }

  it("refuses growing unbridged textLogo in textOffsetAsFill so offsetThroughOutlines keeps the 3 mm gap open", async () => {
    const shape = textWithLogo();
    const before = shapeToManifoldSolid(runtime, shape, [])!;
    const beforePieces = before.decompose();
    const beforeCount = beforePieces.length;
    beforePieces.forEach((p) => p.delete());
    // Logo + H + I are separate islands with a 3 mm gap between logo and letters.
    expect(beforeCount).toBeGreaterThanOrEqual(3);

    // Growing by 0.3 mm must NOT switch on textLogoBridge across the 3 mm gap.
    expect(textOffsetAsFill(shape, 0.3, false, "round")).toBeNull();

    const grown = await offsetThroughOutlines(shape, 0.3, false, "round", joinParts, false, false, async () => {
      throw new Error("no cad in unit test");
    });
    expect(grown).not.toBeNull();
    const after = shapeToManifoldSolid(runtime, grown!, [])!;
    const afterPieces = after.decompose();
    const afterCount = afterPieces.length;
    afterPieces.forEach((p) => p.delete());
    // With 0.3 mm grow, the 3 mm gap shrinks to ~2.4 mm: logo remains disconnected from letters.
    expect(afterCount).toBeGreaterThanOrEqual(3);
    // And the grown body still provides >= 0.29 mm clearance around the original.
    const { min, max } = after.boundingBox();
    const box = runtime.Manifold.cube([max[0] - min[0] + 20, max[1] - min[1] + 20, max[2] - min[2] + 20], false)
      .translate([min[0] - 10, min[1] - 10, min[2] - 10]);
    const outside = box.subtract(after);
    const clearance = before.minGap(outside, 1);
    [before, after, box, outside].forEach((s) => s.delete());
    expect(clearance).toBeGreaterThan(0.28);
  }, 60_000);

  it("still allows shrinking, logo-only, letters-only, and already-bridged textLogo through textOffsetAsFill", () => {
    // Shrinking does not turn on a bridge.
    expect(textOffsetAsFill(textWithLogo(), 0.2, true, "round")).not.toBeNull();
    // Already-bridged base layer keeps its bridge and grows cleanly.
    const bridged = textWithLogo({ textStroke: { align: "grow", width: 1, join: "round", cap: "flat" } });
    expect(textOffsetAsFill(bridged, 0.3, false, "round")).not.toBeNull();
    // Logo-only and letters-only never add a bridge.
    const logoOnly = textWithLogo({ textLogo: { ...textWithLogo().textLogo!, draw: "only" } });
    const lettersOnly = textWithLogo({ textLogo: { ...textWithLogo().textLogo!, draw: "without" } });
    expect(textOffsetAsFill(logoOnly, 0.3, false, "round")).not.toBeNull();
    expect(textOffsetAsFill(lettersOnly, 0.3, false, "round")).not.toBeNull();
  });
});
