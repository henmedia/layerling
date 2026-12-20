import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ensureLanguageLoaded, setLanguage } from "@/lib/i18n";
import { formatLengthWithUnit } from "@/lib/measurementUnits";
import { MESSAGES_DA } from "@/lib/messages.da";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_ES } from "@/lib/messages.es";
import { MESSAGES_FI } from "@/lib/messages.fi";
import { MESSAGES_IT } from "@/lib/messages.it";
import { MESSAGES_PL } from "@/lib/messages.pl";
import { MESSAGES_PT_BR } from "@/lib/messages.pt-br";
import { MESSAGES_PT_PT } from "@/lib/messages.pt-pt";
import { MESSAGES_RO } from "@/lib/messages.ro";
import { MESSAGES_SL } from "@/lib/messages.sl";
import { MESSAGES_SV } from "@/lib/messages.sv";
import { MESSAGES_TR } from "@/lib/messages.tr";

const GUIDE_ROOT = resolve(__dirname, "../../docs/guide");

describe("audit gp19-18: decimal commas in comma-decimal messages and guides", () => {
  it("formats decimal inches with a comma under German locale and matches workspace.inchFormatDecimal", async () => {
    await ensureLanguageLoaded("de");
    await setLanguage("de", false);
    try {
      expect(
        formatLengthWithUnit(41.275, { units: "Imperial", scale: "1:1 (inches)", accuracy: 3, inchFormat: "decimal" }),
      ).toBe("1,625 in");
    } finally {
      await setLanguage("en", false);
    }

    for (const [lang, catalogue] of [
      ["da", MESSAGES_DA],
      ["de", MESSAGES_DE],
      ["es", MESSAGES_ES],
      ["fi", MESSAGES_FI],
      ["it", MESSAGES_IT],
      ["pl", MESSAGES_PL],
      ["pt-br", MESSAGES_PT_BR],
      ["pt-pt", MESSAGES_PT_PT],
      ["ro", MESSAGES_RO],
      ["sl", MESSAGES_SL],
      ["sv", MESSAGES_SV],
      ["tr", MESSAGES_TR],
    ] as const) {
      expect(catalogue["workspace.inchFormatDecimal"], `${lang}:workspace.inchFormatDecimal`).toContain("(1,625)");
    }
  });

  it("uses decimal commas in Finnish and Turkish measurement messages", () => {
    for (const key of [
      "tagBack.sizeHint",
      "nameTag.flushDepthHint",
      "qrCode.moduleSmall",
      "qrCode.tooDeep",
      "vaseCheck.watertightVaseMode",
      "vaseCheck.floorLamp",
      "vaseCheck.slitsKept",
      "prop.cornerReliefDiameterHint",
      "prop.portPresetHint",
      "prop.portClearanceHint",
      "sbcBoard.clearanceHint",
      "fan.clearanceHint",
      "foldingHandle.playHint",
      "export.estimateHint",
      "split.lipNoRoom",
      "split.dowelFilament",
      "split.dowelFilamentHint",
      "status.splitFilamentOne",
      "status.splitFilamentMany",
      "inspector.boltSplitFilament",
      "inspector.boltSplitFilamentHint",
      "status.boltSplitFilament",
      "status.boltSplitFilamentFlush",
      "patties.gapPetalsHint",
    ] as const) {
      expect(MESSAGES_FI[key], `fi:${key}`).not.toMatch(/\d\.\d/);
    }
    for (const key of [
      "lid.magnetsHint",
      "lid.hingePinPlayHint",
      "lid.error.pivotNoSides",
      "lid.hingeHint",
      "lid.error.endPlugsShort",
      "shell.insertHint",
      "split.lipNoRoom",
      "split.dowelFilament",
      "split.dowelFilamentHint",
    ] as const) {
      expect(MESSAGES_TR[key], `tr:${key}`).not.toMatch(/\d\.\d/);
    }
  });

  it("uses decimal commas for measurements in comma-decimal guide chapters", () => {
    const fi02 = readFileSync(resolve(GUIDE_ROOT, "fi/02-view-and-workplane.md"), "utf8");
    expect(fi02).toContain("2,54 mm");
    expect(fi02).toContain("19,05 mm");
    const fi03 = readFileSync(resolve(GUIDE_ROOT, "fi/03-shapes.md"), "utf8");
    expect(fi03).toContain("0,01 mm");
    expect(fi03).toContain("22,5°");
    const fi05 = readFileSync(resolve(GUIDE_ROOT, "fi/05-solids-and-holes.md"), "utf8");
    expect(fi05).toContain("12,50 mm");
    const fi19 = readFileSync(resolve(GUIDE_ROOT, "fi/19-features.md"), "utf8");
    expect(fi19).toContain("0,1, 0,2 tai 0,3 mm");
    const tr06 = readFileSync(resolve(GUIDE_ROOT, "tr/06-edges-and-hollowing.md"), "utf8");
    expect(tr06).toContain("6,2 mm");
    const tr07 = readFileSync(resolve(GUIDE_ROOT, "tr/07-sketches.md"), "utf8");
    expect(tr07).toContain("75,5°");
    const ro02 = readFileSync(resolve(GUIDE_ROOT, "ro/02-view-and-workplane.md"), "utf8");
    expect(ro02).toContain("2,54 mm");
    const nl07 = readFileSync(resolve(GUIDE_ROOT, "nl/07-schetsen.md"), "utf8");
    expect(nl07).toContain("75,5°");
    expect(nl07).toContain("0,2 mm");
    const pt07 = readFileSync(resolve(GUIDE_ROOT, "pt-pt/07-sketches.md"), "utf8");
    expect(pt07).toContain("75,5°");
    const sv02 = readFileSync(resolve(GUIDE_ROOT, "sv/02-view-and-workplane.md"), "utf8");
    expect(sv02).toContain("2,54 mm");
    const da19 = readFileSync(resolve(GUIDE_ROOT, "da/19-features.md"), "utf8");
    expect(da19).toContain("0,1, 0,2 eller 0,3 mm");
  });
});
