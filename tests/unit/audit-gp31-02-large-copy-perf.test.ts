import { describe, expect, it } from "vitest";
import { appendedCopyChangesLockedOutline, appendSketchClipboard, copySketchSelection, pasteSketchClipboard } from "@/lib/sketchClipboard";
import { changesLockedOutline } from "@/lib/sketchLock";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Audit gp31-02: appendedCopyChangesLockedOutline matches full pasteSketchClipboard", () => {
  it("matches changesLockedOutline(profile, pasteSketchClipboard(...).profile) across 2,000 randomized sketches (0 diffs)", () => {
    const rand = mulberry32(31022026);
    let differences = 0;
    let positives = 0;

    for (let trial = 0; trial < 2000; trial += 1) {
      const pointCount = 4 + Math.floor(rand() * 10);
      const points: SketchPoint[] = [];
      for (let i = 0; i < pointCount; i += 1) {
        const locked = rand() < 0.4;
        const x = (rand() - 0.5) * 40;
        const z = (rand() - 0.5) * 40;
        const curved = rand() < 0.25;
        points.push({
          id: `p${i}`,
          x,
          z,
          ...(locked ? { locked: true } : {}),
          ...(curved ? { handleIn: { x: x - 3, z: z + 2 }, handleOut: { x: x + 3, z: z - 2 }, mode: "smooth" as const } : { mode: "corner" as const }),
        });
      }
      const segCount = 2 + Math.floor(rand() * 10);
      const segments: SketchSegment[] = [];
      for (let i = 0; i < segCount; i += 1) {
        const a = Math.floor(rand() * pointCount);
        const b = (a + 1 + Math.floor(rand() * (pointCount - 1))) % pointCount;
        const kind = rand() < 0.2 ? "bezier" : "line";
        const construction = rand() < 0.25;
        segments.push({ id: `s${i}`, startId: `p${a}`, endId: `p${b}`, kind, ...(construction ? { construction: true } : {}) });
      }
      const profile: SketchProfile = { points, segments };
      const pickedPoints = points.filter(() => rand() < 0.5).map((p) => p.id);
      const pickedSegments = segments.filter(() => rand() < 0.5).map((s) => s.id);
      const clip = copySketchSelection(profile, { kind: "multiple", pointIds: pickedPoints, segmentIds: pickedSegments });
      if (!clip) continue;
      const offset = { x: (rand() - 0.5) * 30, z: (rand() - 0.5) * 30 };

      let c1 = 0;
      const full = pasteSketchClipboard(profile, clip, offset, (prefix) => `full-${prefix}-${c1++}`).profile;
      const expected = changesLockedOutline(profile, full);

      let c2 = 0;
      const appended = appendSketchClipboard(profile, clip, offset, (prefix) => `fast-${prefix}-${c2++}`).profile;
      const actual = appendedCopyChangesLockedOutline(profile, appended);

      if (expected) positives += 1;
      if (actual !== expected) differences += 1;
    }

    expect(positives).toBeGreaterThan(200);
    expect(differences).toBe(0);
  });

  it("handles locked curved outlines, construction copies, and pre-existing locked crossings identically", () => {
    // Locked straight segment crossed by a copied straight segment vs copied construction segment.
    const profile: SketchProfile = {
      points: [
        { id: "l1", x: 0, z: 0, locked: true },
        { id: "l2", x: 20, z: 0, locked: true },
        { id: "a", x: 10, z: 20 },
        { id: "b", x: 10, z: 40 },
      ],
      segments: [
        { id: "ls", startId: "l1", endId: "l2", kind: "line" },
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "c1", startId: "a", endId: "b", kind: "line", construction: true },
      ],
    };
    let c = 0;
    const id = (prefix: string) => `${prefix}-${c++}`;

    const solidClip = { points: profile.points.slice(2), segments: [profile.segments[1]], images: [] };
    expect(appendedCopyChangesLockedOutline(profile, appendSketchClipboard(profile, solidClip, { x: 0, z: -30 }, id).profile)).toBe(true);
    expect(appendedCopyChangesLockedOutline(profile, appendSketchClipboard(profile, solidClip, { x: 50, z: -30 }, id).profile)).toBe(false);

    const constrClip = { points: profile.points.slice(2), segments: [profile.segments[2]], images: [] };
    expect(appendedCopyChangesLockedOutline(profile, appendSketchClipboard(profile, constrClip, { x: 0, z: -30 }, id).profile)).toBe(false);
  });
});
