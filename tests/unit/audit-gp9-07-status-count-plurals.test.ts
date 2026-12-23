import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { ensureLanguageLoaded, setLanguage, tPlural, type Language } from "@/lib/i18n";

const EDITOR_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
  "utf8",
);
const PLATES_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/workplane/useBuildPlates.ts", import.meta.url)),
  "utf8",
);

afterEach(async () => {
  await setLanguage("en", false);
});

describe("audit gp9-07: status counts and singular/plural forms", () => {
  it("setSelectionColor counts only colored solid shapes and uses singular for 1", () => {
    const start = EDITOR_SOURCE.indexOf("const setSelectionColor = useCallback(");
    expect(start).toBeGreaterThan(-1);
    const body = EDITOR_SOURCE.slice(start, start + 950);
    expect(body).not.toContain('tPlural(selected.size, "status.selectionColored"');
    expect(body).toContain('"status.selectionColoredOne"');
    expect(body).toContain('"status.selectionColored"');
  });

  it("selectPlateBodies and arrangeOnPlates use singular keys for 1 body", () => {
    expect(EDITOR_SOURCE).toContain('tPlural(next.length, "plates.selectedBodyOne", "plates.selectedBodies"');
    expect(PLATES_SOURCE).toContain('tPlural(moved, "status.platesArrangedOnPlateOne", "status.platesArrangedOnPlate"');
  });

  it("renders grammatical singular and plural forms for 1, 2, 5, 21 in en, pl, cs, ru, sl, ar, he, ro", async () => {
    await setLanguage("en", false);
    expect(tPlural(1, "status.selectionColoredOne", "status.selectionColored")).toBe("1 part coloured");
    expect(tPlural(2, "status.selectionColoredOne", "status.selectionColored")).toBe("2 parts coloured");
    expect(tPlural(1, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Plate 1" })).toBe("Plate 1: 1 body selected.");
    expect(tPlural(5, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Plate 1" })).toBe("Plate 1: 5 bodies selected.");
    expect(tPlural(1, "status.platesArrangedOnPlateOne", "status.platesArrangedOnPlate", { plate: "Plate 1" })).toBe("Arranged on Plate 1: 1 body.");
    expect(tPlural(21, "status.platesArrangedOnPlateOne", "status.platesArrangedOnPlate", { plate: "Plate 1" })).toBe("Arranged on Plate 1: 21 bodies.");

    const multiPlural: Language[] = ["pl", "cs", "ru", "sl", "ar", "he", "ro", "uk"];
    for (const lang of multiPlural) {
      await ensureLanguageLoaded(lang);
      await setLanguage(lang, false);
      for (const n of [1, 2, 5, 21]) {
        const s1 = tPlural(n, "status.selectionColoredOne", "status.selectionColored");
        const s2 = tPlural(n, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Plate 1" });
        const s3 = tPlural(n, "status.platesArrangedOnPlateOne", "status.platesArrangedOnPlate", { plate: "Plate 1" });
        expect(s1, `${lang} sel ${n}`).not.toContain("status.");
        expect(s2, `${lang} plateSel ${n}`).not.toContain("plates.");
        expect(s3, `${lang} arr ${n}`).not.toContain("status.");
      }
      // Russian 21 takes .one (same noun form as 1, different from 2/.few and 5/.many)
      if (lang === "ru") {
        expect(tPlural(21, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Стол 1" })).toContain("21 тело");
        expect(tPlural(2, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Стол 1" })).toContain("2 тела");
        expect(tPlural(5, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Стол 1" })).toContain("5 тел");
      }
      if (lang === "uk") {
        expect(tPlural(21, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Пластина 1" })).toContain("21 тіло");
        expect(tPlural(2, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Пластина 1" })).toContain("2 тіла");
        expect(tPlural(5, "plates.selectedBodyOne", "plates.selectedBodies", { label: "Пластина 1" })).toContain("5 тіл");
      }
    }
  });
});
