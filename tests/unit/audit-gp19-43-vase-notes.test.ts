import { describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { vaseNote } from "@/lib/vaseNotes";
import { floorLayout } from "@/lib/vase/vase-geometry.mjs";

describe("Audit gp19-43: localize missing vase print notes", () => {
  it("translates puck cable-slot height and teapot short-height notes out of German in English", async () => {
    await setLanguage("en", false);

    const puckNotes = floorLayout({
      body: "hohl",
      lamp: "puck",
      lampNotch: 6,
      lampNotchHeight: 20,
      height: 15,
      diameter: 100,
    }).notes;
    const puckHit = puckNotes.find((n) => n.includes("Kabelschlitz"));
    expect(puckHit).toBeTruthy();
    const puckEn = vaseNote(puckHit!);
    expect(puckEn).not.toBe(puckHit);
    expect(puckEn).toContain("20");
    expect(puckEn).toContain("23");

    const teapotNotes = floorLayout({
      body: "hohl",
      lidMode: "kanne",
      footHeight: 15,
      bottom: 15,
      lidThickness: 6,
      height: 30,
      diameter: 100,
    }).notes;
    const teapotHit = teapotNotes.find((n) => n.includes("Teekannendeckel"));
    expect(teapotHit).toBeTruthy();
    const teapotEn = vaseNote(teapotHit!);
    expect(teapotEn).not.toBe(teapotHit);
    expect(teapotEn.toLowerCase()).toContain("teapot");
  });
});
