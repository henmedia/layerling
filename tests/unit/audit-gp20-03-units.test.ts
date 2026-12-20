import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { MESSAGES_FR } from "@/lib/messages.fr";
import { MESSAGES_MS } from "@/lib/messages.ms";
import { MESSAGES_TH } from "@/lib/messages.th";
import { vaseNote } from "@/lib/vaseNotes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const INCH_WS: WorkplaneWorkspaceSettings = {
  ...DEFAULT_WORKPLANE_WORKSPACE,
  units: "Imperial",
  scale: "1:1 (inches)",
  accuracy: 2,
  inchFormat: "decimal",
};

describe("Audit gp20-03: unit formatting and 27-language consistency", () => {
  it("vaseNote preserves fractional decimals when passed as a unary callback to Array.prototype.map", () => {
    setLanguage("en");
    const raw = "Aus der Datei: 120,5 mm hoch, 80,3 mm breit, 12 Punkte.";
    // VaseDrawingWindow passes `note` to vase-editors.mjs which calls `notes.map(api.note)`,
    // supplying the array index (0, 1, ...) as the second argument.
    const [mapped] = [raw].map(vaseNote as unknown as (text: string, index: number) => string);
    expect(mapped).toContain("120.5 mm");
    expect(mapped).toContain("80.3 mm");

    // Existing valid callers with an explicit workspace still work the same.
    const inInches = vaseNote(raw, INCH_WS);
    expect(inInches).toContain("4.74 in");
    expect(inInches).toContain("3.16 in");

    // VaseDrawingWindow must wrap vaseNote so .map(api.note) cannot pass the index.
    const windowSrc = readFileSync(
      resolve(__dirname, "../../apps/web/src/components/workplane/VaseDrawingWindow.tsx"),
      "utf8",
    );
    expect(windowSrc).not.toMatch(/\bnote:\s*vaseNote\b/);
  });

  it("messages.fr.ts status.measured keeps {value} adjacent to mm without splitting word", () => {
    setLanguage("fr");
    expect(MESSAGES_FR["status.measured"]).not.toMatch(/\{value\}\s+[a-zA-Zéèêëàâäîïôöùûüç]+\s+mm/);
    expect(t("status.measured", { value: 42 })).toContain("42 mm");
  });

  it("inspector.unitsSwitch is updated to 'Unit and scale' in ms and th", () => {
    expect(MESSAGES_MS["inspector.unitsSwitch"]).toBe("Unit dan skala");
    expect(MESSAGES_MS["inspector.unitsSwitch"]).not.toContain("milimeter");
    expect(MESSAGES_MS["inspector.unitsSwitch"]).not.toContain("inci");

    expect(MESSAGES_TH["inspector.unitsSwitch"]).toBe("หน่วยและสัดส่วน");
    expect(MESSAGES_TH["inspector.unitsSwitch"]).not.toContain("มิลลิเมตร");
    expect(MESSAGES_TH["inspector.unitsSwitch"]).not.toContain("นิ้ว");
  });
});
