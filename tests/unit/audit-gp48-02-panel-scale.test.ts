import { describe, expect, it } from "vitest";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { panelScaleLayout, type Point2D } from "@/lib/panelScale";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { textFontsLoaded } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

function polyDistance2D(a: readonly Point2D[], b: readonly Point2D[]): number {
  const axes: Point2D[] = [];
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const ex = q.x - p.x, ez = q.z - p.z;
      const len = Math.hypot(ex, ez);
      if (len > 1e-9) axes.push({ x: -ez / len, z: ex / len });
    }
  }
  let maxSep = -Infinity;
  for (const ax of axes) {
    let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
    for (const p of a) { const v = p.x * ax.x + p.z * ax.z; minA = Math.min(minA, v); maxA = Math.max(maxA, v); }
    for (const p of b) { const v = p.x * ax.x + p.z * ax.z; minB = Math.min(minB, v); maxB = Math.max(maxB, v); }
    const sep = Math.max(minB - maxA, minA - maxB);
    if (sep > maxSep) maxSep = sep;
  }
  return maxSep;
}

describe("GP48-02 panelScale near-360° labels and end-tick separation", () => {
  it("keeps well-spaced labels on near-360° dials instead of collapsing to a single label", () => {
    for (const angle of [345, 350, 355, 358, 359]) {
      const layout = panelScaleLayout({
        panelScaleType: "dial",
        panelScaleDiameter: 24,
        panelScaleAngle: angle,
        panelScaleFrom: 0,
        panelScaleTo: 12,
        panelScaleSteps: 12,
        panelScaleTextSize: 4.5,
      });
      expect(layout.labels.length, `angle=${angle}`).toBeGreaterThanOrEqual(6);
      // Verify no pair of kept labels overlaps.
      for (let i = 0; i < layout.labels.length; i += 1) {
        const a = layout.labels[i];
        for (let j = i + 1; j < layout.labels.length; j += 1) {
          const b = layout.labels[j];
          const sepX = Math.max((b.cx - b.width / 2) - (a.cx + a.width / 2), (a.cx - a.width / 2) - (b.cx + b.width / 2));
          const sepZ = Math.max((b.cz - b.height / 2) - (a.cz + a.height / 2), (a.cz - a.height / 2) - (b.cz + b.height / 2));
          expect(Math.max(sepX, sepZ)).toBeGreaterThan(0);
        }
      }
    }

    // Even a crowded 350° dial with wide negative labels keeps multiple labels instead of 1.
    const crowded = panelScaleLayout({
      panelScaleType: "dial",
      panelScaleDiameter: 16,
      panelScaleAngle: 350,
      panelScaleFrom: -100,
      panelScaleTo: 100,
      panelScaleSteps: 10,
      panelScaleTextSize: 6,
    });
    expect(crowded.labels.length).toBeGreaterThanOrEqual(3);
  });

  it("never produces overlapping ticks at 340°..360° (with or without arc, narrow or wide ticks)", () => {
    const configs = [
      { panelScaleAngle: 340, panelScaleDiameter: 24, panelScaleSteps: 10, panelScaleTickWidth: 5, panelScaleArc: false },
      { panelScaleAngle: 355, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: false },
      { panelScaleAngle: 358, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: false },
      { panelScaleAngle: 358, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: true },
      { panelScaleAngle: 359, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: false },
      { panelScaleAngle: 359.5, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: true },
      { panelScaleAngle: 360, panelScaleDiameter: 24, panelScaleSteps: 12, panelScaleTickWidth: 0.8, panelScaleArc: false },
    ];
    for (const cfg of configs) {
      const layout = panelScaleLayout({ panelScaleType: "dial", panelScaleMinor: 1, ...cfg });
      for (let i = 0; i < layout.ticks.length; i += 1) {
        for (let j = i + 1; j < layout.ticks.length; j += 1) {
          expect(polyDistance2D(layout.ticks[i].corners, layout.ticks[j].corners), `angle=${cfg.panelScaleAngle} ticks ${i},${j}`).toBeGreaterThan(0);
        }
      }
    }
    // 358° and 359° report crowdedTicks because the closing tick had to be omitted.
    expect(panelScaleLayout({ panelScaleType: "dial", panelScaleDiameter: 24, panelScaleAngle: 359, panelScaleSteps: 12 }).warnings).toContain("crowdedTicks");
    // Ordinary 270° and 360° dials remain completely unchanged.
    expect(panelScaleLayout({ panelScaleType: "dial", panelScaleDiameter: 24, panelScaleAngle: 270, panelScaleSteps: 10 }).ticks).toHaveLength(21);
    expect(panelScaleLayout({ panelScaleType: "dial", panelScaleDiameter: 24, panelScaleAngle: 360, panelScaleSteps: 12 }).ticks).toHaveLength(24);
  });

  it("refuses exact CAD enclosure when a numbered panel scale is requested before fonts load", () => {
    // Unit environment starts with textFontsLoaded() === false unless explicitly loaded.
    expect(textFontsLoaded()).toBe(false);
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "panelScale")!;
    const numbered = makeShapeFromAsset(asset) as WorkplaneShape;
    expect(cadModifierEnclosureForShape(numbered)).toBeNull();
    const unnumbered = { ...makeShapeFromAsset(asset), panelScaleNumbers: "none" } as WorkplaneShape;
    expect(cadModifierEnclosureForShape(unnumbered)).not.toBeNull();
  });
});
