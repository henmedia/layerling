import { describe, expect, it } from "vitest";
import { shellSolid } from "@/lib/cadShell";
import { cad } from "./helpers/taperedBodiesHarness";
import { twistedEllipse45, twistedEllipseTopRim } from "./helpers/taperedTwistsHarness";

/*
 * Edge treatments (fillet, chamfer) and shell on a 45° twisted ellipse loft.
 * Kept in its own file so it runs in parallel with cadTaperedTwists.e2e.ts and cadTaperedTwistsRound.e2e.ts.
 */

describe("twisted ellipse: edge treatments and shell", () => {
  it("takes a fillet on a twisted ellipse's rim", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.fillet(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a chamfer on a twisted ellipse's rim", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.chamfer(solid, twistedEllipseTopRim(solid), 1);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a fillet on a twisted ellipse's seams and rims", () => {
    const { solid } = twistedEllipse45();
    const treated = cad.fillet(solid, cad.getSubShapes(solid, "edge"), 0.5);
    expect(cad.isValid(treated)).toBe(true);
    expect(cad.getVolume(treated)).toBeLessThan(cad.getVolume(solid));
    expect(cad.getVolume(treated)).toBeGreaterThan(cad.getVolume(solid) * 0.9);
  }, 300_000);

  it("takes a shell on a twisted ellipse", () => {
    const { solid } = twistedEllipse45();
    const shelled = shellSolid(cad, solid, 1.5, "top");
    expect(cad.isValid(shelled)).toBe(true);
    expect(cad.getVolume(shelled)).toBeLessThan(cad.getVolume(solid) * 0.7);
  }, 300_000);
});
