import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { LID_DEFAULTS, lidForSolid, normalizeLidOptions } from "@/lib/lidTool";

type Solid = { delete?: () => void };

describe("Audit gp5-28: cornerScrews with twoCorners on a turned box", () => {
  it("places twoCorners cornerScrews along the box's front side, matching magnets", async () => {
    const kernel = await Module();
    kernel.setup();
    const created: Solid[] = [];
    const keep = <T extends Solid>(value: T) => (created.push(value), value);
    try {
      const outer = keep(kernel.Manifold.cube([60, 30, 40], true).translate([0, 15, 0]));
      const inner = keep(kernel.Manifold.cube([56, 30, 36], true).translate([0, 17, 0]));
      const box = keep(outer.subtract(inner).rotate([0, 40, 0]));

      const mag = lidForSolid(kernel, box, normalizeLidOptions({ ...LID_DEFAULTS, type: "plug", thickness: 3, magnets: true, twoCorners: true }));
      const scr = lidForSolid(kernel, box, normalizeLidOptions({ ...LID_DEFAULTS, type: "plug", thickness: 3, cornerScrews: true, twoCorners: true }));
      if ("error" in mag) throw new Error(JSON.stringify(mag.error));
      if ("error" in scr) throw new Error(JSON.stringify(scr.error));
      created.push(mag.lid, scr.lid);
      if (mag.magnets?.posts) created.push(mag.magnets.posts);
      if (scr.magnets?.posts) created.push(scr.magnets.posts);

      const mPockets = mag.magnets!.pockets;
      const sPockets = scr.magnets!.pockets;
      expect(mPockets).toHaveLength(2);
      expect(sPockets).toHaveLength(2);
      // Both should span the long (60 mm) front side, not the short (40 mm) side.
      const mSpan = Math.hypot(mPockets[1].x - mPockets[0].x, mPockets[1].z - mPockets[0].z);
      const sSpan = Math.hypot(sPockets[1].x - sPockets[0].x, sPockets[1].z - sPockets[0].z);
      expect(mSpan).toBeGreaterThan(45);
      expect(sSpan).toBeGreaterThan(45);
    } finally {
      Array.from(new Set(created)).forEach((v) => v?.delete?.());
    }
  });
});
