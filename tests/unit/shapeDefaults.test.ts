import { describe, expect, it } from "vitest";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset, shapeDefaultsFromShape, withShapeDefaults } from "@/lib/shapeDefaults";
import { normalizeWorkspaceSettings, readWorkspaceDefault, saveShapeDefaultsForNewDesigns } from "@/lib/workplaneSettings";

function shapeOf(kind: Parameters<typeof shapeDefaultsAsset>[0], patch: Record<string, unknown> = {}) {
  const asset = shapeDefaultsAsset(kind);
  if (!asset) throw new Error(`no asset for ${kind}`);
  return { ...makeShapeFromAsset(asset), ...patch };
}

describe("saving a shape's values as its defaults", () => {
  it("has nothing to save for a shape that is as the app starts it", () => {
    expect(shapeDefaultsFromShape(shapeOf("box"))).toBeNull();
    expect(shapeDefaultsFromShape(shapeOf("cone"))).toBeNull();
  });

  it("keeps size and own settings that differ from the app's start", () => {
    const cone = shapeDefaultsFromShape(shapeOf("cone", { height: 40, topRadius: 3 }));
    expect(cone).toMatchObject({ height: 40, topRadius: 3 });
    // What was not changed is not stored, so the kind still follows the app for it.
    expect(cone).not.toHaveProperty("baseRadius");
    const star = shapeDefaultsFromShape(shapeOf("star", { starPoints: 8 }));
    expect(star).toMatchObject({ starPoints: 8 });
  });

  it("leaves a hinge's opening angle out, so new hinges start flat (#1336)", () => {
    const hinge = shapeDefaultsFromShape(shapeOf("hinge", { hingeAngle: -90, hingeLeafStyle: "raised" }));
    expect(hinge).toMatchObject({ hingeLeafStyle: "raised" });
    expect(hinge).not.toHaveProperty("hingeAngle");
  });

  it("keeps the size limit that was set in the settings", () => {
    const entry = shapeDefaultsFromShape(shapeOf("box", { height: 33 }), { box: { maxDimension: 500 } });
    expect(entry).toMatchObject({ height: 33, maxDimension: 500 });
  });

  it("has no defaults for a shape that is no toolbar shape", () => {
    expect(shapeDefaultsAsset("sketch")).toBeNull();
    expect(shapeDefaultsAsset("mesh")).toBeNull();
  });

  it("sets and removes the entry of one kind without touching the others", () => {
    const map = { cone: { height: 40 }, box: { height: 12 } };
    expect(withShapeDefaults(map, "cone", { height: 41 })).toEqual({ cone: { height: 41 }, box: { height: 12 } });
    expect(withShapeDefaults(map, "cone", null)).toEqual({ box: { height: 12 } });
    expect(map.cone).toEqual({ height: 40 });
  });

  it("starts a new shape with the saved defaults and survives the settings round trip", () => {
    const entry = shapeDefaultsFromShape(shapeOf("cone", { height: 40, topRadius: 3 }));
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { cone: entry } });
    const asset = shapeDefaultsAsset("cone");
    if (!asset) throw new Error("no cone asset");
    const fresh = makeShapeFromAsset(asset, undefined, settings.shapeCustomizations.cone);
    expect(fresh.height).toBe(40);
    expect(fresh.topRadius).toBe(3);
  });
});

describe("the colour is part of a shape's defaults (#483)", () => {
  it("has nothing to save while the colour is the app's own", () => {
    expect(shapeDefaultsFromShape(shapeOf("cylinder"))).toBeNull();
    // The same colour written another way is still the app's colour.
    expect(shapeDefaultsFromShape(shapeOf("cylinder", { color: "#D97813" }))).toBeNull();
  });

  it("keeps a colour that differs, on its own or with a size", () => {
    expect(shapeDefaultsFromShape(shapeOf("cylinder", { color: "#2f9e44" }))).toEqual({ color: "#2f9e44" });
    expect(shapeDefaultsFromShape(shapeOf("box", { color: "#1c7ed6", height: 33 }))).toMatchObject({ color: "#1c7ed6", height: 33 });
  });

  it("starts a new shape of the kind in the saved colour, and the other kinds in their own", () => {
    const entry = shapeDefaultsFromShape(shapeOf("cylinder", { color: "#2f9e44" }));
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { cylinder: entry } });
    const cylinder = shapeDefaultsAsset("cylinder");
    const box = shapeDefaultsAsset("box");
    if (!cylinder || !box) throw new Error("no asset");
    expect(makeShapeFromAsset(cylinder, undefined, settings.shapeCustomizations.cylinder).color).toBe("#2f9e44");
    expect(makeShapeFromAsset(box, undefined, settings.shapeCustomizations.box).color).toBe(box.color);
  });

  it("reads a colour from the settings only if it is one, and writes it as #rrggbb", () => {
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { box: { color: "red" }, cylinder: { color: "#0f0" }, cone: { color: "#AA5500" } } });
    expect(settings.shapeCustomizations.box).toBeUndefined();
    expect(settings.shapeCustomizations.cylinder).toEqual({ color: "#00ff00" });
    expect(settings.shapeCustomizations.cone).toEqual({ color: "#aa5500" });
  });

  it("keeps the colour when other defaults of the kind are changed, and drops it with the entry", () => {
    const map = { cylinder: { color: "#2f9e44", height: 40 } };
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { cylinder: { ...map.cylinder, height: 50 } } });
    expect(settings.shapeCustomizations.cylinder).toEqual({ color: "#2f9e44", height: 50 });
    expect(withShapeDefaults(map, "cylinder", null)).toEqual({});
  });
});

describe("what is saved as default comes back in a new shape", () => {
  // Saved, read back from the settings and used for a new shape: a field has to be wired at all three ends. A
  // capsule's smaller end and a cove's radius and edge thickness were saved and then dropped on the way.
  const roundTrip = (kind: Parameters<typeof shapeDefaultsAsset>[0], patch: Record<string, unknown>) => {
    const entry = shapeDefaultsFromShape(shapeOf(kind, patch));
    expect(entry, `${kind}: nothing saved`).not.toBeNull();
    const settings = normalizeWorkspaceSettings({ shapeCustomizations: { [kind]: entry } });
    const read = settings.shapeCustomizations[kind];
    expect(read, `${kind}: lost when the settings are read`).toBeDefined();
    return makeShapeFromAsset(shapeDefaultsAsset(kind)!, undefined, read) as unknown as Record<string, unknown>;
  };

  it.each<[Parameters<typeof shapeDefaultsAsset>[0], Record<string, unknown>]>([
    ["slot", { slotEndRatio: 0.5 }],
    ["cove", { coveLand: 2 }],
    ["cove", { coveRadius: 14 }],
    ["shapedCylinder", { shapedTop: -3, shapedBottom: 2, shapedTopRim: 2, shapedBottomRim: 0, shapedWall: 6, shapedSide: -40, shapedWidest: 30, shapedFullness: 25 }],
    ["shapedCylinder", { shapedTop: 6, shapedBottomMode: "mirror" }],
    ["profileBar", { profileBarType: "z", profileBarWeb: 4, profileBarFlange: 2.5, profileBarRadius: 1, profileBarClearance: 0.3 }],
    ["profileBar", { profileBarType: "slotted", profileBarSlot: 7, profileBarBore: 4 }],
    ["corrugatedSheet", { corrugatedType: "seam", corrugatedThickness: 0.6, corrugatedPitch: 12 }],
    ["tube", { tubeBoreHole: true }],
    ["spring", { springForm: "flat", springPattern: "spiral", springEnds: "tab" }],
    ["torus", { torusTubeRatio: 0.35 }],
    ["star", { starPoints: 8 }],
    ["polygon", { cornerFillet: 2 }],
    ["latch", { latchWidth: 30 }],
    ["snapFit", { snapFitUndercut: 1.5 }],
    ["knurl", { knurlCount: 40 }],
    ["pulley", { boreForm: "d", boreFlat: 4.5, boreClearance: 0.2 }],
    ["gear", { boreForm: "doubleD", boreFlat: 3, boreClearance: 0.1 }],
    ["hirth", { boreForm: "d", boreFlat: 4.5 }],
    // Six text settings that "Save as default" dropped until Antigravity round 37.
    ["text", { textSpacing: 20, textLetterWidth: 80, textStretch: true }],
    ["text", { textVertical: true }],
    ["text", { textEdge: { kind: "chamfer", size: 0.4, side: "both" } }],
    ["text", { textCurved: true, textRadius: 30, textFullCircle: true }],
    // Panel scale (Discussion #2731): dial and linear settings plus thickness, with box width/depth following settings.
    ["panelScale", { panelScaleDiameter: 36, panelScaleAngle: 300, panelScaleFrom: -20, panelScaleTo: 3, panelScaleSteps: 11, panelScaleMinor: 2, panelScaleTickLength: 5, panelScaleTickWidth: 1.2, panelScaleTextSize: 6, panelScaleNumbers: "none", panelScaleArc: true, height: 1.2 }],
    ["panelScale", { panelScaleType: "linear", panelScaleLength: 80, panelScaleFrom: 10, panelScaleTo: 0, panelScaleNumbers: "right" }],
  ])("%s keeps %o", (kind, patch) => {
    const made = roundTrip(kind, patch);
    for (const [key, value] of Object.entries(patch)) expect(made[key], `${kind}.${key}`).toEqual(value);
  });

  it("keeps both sides of a slotted profile bar that is not square, also where one is the start size", () => {
    for (const [width, height] of [[30, 20], [20, 30], [30, 30]]) {
      expect(roundTrip("profileBar", { profileBarType: "slotted", width, height })).toMatchObject({ width, height });
    }
  });

  it("starts a latch saved wider in the box that width gives", () => {
    const made = roundTrip("latch", { latchWidth: 30 });
    const standard = makeShapeFromAsset(shapeDefaultsAsset("latch")!);
    expect(made.width as number).toBeGreaterThan(standard.width);
  });

  it("keeps a panel scale's box following its saved settings without storing width/depth", () => {
    expect(shapeDefaultsFromShape(shapeOf("panelScale"))).toBeNull();
    const saved = shapeDefaultsFromShape(shapeOf("panelScale", { panelScaleType: "linear", panelScaleLength: 90, height: 1.0 }));
    expect(saved).toEqual({ panelScaleType: "linear", panelScaleLength: 90, height: 1.0 });
    const made = roundTrip("panelScale", { panelScaleType: "linear", panelScaleLength: 90, height: 1.0 });
    expect(made.depth as number).toBeGreaterThan(85);
    expect(made.height).toBe(1.0);
  });
});

describe("Save as default reaches new designs (#483)", () => {
  const memoryStorage = () => {
    const data = new Map<string, string>();
    return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), removeItem: (key: string) => void data.delete(key), clear: () => data.clear(), key: () => null, length: 0 } as unknown as Storage;
  };

  it("writes the kind's values into the default of the browser, with no other default there before", () => {
    const storage = memoryStorage();
    expect(saveShapeDefaultsForNewDesigns("box", { color: "#2e9d3f" }, storage)).toBe(true);
    expect(readWorkspaceDefault(storage)?.workspace.shapeCustomizations.box?.color).toBe("#2e9d3f");
  });

  it("changes only that kind and leaves the rest of the saved default alone", () => {
    const storage = memoryStorage();
    saveShapeDefaultsForNewDesigns("box", { color: "#2e9d3f" }, storage);
    saveShapeDefaultsForNewDesigns("cylinder", { color: "#aa2200" }, storage);
    const saved = readWorkspaceDefault(storage)!.workspace;
    expect(saved.shapeCustomizations.box?.color).toBe("#2e9d3f");
    expect(saved.shapeCustomizations.cylinder?.color).toBe("#aa2200");
  });

  it("takes the kind back with no entry", () => {
    const storage = memoryStorage();
    saveShapeDefaultsForNewDesigns("box", { color: "#2e9d3f" }, storage);
    saveShapeDefaultsForNewDesigns("box", null, storage);
    expect(readWorkspaceDefault(storage)?.workspace.shapeCustomizations.box).toBeUndefined();
  });
});
