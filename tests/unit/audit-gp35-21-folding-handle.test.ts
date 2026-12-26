import { describe, expect, it } from "vitest";
import {
  FOLDING_HANDLE_DEFAULTS,
  FOLDING_HANDLE_LIMITS,
  FOLDING_HANDLE_MIN_RING,
  foldingHandleMaxPin,
  foldingHandleMinThickness,
  foldingHandlePlan,
  normalizeFoldingHandleSettings,
} from "@/lib/foldingHandle";

describe("Audit gp35-21 (S4-C): folding handle keeps eye ring >= 1.2 mm at thin plates and high play", () => {
  it("raises thickness when thickness < minPin + 2*play + 2*MIN_RING", () => {
    const thinHighPlay = normalizeFoldingHandleSettings({ ...FOLDING_HANDLE_DEFAULTS, thickness: 4, play: 1, pin: 1.5 })!;
    expect(thinHighPlay.thickness).toBe(5.9);
    expect(thinHighPlay.pin).toBe(1.5);
    expect((thinHighPlay.thickness - thinHighPlay.pin - 2 * thinHighPlay.play) / 2).toBeCloseTo(FOLDING_HANDLE_MIN_RING, 6);

    const thinDefaultPlay = normalizeFoldingHandleSettings({ ...FOLDING_HANDLE_DEFAULTS, thickness: 4, play: 0.3 })!;
    expect(thinDefaultPlay.thickness).toBe(4.5);
    expect(thinDefaultPlay.pin).toBe(1.5);
    expect((thinDefaultPlay.thickness - thinDefaultPlay.pin - 2 * thinDefaultPlay.play) / 2).toBeCloseTo(FOLDING_HANDLE_MIN_RING, 6);
  });

  it("keeps eye ring >= FOLDING_HANDLE_MIN_RING across all thickness, play and pin combinations in range", () => {
    const plays = [0.1, 0.15, 0.25, 0.3, 0.332, 0.5, 0.75, 1];
    const thicknesses = [4, 4.1, 4.5, 5, 5.5, 6, 8, 12, 30];
    const pins = [1.5, 2, 4, 10, 20];
    for (const play of plays) {
      expect(foldingHandleMinThickness(play)).toBeGreaterThanOrEqual(FOLDING_HANDLE_LIMITS.thickness.min);
      for (const thickness of thicknesses) {
        for (const pin of pins) {
          const settings = normalizeFoldingHandleSettings({ ...FOLDING_HANDLE_DEFAULTS, thickness, play, pin })!;
          const ring = (settings.thickness - settings.pin - 2 * settings.play) / 2;
          expect(ring, `thickness=${thickness} play=${play} pin=${pin}`).toBeGreaterThanOrEqual(FOLDING_HANDLE_MIN_RING - 1e-9);
          expect(settings.pin).toBeLessThanOrEqual(foldingHandleMaxPin(settings.thickness, settings.play) + 1e-9);
          const plan = foldingHandlePlan(settings);
          for (const eye of plan.parts.filter((p) => p.kind === "tube")) {
            expect(eye.wall!).toBeGreaterThanOrEqual(FOLDING_HANDLE_MIN_RING - 1e-9);
          }
        }
      }
    }
  });

  it("leaves already valid folding handle settings untouched", () => {
    const valid = { ...FOLDING_HANDLE_DEFAULTS, thickness: 8, pin: 4, play: 0.3 };
    expect(normalizeFoldingHandleSettings(valid)).toEqual(valid);
    const thick = { ...FOLDING_HANDLE_DEFAULTS, thickness: 6, pin: 2.5, play: 0.5 };
    expect(normalizeFoldingHandleSettings(thick)).toEqual(thick);
  });
});
