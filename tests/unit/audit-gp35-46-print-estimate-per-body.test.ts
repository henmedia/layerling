import { describe, expect, it } from "vitest";
import { exportSolidVolume } from "@/lib/editorBooleans";
import { printEstimateWithInfill, printedVolume } from "@/lib/printEstimate";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function box(id: string, x: number, z: number, width: number, depth: number, height: number): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z }),
    id,
    name: id,
    width,
    depth,
    height,
    size: Math.max(width, depth),
  } as WorkplaneShape);
}

describe("Audit gp35-46: per-body skin clamping in printed volume estimate", () => {
  it("clamps skin per body so thin sheets do not steal infill from a thick block", async () => {
    const cube = box("cube", 0, 0, 50, 50, 40);
    const sheets = Array.from({ length: 6 }, (_, i) => box(`sheet-${i}`, 60 + (i % 3) * 40, Math.floor(i / 3) * 40, 30, 30, 0.4));
    const volume = await exportSolidVolume([cube, ...sheets]);
    expect(volume.bodies).toBe(7);
    expect((volume as { parts?: unknown[] }).parts).toHaveLength(7);

    const estimate = printEstimateWithInfill(
      volume.volumeMm3,
      { sideMm2: volume.sideMm2, flatMm2: volume.flatMm2 },
      "pla",
      15,
      2,
      (volume as { parts?: Array<{ volumeMm3: number; sideMm2: number; flatMm2: number }> }).parts,
    );
    // Cube (50x50x40): vol=100000, side=8000, flat=5000 => skin=8000*0.84+5000*0.84=10920, printed=10920+0.15*89080=24282? Wait: flat uses max(0.84, 0.8)=0.84!
    // Each sheet (30x30x0.4): vol=360, skin clamped to 360. Six sheets = 2160.
    // Total exact per-body printed volume = 24282 + 2160 = 26442? Let's compare directly against sum of per-body printedVolume!
    const cubeVol = await exportSolidVolume([cube]);
    const sheetVol = await exportSolidVolume([sheets[0]]);
    const expectedPrinted = printedVolume(cubeVol.volumeMm3, cubeVol, 15, 2) + 6 * printedVolume(sheetVol.volumeMm3, sheetVol, 15, 2);
    expect(estimate.printed.volumeMm3).toBeCloseTo(expectedPrinted, 4);
    // Summed-before-clamp inflated the estimate by >5,000 mm³.
    const summed = printedVolume(volume.volumeMm3, volume, 15, 2);
    expect(summed - estimate.printed.volumeMm3).toBeGreaterThan(5000);
    expect(estimate.solid.volumeMm3).toBeCloseTo(volume.volumeMm3, 4);
  });

  it("matches single-body printedVolume exactly", async () => {
    const cube = box("single", 0, 0, 20, 20, 20);
    const volume = await exportSolidVolume([cube]);
    const withParts = printEstimateWithInfill(
      volume.volumeMm3,
      volume,
      "pla",
      15,
      2,
      (volume as { parts?: Array<{ volumeMm3: number; sideMm2: number; flatMm2: number }> }).parts,
    );
    const withoutParts = printEstimateWithInfill(volume.volumeMm3, volume, "pla", 15, 2);
    expect(withParts.printed.volumeMm3).toBe(withoutParts.printed.volumeMm3);
    expect(withParts.printed.grams).toBe(withoutParts.printed.grams);
  });
});
