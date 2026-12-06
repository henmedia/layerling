import { describe, expect, it } from "vitest";
import { buildVase, floorLayout, normalizeParams } from "@/lib/vase/vase-geometry.mjs";
import { vaseNote } from "@/lib/vaseNotes";
import { vaseSettingsFromRequest } from "@/lib/vaseRelief";
import { normalizeVaseSettings, vaseFeetCountPatch, vaseSettingsChanges } from "@/lib/vaseSettings";

/*
 * The recesses for feet placed like the drain holes (Discussion #2440): on a circle of a chosen diameter through their
 * middles, starting at a chosen angle, smaller than before, and notes that say why recesses or holes are left out.
 */

const pot = { height: 120, diameter: 140, profile: "topfKlassik", body: "hohl", purpose: "topf", quality: "entwurf", drainStartAngle: 0 };
type Hole = { cx: number; cy: number; r: number; kind?: string };
const layout = (settings: Record<string, unknown>) => floorLayout(settings) as { blind: Hole[]; drains: Hole[]; notes: string[] };
const recesses = (settings: Record<string, unknown>) => layout(settings).blind.filter((hole) => hole.kind === "mulde");
const degrees = (hole: Hole) => ((Math.atan2(hole.cy, hole.cx) * 180) / Math.PI + 360) % 360;

describe("vase foot placement", () => {
  it("puts the recesses on the foot circle, starting at the angle", () => {
    const feet = recesses({ ...pot, rubberFeet: 4, rubberFootDiameter: 5, rubberFootRingDiameter: 80, rubberFootStartAngle: 30 });
    expect(feet).toHaveLength(4);
    for (const [k, foot] of feet.entries()) {
      expect(Math.hypot(foot.cx, foot.cy)).toBeCloseTo(40, 6);
      expect(degrees(foot)).toBeCloseTo(30 + 90 * k, 6);
    }
  });

  it("keeps the old places at a foot circle of 0 and for settings saved before", () => {
    // Saved before Discussion #2440: no start angle, so the recesses stay half a step round, near the rim.
    const old = normalizeParams({ rubberFeet: 4 });
    expect(old).toMatchObject({ rubberFootRingDiameter: 0, rubberFootStartAngle: 45 });
    expect(normalizeParams({ rubberFeet: 3 }).rubberFootStartAngle).toBeCloseTo(60, 6);
    const feet = recesses({ ...pot, rubberFeet: 3 });
    expect(feet).toHaveLength(3);
    expect(degrees(feet[0])).toBeCloseTo(60, 6);
    // A start angle set on its own turns the recesses that stay near the rim.
    expect(degrees(recesses({ ...pot, rubberFeet: 3, rubberFootStartAngle: 0 })[0])).toBeCloseTo(0, 6);
    // Whoever sets the recesses also keeps their start angle, so it is not read as an old setting.
    expect(vaseSettingsChanges({ rubberFeet: 4, rubberFootStartAngle: 45 })).toMatchObject({ rubberFeet: 4, rubberFootStartAngle: 45 });
  });

  it("keeps a new count half a step round until an angle is set, from no recesses too", () => {
    const none = normalizeVaseSettings({});
    for (const count of [3, 4, 6]) {
      expect(vaseFeetCountPatch(none, count).rubberFootStartAngle).toBeCloseTo(180 / count, 6);
      expect(normalizeVaseSettings(vaseSettingsFromRequest({ rubberFeet: count }, none)).rubberFootStartAngle).toBeCloseTo(180 / count, 6);
    }
    // Down to none and up again: still half a step.
    const six = normalizeVaseSettings({ ...none, ...vaseFeetCountPatch(none, 6) });
    const gone = normalizeVaseSettings({ ...six, ...vaseFeetCountPatch(six, 0) });
    expect(vaseFeetCountPatch(gone, 3).rubberFootStartAngle).toBeCloseTo(60, 6);
    // An angle of one's own stays, in the panel and for a request.
    const own = normalizeVaseSettings({ rubberFeet: 4, rubberFootStartAngle: 10 });
    expect(vaseFeetCountPatch(own, 6)).toEqual({ rubberFeet: 6 });
    expect(normalizeVaseSettings(vaseSettingsFromRequest({ rubberFeet: 6 }, own)).rubberFootStartAngle).toBe(10);
  });

  it("takes the angle for the eight recesses it builds, not for more", () => {
    const many = normalizeVaseSettings(vaseSettingsFromRequest({ rubberFeet: 10 }, {}));
    expect(many).toMatchObject({ rubberFeet: 8, rubberFootStartAngle: 22.5 });
    expect(vaseFeetCountPatch(many, 4).rubberFootStartAngle).toBe(45);
  });

  it("keeps recesses and leg sockets off the hole for the lamp socket", () => {
    const shade = { ...pot, purpose: "lampe", lamp: "haengend", lampHole: 41, rubberFootDiameter: 10 };
    for (const ring of [20, 50, 54]) {
      const settings = { ...shade, rubberFeet: 4, rubberFootRingDiameter: ring };
      expect(recesses(settings)).toHaveLength(0);
      expect(layout(settings).notes).toContain("Nur 0 Mulden für Gummifüße passen in den Boden.");
      expect(() => buildVase(settings)).not.toThrow();
    }
    expect(recesses({ ...shade, rubberFeet: 4, rubberFootRingDiameter: 80 })).toHaveLength(4);
    expect(() => buildVase({ ...shade, diameter: 60, rubberFeet: 4 })).not.toThrow();
    expect(() => buildVase({ ...shade, diameter: 60, legMode: "stecken" })).not.toThrow();
  });

  it("says only that there are no recesses with a docked saucer or without a bottom", () => {
    for (const settings of [{ saucerMode: "andock" }, { bottom: 0 }, { lamp: "puck" }]) {
      const result = layout({ ...pot, ...settings, rubberFeet: 8, rubberFootDiameter: 12, rubberFootRingDiameter: 400 });
      expect(result.blind.filter((hole) => hole.kind === "mulde")).toHaveLength(0);
      expect(result.notes.filter((note) => /Fußkreis|^Nur \d+ Mulden/.test(note))).toEqual([]);
      expect(result.notes.filter((note) => /keine (Mulden|Buchsen und Mulden)/.test(note))).toHaveLength(1);
    }
  });

  it("allows recesses smaller than 5 mm", () => {
    expect(normalizeParams({ rubberFootDiameter: 3 }).rubberFootDiameter).toBe(3);
    expect(normalizeParams({ rubberFootDiameter: 1 }).rubberFootDiameter).toBe(2);
  });

  it("says why recesses are left out: too close, beyond the bottom", () => {
    const close = layout({ ...pot, rubberFeet: 8, rubberFootDiameter: 12, rubberFootRingDiameter: 30 }).notes;
    const tooClose = close.find((note) => note.startsWith("Auf dem Fußkreis stehen die Mulden zu dicht"));
    expect(tooClose).toBeDefined();
    expect(vaseNote(tooClose!)).toContain("The recesses on the foot circle stand too close together");
    expect(close.some((note) => note.startsWith("Nur "))).toBe(true);
    const outside = layout({ ...pot, rubberFeet: 4, rubberFootRingDiameter: 400 });
    expect(outside.notes).toContain("Der Fußkreis reicht über den Boden hinaus – den Fußkreis kleiner wählen.");
    expect(vaseNote("Der Fußkreis reicht über den Boden hinaus – den Fußkreis kleiner wählen.")).toContain("The foot circle reaches beyond the bottom");
    expect(outside.blind.filter((hole) => hole.kind === "mulde")).toHaveLength(0);
  });

  it("drain holes and recesses come together, and a hole that runs into a recess is named", () => {
    // Holes at 0°, 90°, … on a 60 mm circle; recesses at 45°, 135°, … on an 80 mm circle: both fit.
    const both = layout({ ...pot, drainHoles: 5, drainRingDiameter: 60, rubberFeet: 4, rubberFootDiameter: 5, rubberFootRingDiameter: 80, rubberFootStartAngle: 45 });
    expect(both.drains).toHaveLength(5);
    expect(both.blind.filter((hole) => hole.kind === "mulde")).toHaveLength(4);
    // The same circle and angle for both: the holes give way to the recesses.
    const clash = layout({ ...pot, drainHoles: 5, drainRingDiameter: 80, rubberFeet: 4, rubberFootDiameter: 5, rubberFootRingDiameter: 80, rubberFootStartAngle: 0 });
    expect(clash.drains).toHaveLength(1);
    const note = clash.notes.find((text) => text.startsWith("Ein Ablaufloch läuft in eine Mulde"));
    expect(note).toBeDefined();
    expect(vaseNote(note!)).toContain("A drain hole runs into a recess for a foot");
  });
});
