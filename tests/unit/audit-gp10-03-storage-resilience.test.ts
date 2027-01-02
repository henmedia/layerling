import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validStoredProjectEntries } from "@/lib/designListStorage";
import { COOKIE_CUTTER_SETTINGS_DEFAULTS, normalizeCookieCutterSettings } from "@/components/workplane/panelDefaults";

describe("browser storage resilience on corrupted or foreign values (audit gp10-03)", () => {
  it("keeps valid stored projects when localStorage array contains null or non-object entries", () => {
    const mixed = [
      null,
      "corrupted",
      42,
      { id: "p1", name: "Box" },
      { id: 123, name: "BadId" },
      { id: "p2", name: "Lid" },
    ];
    expect(validStoredProjectEntries(mixed)).toEqual([
      { id: "p1", name: "Box" },
      { id: "p2", name: "Lid" },
    ]);
    expect(validStoredProjectEntries(null)).toEqual([]);
    expect(validStoredProjectEntries({})).toEqual([]);
    expect(validStoredProjectEntries("[]")).toEqual([]);

    const pageSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");
    expect(pageSource).toContain("validStoredProjectEntries<StoredDashboardProject>(parsed)");
  });

  it("normalizes corrupted, foreign, array, or out-of-range cookie cutter settings", () => {
    // Valid values preserved verbatim (missing stamp fields filled from defaults).
    expect(normalizeCookieCutterSettings({ support: "plate", plate: 2.5, fillet: 1.5, imprint: 4, mirror: false })).toEqual({
      ...COOKIE_CUTTER_SETTINGS_DEFAULTS,
      support: "plate",
      plate: 2.5,
      fillet: 1.5,
      imprint: 4,
      mirror: false,
    });

    // Foreign / corrupted / array values fall back to defaults or clamped ranges.
    expect(normalizeCookieCutterSettings(null)).toEqual(COOKIE_CUTTER_SETTINGS_DEFAULTS);
    expect(normalizeCookieCutterSettings(["plate", 2])).toEqual(COOKIE_CUTTER_SETTINGS_DEFAULTS);
    expect(normalizeCookieCutterSettings({ support: "other", plate: null, fillet: "bad", imprint: -5, mirror: "no" })).toEqual({
      ...COOKIE_CUTTER_SETTINGS_DEFAULTS,
      support: "bridges",
      plate: 1,
      fillet: 1,
      imprint: 0,
      mirror: true,
    });
    expect(normalizeCookieCutterSettings({ support: "plate", plate: 99, fillet: 10, imprint: 50, mirror: false })).toEqual({
      ...COOKIE_CUTTER_SETTINGS_DEFAULTS,
      support: "plate",
      plate: 5,
      fillet: 3,
      imprint: 12,
      mirror: false,
    });

    const editorSource = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editorSource).toContain("normalizeCookieCutterSettings(stored)");
  });
});
