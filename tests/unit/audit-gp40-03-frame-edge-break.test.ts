import { describe, expect, it } from "vitest";
import { pictureFrameAcrossSamples, pictureFrameEdgeBreakClampBreaks, pictureFrameFaceHeight } from "@/lib/pictureFrame/frameGeometry";
import { normalizePictureFrameSettings, pictureFrameDims, type PictureFrameProfile } from "@/lib/pictureFrame/frameSettings";

const PROFILES: PictureFrameProfile[] = ["flat", "bevel", "rising", "cove", "bead", "ogee", "steps", "astragal", "channel"];

describe("Audit gp40-03: clamped edgeBreak kink points in pictureFrame", () => {
  it("adds exact floor-clamp kinks when edgeBreak reaches the rabbet floor", () => {
    for (const profile of ["flat", "bevel", "rising", "steps"] as const) {
      const s = normalizePictureFrameSettings({
        outline: "rect",
        profile,
        profileWidth: 10,
        profileHeight: 5,
        edgeBreak: 3,
        glass: "none",
        artThickness: 0,
        backerThickness: 1.2,
      });
      const d = pictureFrameDims(s);
      const floor = d.rabbet + 0.4;
      const kinks = pictureFrameEdgeBreakClampBreaks(s, d);
      expect(kinks.length, profile).toBeGreaterThan(0);
      const ts = pictureFrameAcrossSamples(s, d);
      for (const t of kinks) {
        expect(ts.some((sample) => Math.abs(sample - t) < 1e-8), `${profile} includes kink ${t}`).toBe(true);
        expect(pictureFrameFaceHeight(s, d, t, d.faceWidth)).toBeCloseTo(floor, 8);
      }
    }
  });

  it("returns no extra breaks on normal frames where edgeBreak does not hit the floor", () => {
    for (const profile of PROFILES) {
      const defaults = normalizePictureFrameSettings({ profile });
      expect(pictureFrameEdgeBreakClampBreaks(defaults, pictureFrameDims(defaults)), `${profile} default`).toEqual([]);

      const taller = normalizePictureFrameSettings({ profile, profileWidth: 24, profileHeight: 16, edgeBreak: 1.5 });
      expect(pictureFrameEdgeBreakClampBreaks(taller, pictureFrameDims(taller)), `${profile} tall`).toEqual([]);
    }
  });
});
