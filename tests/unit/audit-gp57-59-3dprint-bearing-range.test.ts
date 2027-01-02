import { describe, expect, it } from "vitest";
import { MAX_BEARING_CLEARANCE, MIN_BEARING_CLEARANCE } from "@/lib/bearingGeometry";
import { withPdfGuides } from "../../scripts/pdf-guides/load.mjs";

type Row = { text?: string; kind?: string }[];

describe("audit gp57-59: 3D print clearances table shows live bearing clearance range", () => {
  it("reports MIN_BEARING_CLEARANCE to MAX_BEARING_CLEARANCE instead of a blank dash", async () => {
    await withPdfGuides(async (collectGuide) => {
      const en = await collectGuide("3dprint", "en");
      const de = await collectGuide("3dprint", "de");

      const enBearing = (en.blocks[0].rows as Row[])[2];
      const deBearing = (de.blocks[0].rows as Row[])[2];

      expect(enBearing[0].text).toBe("Bearing");
      expect(enBearing[2].text).toBe(`${MIN_BEARING_CLEARANCE} – ${MAX_BEARING_CLEARANCE} mm`);
      expect(deBearing[0].text).toBe("Lager");
      expect(deBearing[2].text).toBe("0,05 – 2 mm");
    }, { requireGuide: false });
  }, 60_000);
});
