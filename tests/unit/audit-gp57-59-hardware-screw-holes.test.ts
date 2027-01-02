import { describe, expect, it } from "vitest";
import { isScrewHoleSize, SCREW_HOLE_SIZE_ORDER } from "@/lib/screwHoleSizes";
import { withPdfGuides } from "../../scripts/pdf-guides/load.mjs";

type Row = { text?: string; kind?: string }[];

describe("audit gp57-59: hardware screw hole table matches supported sizes", () => {
  it("shows — instead of fabricated fallback dimensions for unsupported counterbore/countersink sizes", async () => {
    await withPdfGuides(async (collectGuide) => {
      for (const language of ["en", "de"] as const) {
        const hw = await collectGuide("hardware", language);
        const screwRows = hw.blocks[0].rows as Row[];
        expect(screwRows.map((row) => row[0].text)).toEqual(SCREW_HOLE_SIZE_ORDER);

        const bySize = new Map(screwRows.map((row) => [row[0].text, row]));
        // M3.5 has no ISO 4762 counterbore; M24 and M30 have no ISO 15065 countersink.
        expect(isScrewHoleSize("M3.5", "counterbore")).toBe(false);
        expect(bySize.get("M3.5")?.[2].text, `${language} M3.5 counterbore`).toBe("—");
        expect(bySize.get("M3.5")?.[3].text, `${language} M3.5 countersink`).toContain("90°");

        for (const large of ["M24", "M30"] as const) {
          expect(isScrewHoleSize(large, "countersink")).toBe(false);
          expect(bySize.get(large)?.[2].text, `${language} ${large} counterbore`).toContain("×");
          expect(bySize.get(large)?.[3].text, `${language} ${large} countersink`).toBe("—");
        }

        // Supported sizes keep both counterbore and countersink dimensions.
        expect(bySize.get("M3")?.[2].text).toContain("×");
        expect(bySize.get("M3")?.[3].text).toContain("90°");
      }
    }, { requireGuide: false });
  }, 60_000);
});
