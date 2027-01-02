import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MESSAGES_SL } from "@/lib/messages.sl";

const root = join(__dirname, "..", "..");

describe("audit gp57-24: unambiguous odznači for untick in Slovenian", () => {
  it("uses odznači instead of ambiguous odkljukaj in Slovenian UI messages that mean untick", () => {
    expect(MESSAGES_SL["flexi.error.foldTwoParts"]).toContain("Odznači »Vsi členi enako dolgi«");
    expect(MESSAGES_SL["flexi.error.foldTwoParts"]).not.toMatch(/odkljuk/i);

    expect(MESSAGES_SL["lid.placeOnBoxHint"]).toContain("Za tiskanje odznači");
    expect(MESSAGES_SL["lid.placeOnBoxHint"]).not.toMatch(/odkljuk/i);

    expect(MESSAGES_SL["status.lidMadeOnBox"]).toContain("odznači »{option}«");
    expect(MESSAGES_SL["status.lidMadeOnBox"]).not.toMatch(/odkljuk/i);
  });

  it("uses odznači instead of ambiguous odkljukaj in Slovenian guide chapters and README where meaning untick", () => {
    const ch02 = readFileSync(join(root, "docs", "guide", "sl", "02-view-and-workplane.md"), "utf8");
    expect(ch02).toContain("odznači {{ui:workspace.customSnapGridParts}}");
    expect(ch02).not.toMatch(/odkljuk/i);

    const ch06 = readFileSync(join(root, "docs", "guide", "sl", "06-edges-and-hollowing.md"), "utf8");
    expect(ch06).toContain("Odznači, da škatla ostane, kjer je.");
    expect(ch06).toContain("znova odpri okno, odznači in klikni {{ui:lid.apply}}");
    expect(ch06).toContain("odznači {{ui:lid.preview}}");
    // Line 252 ("Tick {{ui:lid.flushBase}}") means tick, not untick.
    expect(ch06).toContain("odkljukaj {{ui:lid.flushBase}}");

    const readme = readFileSync(join(root, "README.sl.md"), "utf8");
    expect(readme).toContain("lahko odznačijo **Novi načrti na strežniku**");
    expect(readme).not.toMatch(/odkljuk/i);
  });
});
