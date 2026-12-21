import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { ensureLanguageLoaded, setLanguage, t, tPlural } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";

const FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

const EDITOR_SOURCE = readFileSync(
  fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)),
  "utf8",
);

describe("audit gp5-37: lid status messages", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("provides status.lidMadeSlideOver in all 27 languages with {depth} and no three-walls wording", () => {
    for (const language of LANGUAGES) {
      const cat = catalogueOf(language)!;
      const val = cat["status.lidMadeSlideOver"];
      expect(val, `${language}:status.lidMadeSlideOver`).toBeTruthy();
      expect(val, `${language}:status.lidMadeSlideOver`).toContain("{depth}");
    }
    expect(t("status.lidMadeSlideOver", { depth: "1.5 mm" })).toBe(
      "Slide-over lid made: grooves 1.5 mm deep in the outside of two walls of the body, and the lid slides on over the outside. The lid lies beside the body on its roof, ready to print.",
    );
    expect(EDITOR_SOURCE).toContain('options.type === "slideOver"');
    expect(EDITOR_SOURCE).toContain('t("status.lidMadeSlideOver"');
    expect(EDITOR_SOURCE).toContain('options.type === "slideOver" ? t("status.lidClickBumps", { count: slide.bumps }) : t("status.lidSlideBump")');
  });

  it("formats corner-screw counts dynamically with dual/few plural forms for 2 and 4", async () => {
    await setLanguage("en", false);
    expect(
      tPlural(2, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "Plug",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("with 2 M3 screws in the corners:");
    expect(
      tPlural(4, "status.lidMadeCornerScrewsPlastic", "status.lidMadeCornerScrewsPlastic", {
        type: "Cap",
        diameter: "3 mm",
        hole: "2.6 mm",
        depth: "6 mm",
      }),
    ).toContain("with 4 3 mm screws in the corners:");
    expect(
      tPlural(2, "status.lidCornerScrewsInsert", "status.lidCornerScrewsInsert", {
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toMatch(/^2 M3 screws in the corners:/);

    await ensureLanguageLoaded("ar");
    await setLanguage("ar", false);
    expect(
      tPlural(2, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "سداد",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("برغيين (2)");
    expect(
      tPlural(4, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "سداد",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("4 براغٍ");

    await ensureLanguageLoaded("he");
    await setLanguage("he", false);
    expect(
      tPlural(2, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "פקק",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("שני ברגי M3 (2)");

    await ensureLanguageLoaded("sl");
    await setLanguage("sl", false);
    expect(
      tPlural(2, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "Vtični",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("z 2 vijakoma M3");
    expect(
      tPlural(4, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "Vtični",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("z 4 vijaki M3");

    await ensureLanguageLoaded("ro");
    await setLanguage("ro", false);
    expect(
      tPlural(2, "status.lidMadeCornerScrewsInsert", "status.lidMadeCornerScrewsInsert", {
        type: "Dop",
        size: "M3",
        hole: "4.2",
        depth: "6",
      }),
    ).toContain("cu 2 șuruburi M3");

    expect(EDITOR_SOURCE).toContain("const cornerScrewCount = cornerScrews ? result.magnets?.pockets.length ?? 0 : 0;");
    expect(EDITOR_SOURCE).toContain('"status.lidCornerScrewsInsert"');
    expect(EDITOR_SOURCE).toContain('"status.lidCornerScrewsPlastic"');
  });

  it("distinguishes print-in-place clip latches and wraps cap-only screw lids with extras", async () => {
    await setLanguage("en", false);
    expect(tPlural(1, "status.lidLatchesInPlaceOne", "status.lidLatchesInPlace", { pin: "3 mm" })).toBe(
      "1 latch with a clip printed in place on the lid, pins 3 mm.",
    );
    expect(tPlural(2, "status.lidLatchesInPlaceOne", "status.lidLatchesInPlace", { pin: "3 mm" })).toBe(
      "2 latches with clips printed in place on the lid, pins 3 mm.",
    );
    expect(EDITOR_SOURCE).toContain("latch.inPlace");
    expect(EDITOR_SOURCE).toContain('"status.lidLatchesInPlace"');
    expect(EDITOR_SOURCE).toContain("const message = withExtras(screw?.capOnly");
  });

  it("says a stacking lid stands upright, a four-part mold has four parts, and four corners got a hole each", () => {
    const keys: Array<[string, string]> = [
      ["status.lidMadeUpright", "status.lidMade"],
      ["status.lidMadeHingeUpright", "status.lidMadeHinge"],
      ["mold.made.fourPart", "mold.made.tray"],
      ["threadInsert.status.createdCorners", "threadInsert.status.created"],
      ["magnetPocket.status.createdCorners", "magnetPocket.status.created"],
    ];
    const fields = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();
    for (const language of LANGUAGES) {
      const cat = catalogueOf(language)!;
      for (const [key, like] of keys) {
        expect(cat[key], `${language}:${key}`).toBeTruthy();
        expect(fields(cat[key]), `${language}:${key}`).toBe(fields(cat[like]));
      }
    }
    expect(EDITOR_SOURCE.split('options.stackTop ? "status.lidMadeUpright" : "status.lidMade"').length - 1).toBe(2);
    expect(EDITOR_SOURCE).toContain('options.stackTop ? "status.lidMadeHingeUpright" : "status.lidMadeHinge"');
    expect(EDITOR_SOURCE).toContain('options.pieces === "four" ? "mold.made.fourPart"');
    expect(EDITOR_SOURCE).toContain('holes.length > 1 ? "threadInsert.status.createdCorners"');
    expect(EDITOR_SOURCE).toContain('threadInsertFourCorners ? "magnetPocket.status.createdCorners"');
  });
});
