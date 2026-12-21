import { describe, expect, it } from "vitest";
import { brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleFromSize, brailleSizedPatch } from "@/lib/brailleResize";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp25-07:
 * 1) Empty / whitespace / unsupported-only text with braillePlate=true builds only the flat plate of height
 *    braillePlateThickness (2.0 mm), yet brailleLayout added brailleDotHeight (2.5 mm), causing mirrorY / 180-deg
 *    flips to float 0.5 mm above y=0 and height resize to subtract a nonexistent dome height.
 * 2) Centering dots with round3(d.u - shiftU) introduced asymmetric 0.0005 mm drift on odd 0.001 mm spacings
 *    (e.g. brailleDotSpacing=2.501, brailleMargin=0), pushing the right-column dome 0.0005 mm past gridWidth/2.
 */

function makeBraille(fields: BrailleFields, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return { ...base, width: size.width, depth: size.depth, height: size.height, size: Math.max(size.width, size.depth), ...extra };
}

describe("Audit gp25-07: dot-less plate height and symmetric dot centring", () => {
  it.each(["", "   ", "äöü€", "\n\n"])("reports plateThickness as height when braillePlate is on and text %j produces 0 dots", (brailleText) => {
    const layout = brailleLayout({ brailleText, braillePlate: true, braillePlateThickness: 2.0, brailleDotHeight: 0.5 });
    expect(layout.dots).toHaveLength(0);
    expect(layout.height).toBeCloseTo(2.0, 6);

    // Resizing height on a dot-less plate sets plate thickness directly without subtracting nonexistent dot height.
    const resized = brailleFromSize({ brailleText, braillePlate: true, braillePlateThickness: 2.0 }, { height: 3.5 });
    expect(resized.braillePlateThickness).toBeCloseTo(3.5, 6);
    const patched = brailleSizedPatch(makeBraille({ brailleText, braillePlate: true }), { height: 3.5 });
    expect(patched.height).toBeCloseTo(3.5, 6);

    // Mirroring in Y keeps the 2.0 mm plate resting on y = 0 instead of floating at y = [0.5, 2.5].
    const mirrored = makeBraille({ brailleText, braillePlate: true }, { mirrorY: true, elevation: 0 });
    const mesh = meshForShape(mirrored);
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of mesh.vertices) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    expect(minY).toBeCloseTo(0, 4);
    expect(maxY).toBeCloseTo(2.0, 4);
  });

  it("keeps centred dots symmetric and inside gridWidth/gridDepth on odd-thousandth spacings at margin 0", () => {
    const layout = brailleLayout({ brailleText: "y", brailleMargin: 0, brailleDotSpacing: 2.501, braillePlate: true });
    const xs = layout.dots.map((d) => d.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    expect(minX + maxX).toBeCloseTo(0, 6);
    expect(maxX + layout.dotOuterRadius).toBeLessThanOrEqual(layout.width / 2 + 1e-6);
    expect(minX - layout.dotOuterRadius).toBeGreaterThanOrEqual(-layout.width / 2 - 1e-6);
  });

  it("keeps non-empty ISO braille layout and dot coordinates unchanged", () => {
    const layout = brailleLayout({ brailleText: "Braille" });
    expect(layout.width).toBe(52);
    expect(layout.depth).toBe(12.5);
    expect(layout.height).toBe(2.5);
    expect(layout.dots).toHaveLength(18);
    expect(layout.dots[0]).toEqual({ x: -19.75, z: 2.5 });
  });
});
