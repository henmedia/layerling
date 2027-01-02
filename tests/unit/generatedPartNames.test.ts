import { afterEach, describe, expect, it } from "vitest";
import { FAN_ORDER, fanSolids } from "@/lib/fans";
import { FOLDING_HANDLE_DEFAULTS, FOLDING_HANDLE_MOUNTS, foldingHandlePlan } from "@/lib/foldingHandle";
import { DRAWER_CABINET_DEFAULTS, drawerCabinetPlan } from "@/lib/drawerCabinet";
import { FRENCH_CLEAT_DEFAULTS, frenchCleatPlan } from "@/lib/frenchCleat";
import { getLanguage, setLanguage, t } from "@/lib/i18n";
import { displayShapeName, hasOwnShapeName } from "@/lib/shapeCatalog";

const shown = (name: string) => displayShapeName({ name, kind: "box" });

describe("names of the parts inside a fan, a folding handle, a board and a name tag", () => {
  const before = getLanguage();
  afterEach(async () => {
    await setLanguage(before, false);
  });

  it("shows the stored English names in the interface language", async () => {
    await setLanguage("de", false);
    expect(shown("Body")).toBe(t("fan.part.body"));
    expect(shown("Body")).not.toBe("Body");
    expect(shown("Outlet")).toBe(t("fan.part.outlet"));
    expect(shown("Tray")).toBe(t("foldingHandle.part.tray"));
    expect(shown("Plate")).toBe(t("cookieCutter.part.plate"));
    expect(shown("Corner")).toBe(t("sketch.corner"));
    expect(shown("Hole")).toBe(t("outliner.hole"));
  });

  it("keeps the number of a numbered part", async () => {
    await setLanguage("de", false);
    expect(shown("Lug 3")).toBe(t("fan.part.lug", { number: 3 }));
    expect(shown("Lug 3")).toContain("3");
    expect(shown("Screw hole 2")).toBe(t("fan.part.screwHole", { number: 2 }));
    expect(shown("Screw hole 2 below")).toBe(t("fan.part.screwHoleBelow", { number: 2 }));
    expect(hasOwnShapeName({ name: "Lug 3", kind: "box" })).toBe(false);
    // A name somebody typed stays as it is, also one that only starts like a part or is a word every object has.
    expect(shown("Lug 3a")).toBe("Lug 3a");
    expect(shown("constructor")).toBe("constructor");
    expect(hasOwnShapeName({ name: "constructor", kind: "box" })).toBe(true);
  });

  it("knows the names of a French cleat's parts", async () => {
    await setLanguage("de", false);
    const names = [...new Set(frenchCleatPlan(FRENCH_CLEAT_DEFAULTS).pieces.map((piece) => piece.name))];
    expect(names.map(shown)).toEqual(["Leiste", "Schräge", "Schraubenloch"]);
  });

  it("knows the names of a drawer cabinet's parts", async () => {
    await setLanguage("de", false);
    expect(drawerCabinetPlan(DRAWER_CABINET_DEFAULTS).bodies.map((part) => shown(part.name))).toEqual(["Deckel oder Boden", "Seite", "Rückwand", "Fachboden", "Trennwand", "Schublade"]);
  });

  it("knows every name a fan and a folding handle hand out", async () => {
    await setLanguage("de", false);
    const names = new Set<string>();
    for (const fan of FAN_ORDER) {
      for (const solid of fanSolids({ fan, clearance: 0 })) names.add(solid.name);
      for (const solid of fanSolids({ fan, clearance: 0, inletReach: 2, outletReach: 2, screwReach: 2 })) names.add(solid.name);
    }
    for (const mount of FOLDING_HANDLE_MOUNTS) {
      for (const part of foldingHandlePlan({ ...FOLDING_HANDLE_DEFAULTS, mount }).parts) names.add(part.name);
    }
    expect(names.size).toBeGreaterThan(8);
    // "Arm" is Arm in German too, so the names are held against French as well.
    const german = [...names].map(shown);
    await setLanguage("fr", false);
    [...names].forEach((name, index) => expect(shown(name) !== name || german[index] !== name, name).toBe(true));
    // Everyday words are only shown in the language: a part someone called "Plate" or "Body" still counts as named by hand.
    expect(hasOwnShapeName({ name: "Plate", kind: "box" })).toBe(true);
    expect(hasOwnShapeName({ name: "Body", kind: "box" })).toBe(true);
  });
});
