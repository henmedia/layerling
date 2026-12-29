import { describe, expect, it } from "vitest";
import type { ShapeHandle } from "occt-wasm";
import { asDesignedRound, cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { offsetSolid, shellSolid } from "@/lib/cadShell";
import { cad, head, headBody, HEAD_STYLES, sectionVolume } from "./helpers/cadHeadHarness";

/*
 * The blank head (Discussion #2744) as an exact body: volume, bounds, mesh parity, oval/round hollow and offset.
 * All-style hollow tests live in cadHeadHollow.e2e.ts so CI runs them in parallel.
 */

describe("the blank head as an exact body", () => {
  it.each(HEAD_STYLES)("has the volume of its turned section and matches its display mesh, round and oval (%s)", (label, extra) => {
    const source = head(extra);
    const { solid, expected } = headBody(source);
    expect(cad.getVolume(solid) / sectionVolume(source), label).toBeCloseTo(1, 3);
    expect(cadProfileSolidMismatch(cad, solid, expected), label).toBeNull();
    const round = head({ ...extra, depth: 150 });
    const roundBody = headBody(round);
    expect(cadProfileSolidMismatch(cad, roundBody.solid, roundBody.expected), `round ${label}`).toBeNull();
  });

  it("stands from the bottom to its height and is as wide and long as asked", () => {
    const { solid } = headBody(head());
    const box = cad.getBoundingBox(solid);
    // The kernel's box of a loft through ellipses is a few hundredths of a millimetre loose.
    expect(box.ymin).toBeCloseTo(0, 1);
    expect(box.ymax).toBeCloseTo(230, 1);
    expect(box.xmax - box.xmin).toBeCloseTo(150, 1);
    expect(box.zmax - box.zmin).toBeCloseTo(190, 1);
  });

  it("also hollows as an oval, which is a loft through ellipses", () => {
    const { solid } = headBody(head());
    const shelled = shellSolid(cad, solid, 3, "bottom");
    expect(shelled).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle)).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.2);
  });

  it("also offsets as an oval, which is a loft through ellipses", () => {
    const { solid } = headBody(head());
    const inner = offsetSolid(cad, solid, 3, true);
    expect(cad.isValid(inner)).toBe(true);
    expect(cad.getVolume(inner)).toBeLessThan(cad.getVolume(solid));
  });

  it("hollows as a round head too, which is turned", () => {
    const { solid } = headBody(head({ depth: 150 }));
    const shelled = shellSolid(cad, solid, 3, "bottom");
    expect(shelled).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle)).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.2);
  });

  it("offsets as a round head too, which is turned", () => {
    const { solid } = headBody(head({ depth: 150 }));
    const inner = offsetSolid(cad, solid, 3, true);
    expect(cad.isValid(inner)).toBe(true);
    expect(cad.getVolume(inner)).toBeLessThan(cad.getVolume(solid));
  });

  it("is a body for STEP too when drawn with few sides, as a designed round one", () => {
    for (const depth of [150, 190]) {
      const profile = cadModifierProfileForShape(asDesignedRound(head({ depth, sides: 12 })), { designedRound: true });
      expect(profile, `depth ${depth}`).not.toBeNull();
    }
  });
});
