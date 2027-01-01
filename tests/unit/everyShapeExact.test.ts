import { describe, expect, it } from "vitest";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { stepSourceForShape } from "@/lib/stepExport";
import { loadTextFonts } from "@/lib/textFonts";
import type { ShapeKind } from "@/types/layerling";

/*
 * Every shape in the library comes in as an exact CAD body, so the STEP export, a hole, Hollow and the edge tools take
 * it as they take a box (Stefan, 18.12.2026: a shape that does not should have stood out when it was merged). A new
 * shape without its exact body fails here; the few below are known and waiting for theirs.
 */
const WAITING_FOR_AN_EXACT_BODY: ReadonlySet<ShapeKind> = new Set<ShapeKind>([
  // None now: picture frame, model house parts, patties and the SKÅDIS hook got theirs from their module's author (19.12.2026).
]);

/**
 * Shapes that are no body to export: the ruler measures, a scribble and a sketch are drawn freely. And a lithophane:
 * it is a photo's relief of a hundred thousand points, a mesh by nature (its stand and its frame are exact).
 */
const NO_EXACT_BODY_BY_NATURE: ReadonlySet<ShapeKind> = new Set<ShapeKind>(["ruler", "scribble", "sketch", "lithophane"]);

/**
 * Shapes the STEP export builds by a way of their own, before it asks for their source: a hinge as its two parts
 * (stepExport.ts, hingeWorldParts), a text from its letters' outlines.
 */
const EXACT_BY_A_WAY_OF_THEIR_OWN: ReadonlySet<ShapeKind> = new Set<ShapeKind>(["hinge", "text"]);

describe("every shape in the library is an exact CAD body", () => {
  it("has a way into the STEP export, unless it is listed as waiting", async () => {
    // A panel scale's numbers are letters: like in the editor the fonts are there, without them it is not written exactly.
    await loadTextFonts();
    const missing: string[] = [];
    const nowExact: string[] = [];
    for (const asset of toolbarShapeAssets) {
      const shape = makeShapeFromAsset(asset);
      const source = stepSourceForShape(shape);
      const known = WAITING_FOR_AN_EXACT_BODY.has(shape.kind) || NO_EXACT_BODY_BY_NATURE.has(shape.kind) || EXACT_BY_A_WAY_OF_THEIR_OWN.has(shape.kind);
      if (source === "unsupported" && !known) missing.push(`${asset.id} (${shape.kind})`);
      if (source !== "unsupported" && WAITING_FOR_AN_EXACT_BODY.has(shape.kind)) nowExact.push(shape.kind);
    }
    expect(missing, "these shapes have no exact body: build one (see modelPartSolid.ts, enclosureSolid.ts)").toEqual([]);
    expect(nowExact, "these shapes are exact now: take them off the waiting list").toEqual([]);
  });
});
