import { describe, expect, it } from "vitest";
import { floorLayout, normalizeParams } from "@/lib/vase/vase-geometry.mjs";
import { vaseNote } from "@/lib/vaseNotes";

/*
 * The drain holes of a plant pot set in detail (Discussion #2402): a hole in the middle with its own diameter, the
 * holes around it on a circle of a chosen diameter, starting at a chosen angle, and notes that say why holes are left
 * out.
 */

const pot = { height: 120, diameter: 140, profile: "topfKlassik", body: "hohl", purpose: "topf", quality: "entwurf", drainCenter: "ja", drainStartAngle: 0 };
const drains = (settings: Record<string, unknown>) => floorLayout(settings).drains as Array<{ cx: number; cy: number; r: number }>;
const notes = (settings: Record<string, unknown>) => floorLayout(settings).notes as string[];

describe("vase drain holes", () => {
  it("puts a middle hole of its own size and the others on the circle, starting at the angle", () => {
    const holes = drains({ ...pot, drainHoles: 5, drainDiameter: 6, drainCenterDiameter: 10, drainRingDiameter: 60, drainStartAngle: 30 });
    expect(holes).toHaveLength(5);
    expect(holes[0]).toMatchObject({ cx: 0, cy: 0, r: 5 });
    for (const [k, hole] of holes.slice(1).entries()) {
      expect(hole.r).toBe(3);
      expect(Math.hypot(hole.cx, hole.cy)).toBeCloseTo(30, 6);
      expect(Math.atan2(hole.cy, hole.cx)).toBeCloseTo(((30 + 90 * k + 180) % 360 - 180) * (Math.PI / 180), 6);
    }
  });

  it("leaves the middle out on its own and keeps the count for the holes around", () => {
    const holes = drains({ ...pot, drainCenter: "nein", drainHoles: 4, drainRingDiameter: 50 });
    expect(holes).toHaveLength(4);
    for (const hole of holes) expect(Math.hypot(hole.cx, hole.cy)).toBeCloseTo(25, 6);
    // Two holes around stand opposite each other.
    const two = drains({ ...pot, drainCenter: "nein", drainHoles: 2, drainRingDiameter: 50 });
    expect(two[0].cx).toBeCloseTo(-two[1].cx, 6);
    // One hole without a middle and without a set circle sits in the middle.
    expect(drains({ ...pot, drainCenter: "nein", drainHoles: 1 })[0]).toMatchObject({ cx: 0, cy: 0 });
  });

  it("says why holes are left out: into the middle hole, too close, beyond the bottom", () => {
    const middle = notes({ ...pot, drainHoles: 5, drainDiameter: 6, drainCenterDiameter: 12, drainRingDiameter: 16 });
    expect(middle).toContain("Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens 22 mm groß wählen.");
    expect(vaseNote(middle.find((note) => note.startsWith("Die Löcher auf dem Lochkreis"))!)).toContain("The holes around run into the middle hole");
    const close = notes({ ...pot, drainCenter: "nein", drainHoles: 12, drainDiameter: 8, drainRingDiameter: 30 });
    expect(close.some((note) => note.startsWith("Auf dem Lochkreis stehen die Löcher zu dicht"))).toBe(true);
    expect(close.some((note) => note.startsWith("Nur "))).toBe(true);
    const outside = notes({ ...pot, drainHoles: 3, drainRingDiameter: 400 });
    expect(outside).toContain("Der Lochkreis reicht über den Boden hinaus – den Lochkreis kleiner wählen.");
    expect(drains({ ...pot, drainHoles: 3, drainRingDiameter: 400 })).toHaveLength(1);
  });

  it("gives the reasons on their own for the hole rows, also for a ring the bottom chooses", () => {
    // sealyons' test (Discussion #2402): middle hole 12 mm, five holes of 10 mm around it on a circle of 5 mm.
    const tested = floorLayout({ ...pot, drainHoles: 6, drainDiameter: 10, drainCenterDiameter: 12, drainRingDiameter: 5 });
    expect(tested.drains).toHaveLength(1);
    expect(tested.drainNotes).toEqual(["Die Löcher auf dem Lochkreis laufen in das Mittelloch – den Lochkreis mindestens 26 mm groß wählen."]);
    for (const note of tested.drainNotes) expect(tested.notes).toContain(note);
    expect(vaseNote(tested.drainNotes[0])).toBe("The holes around run into the middle hole – make the hole circle at least 26 mm.");
    // The count is said by the rows already, so it stays out of the reasons.
    expect(tested.drainNotes.some((note) => note.startsWith("Nur "))).toBe(false);
    // With the circle left at 0 the bottom's size chooses it; too many holes for it are explained as well.
    const crowded = floorLayout({ ...pot, drainCenter: "nein", drainHoles: 20, drainDiameter: 10, drainRingDiameter: 0 });
    expect(crowded.drains.length).toBeLessThan(20);
    expect(crowded.drainNotes.some((note) => note.startsWith("Auf dem Lochkreis stehen die Löcher zu dicht"))).toBe(true);
    // Everything fits: no reasons.
    expect(floorLayout({ ...pot, drainHoles: 5, drainDiameter: 6, drainCenterDiameter: 10, drainRingDiameter: 60 }).drainNotes).toEqual([]);
  });

  it("keeps the holes of settings saved before, and lets more than 13 holes be asked for", () => {
    // Saved before Discussion #2402: no middle diameter and no start angle; the ring starts at 0.4 rad as it did.
    const old = normalizeParams({ drainHoles: 5, drainDiameter: 9 });
    expect(old).toMatchObject({ drainCenter: "ja", drainCenterDiameter: 9, drainRingDiameter: 0 });
    expect(old.drainStartAngle).toBeCloseTo(22.918, 3);
    const fresh = normalizeParams({});
    expect(fresh).toMatchObject({ drainCenter: "ja", drainCenterDiameter: 6, drainRingDiameter: 0, drainStartAngle: 0 });
    expect(normalizeParams({ drainHoles: 20 }).drainHoles).toBe(20);
    const saved = drains({ height: 120, diameter: 140, profile: "topfKlassik", body: "hohl", purpose: "topf", quality: "entwurf", drainHoles: 3, drainDiameter: 6 });
    expect(Math.atan2(saved[1].cy, saved[1].cx)).toBeCloseTo(0.4, 6);
  });
});
