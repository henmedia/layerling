import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { libraryAssetCustomization, libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { compareWithSection } from "../../scripts/shape-catalogue/page.mjs";
import type { CatalogueSetting } from "../../scripts/shape-catalogue/collect";

// What the shape catalogue (npm run shapes:pdf) says about each setting: found at all, and under every setting that brings it up.
describe("shape catalogue contents", () => {
  let collect: typeof import("../../scripts/shape-catalogue/collect");
  beforeAll(async () => {
    collect = await import("../../scripts/shape-catalogue/collect");
  });

  const settings = (id: string): Map<string, CatalogueSetting> => {
    const asset = libraryShapeAssets.find((entry) => entry.id === id)!;
    const problems: string[] = [];
    const rows = collect.settingsOf(makeShapeFromAsset(asset, undefined, libraryAssetCustomization(asset)), problems, id, new Set());
    expect(problems).toEqual([]);
    return new Map(rows.map((row) => [row.id, row]));
  };

  it("names every switch that brings a setting up, not only the first", () => {
    expect(settings("skadisBin").get("skadisNotchWidth")?.when).toBe("Grip notch left: On or Grip notch front: On or Grip notch right: On");
  });

  it("keeps the way to each choice apart, and puts alternatives before a further condition in brackets", () => {
    expect(settings("thread").get("wingWidth")?.when).toBe("Type: Screw, Head: Wing head / Hammer head or Type: Nut, Nut shape: Wing");
    expect(settings("box").get("topFillet")?.when).toBe("(Corner fillet: above 0 or Top/bottom fillet: above 0), Top/Bottom Separately: On");
    expect(settings("egg").get("eggOpenWallCell")?.when).toBe("Parts: Broken in two / Halves, screwed / Halves, slipped / Halves, clicked / Halves, hinged, Open wall: On");
  });

  it("gives the slider's own range and the typed limits apart", () => {
    expect(settings("panelScale").get("panelScaleFrom")?.values).toBe("-100 – 100 (type -10,000 to 10,000)");
  });

  it("says what a shape described by another one lacks by the name the reader sees, and what differs in the hint", () => {
    const row = (id: string, label: string, hint = "") => ({ id, label, kind: "number", start: "1", values: "0 – 9", hint, when: "" });
    const same = Array.from({ length: 9 }, (_, index) => row(`same${index}`, `Same ${index}`));
    const base = { id: "a", name: "A", settings: [...same, row("rows", "Lower Pane Rows"), row("height", "Height", "5 mm high")] };
    const other = { id: "b", name: "B", settings: [...same, row("rows", "Muntin Rows"), row("height", "Height", "3 mm high")] };
    const compared = compareWithSection(other, [{ shape: base, base: undefined }]);
    expect(compared?.missing).toEqual(["Lower Pane Rows"]);
    expect(compared?.rows.map((entry: CatalogueSetting) => entry.label)).toEqual(["Muntin Rows", "Height"]);
  });

  it("still finds the inspector's cards it reads by name", () => {
    // The catalogue is built beside the release: a card renamed there would only be noticed in that build's log.
    const names = /CARD_NAMES = \[([^\]]+)\]/.exec(readFileSync("scripts/shape-catalogue/load.mjs", "utf8"))![1].match(/\w+/g)!;
    const inspector = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    expect(names.length).toBeGreaterThan(5);
    expect(names.filter((name) => !new RegExp(`^(?:function|const) ${name}\\b`, "m").test(inspector))).toEqual([]);
  });
});
