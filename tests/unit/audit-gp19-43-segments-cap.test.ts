import { describe, expect, it } from "vitest";
import { buildVase } from "@/lib/vase/vase-geometry.mjs";

const MAX_SEGMENTS = 2400;

describe("Audit gp19-43: keep aligned vase segments within MAX_SEGMENTS", () => {
  it("caps coprime two-section alignments at or below MAX_SEGMENTS while keeping exact alignment", () => {
    const cases = [
      {
        name: "lamellen53-vieleck11-fein",
        align: 4 * 53 * 11, // 2332
        params: {
          body: "hohl",
          section: "welle",
          sectionWaveStyle: "lamellen",
          sectionWaves: 53,
          section2: "vieleck",
          section2Sides: 11,
          diameter: 200,
          height: 300,
          quality: "fein",
          vaseV2: true as const,
        },
      },
      {
        name: "lamellen79-vieleck7-standard",
        align: 4 * 79 * 7, // 2212
        params: {
          body: "hohl",
          section: "welle",
          sectionWaveStyle: "lamellen",
          sectionWaves: 79,
          section2: "vieleck",
          section2Sides: 7,
          diameter: 200,
          height: 300,
          quality: "standard",
          vaseV2: true as const,
        },
      },
    ];
    for (const c of cases) {
      const t0 = performance.now();
      const mesh = buildVase(c.params, { positions: false });
      const ms = Math.round(performance.now() - t0);
      expect(mesh.grid.segments, `${c.name} <= MAX_SEGMENTS`).toBeLessThanOrEqual(MAX_SEGMENTS);
      expect(mesh.grid.segments % c.align, `${c.name} aligned`).toBe(0);
      console.log(`AUDIT 19-43 SEGMENTS ${c.name}: segments=${mesh.grid.segments} rows=${mesh.grid.rows} tris=${mesh.triangleCount} ms=${ms}`);
    }

    // Legacy vases without vaseV2 keep the original segment count so saved designs stay byte-identical.
    const legacy = buildVase({
      body: "hohl",
      section: "welle",
      sectionWaveStyle: "lamellen",
      sectionWaves: 80,
      diameter: 120,
      height: 140,
      quality: "standard",
    }, { positions: false });
    expect(legacy.grid.segments).toBe(2560);
    const v2 = buildVase({
      body: "hohl",
      section: "welle",
      sectionWaveStyle: "lamellen",
      sectionWaves: 80,
      diameter: 120,
      height: 140,
      quality: "standard",
      vaseV2: true,
    }, { positions: false });
    expect(v2.grid.segments).toBe(2240);
  });
});
