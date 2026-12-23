// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { LANGUAGES, ensureLanguageLoaded, setLanguage, translatePlural } from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en";
import { pictureFrameTurnLayout } from "@/lib/pictureFrame/frameHolders";
import type { PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";
import { analyseCatalogue } from "../../scripts/i18n-status.mjs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MESSAGE_FILES = import.meta.glob("../../apps/web/src/lib/messages.*.ts", { eager: true }) as Record<
  string,
  Record<string, Record<string, string>>
>;

function catalogueOf(language: string) {
  const entry = Object.entries(MESSAGE_FILES).find(([path]) => path.endsWith(`/messages.${language}.ts`));
  return entry ? entry[1][`MESSAGES_${language.toUpperCase().replace(/-/g, "_")}`] : undefined;
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  await Promise.all(LANGUAGES.filter((language) => language !== "en").map((language) => ensureLanguageLoaded(language)));
});

afterEach(async () => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  await setLanguage("en", false);
});

function frame(settings: PictureFrameSettings): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
  const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }) as WorkplaneShape;
  return { ...shape, pictureFrame: { ...shape.pictureFrame, ...settings }, ...pictureFrameNaturalSize({ ...shape.pictureFrame, ...settings }) };
}

function mount(shape: WorkplaneShape) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container;
}

describe("Audit gp25-10: pictureFrame.turnButtonsHint singular and CLDR plural forms across 28 languages", () => {
  it("renders singular wording for a 1-button frame and CLDR few/two wording for 2-4 button frames in ShapeInspector", async () => {
    const oneButtonSettings: PictureFrameSettings = { outline: "arch", artWidth: 85, artHeight: 30, overlap: 10, profileWidth: 35, hangers: "center", turnButtons: "one" };
    expect(pictureFrameTurnLayout(oneButtonSettings).buttons).toHaveLength(1);

    await setLanguage("en", false);
    const enOne = mount(frame(oneButtonSettings)).textContent ?? "";
    expect(enOne).not.toContain("1 turn buttons");
    expect(enOne).toContain("1 turn button prints in place");

    await act(async () => { await setLanguage("de", false); });
    const deOne = mount(frame(oneButtonSettings)).textContent ?? "";
    expect(deOne).not.toContain("1 Drehriegel werden");
    expect(deOne).toContain("1 Drehriegel wird");

    // Default 4-button frame in Russian, Polish, Czech, Slovenian must use the CLDR "few" form, not genitive plural!
    const fourButtons: PictureFrameSettings = { turnButtons: "one" };
    await act(async () => { await setLanguage("ru", false); });
    expect(mount(frame(fourButtons)).textContent ?? "").toContain("4 поворотных фиксатора");
    await act(async () => { await setLanguage("pl", false); });
    expect(mount(frame(fourButtons)).textContent ?? "").toContain("4 zatrzaski obrotowe");
    await act(async () => { await setLanguage("cs", false); });
    expect(mount(frame(fourButtons)).textContent ?? "").toContain("4 otočné západky");
    await act(async () => { await setLanguage("sl", false); });
    expect(mount(frame(fourButtons)).textContent ?? "").toContain("4 vrtljivi zapahi");
  });

  it("defines pictureFrame.turnButtonsHintOne in all 28 languages with valid placeholders and CLDR variants", () => {
    expect(LANGUAGES).toHaveLength(28);
    const values = { reach: "7.5 mm" };
    for (const language of LANGUAGES) {
      const catalogue = catalogueOf(language)!;
      const oneKey = catalogue["pictureFrame.turnButtonsHintOne"];
      expect(typeof oneKey, `${language}:turnButtonsHintOne`).toBe("string");
      expect(oneKey, `${language}:turnButtonsHintOne must have {reach}`).toContain("{reach}");
      expect(oneKey, `${language}:turnButtonsHintOne must not have {count}`).not.toContain("{count}");

      const oneText = translatePlural(language, 1, "pictureFrame.turnButtonsHintOne", "pictureFrame.turnButtonsHint", values);
      const fourText = translatePlural(language, 4, "pictureFrame.turnButtonsHintOne", "pictureFrame.turnButtonsHint", values);
      expect(oneText, `${language}:1`).toContain("7.5 mm");
      expect(fourText, `${language}:4`).toContain("4");
      expect(fourText, `${language}:4`).not.toBe(oneText);

      if (language !== "en") {
        const analysis = analyseCatalogue(MESSAGES_EN, catalogue);
        expect(analysis.unknown, `${language} unknown`).toEqual([]);
        expect(analysis.mismatched, `${language} mismatched`).toEqual([]);
        expect(analysis.empty, `${language} empty`).toEqual([]);
      }
    }

    const hint = (language: (typeof LANGUAGES)[number], count: number) =>
      translatePlural(language, count, "pictureFrame.turnButtonsHintOne", "pictureFrame.turnButtonsHint", values);
    expect(hint("ru", 1)).toContain("1 поворотный фиксатор");
    expect(hint("ru", 2)).toContain("2 поворотных фиксатора");
    expect(hint("ru", 4)).toContain("4 поворотных фиксатора");
    expect(hint("ru", 5)).toContain("5 поворотных фиксаторов");
    expect(hint("uk", 1)).toContain("1 поворотний фіксатор");
    expect(hint("uk", 2)).toContain("2 поворотні фіксатори");
    expect(hint("uk", 4)).toContain("4 поворотні фіксатори");
    expect(hint("uk", 5)).toContain("5 поворотних фіксаторів");
    expect(hint("uk", 21)).toContain("21 поворотний фіксатор");
    expect(hint("pl", 1)).toContain("1 zatrzask obrotowy");
    expect(hint("pl", 4)).toContain("4 zatrzaski obrotowe");
    expect(hint("pl", 5)).toContain("5 zatrzasków obrotowych");
    expect(hint("cs", 1)).toContain("1 otočná západka");
    expect(hint("cs", 4)).toContain("4 otočné západky");
    expect(hint("cs", 5)).toContain("5 otočných západek");
    expect(hint("sl", 1)).toContain("1 vrtljiv zapah");
    expect(hint("sl", 2)).toContain("2 vrtljiva zapaha");
    expect(hint("sl", 4)).toContain("4 vrtljivi zapahi");
    expect(hint("sl", 5)).toContain("5 vrtljivih zapahov");
    expect(hint("ar", 2)).toContain("مزلاجان دوّاران");
    expect(hint("he", 2)).toContain("שני תפסים מסתובבים");
  });
});
