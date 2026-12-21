import { describe, expect, it } from "vitest";
import { createThreadGeometry, threadCollarDiameterLimits, threadFootprintPatch, threadNaturalFootprint, threadNaturalHeight, threadNutSizeLimits, threadSettings, type ThreadShapeFields } from "@/lib/threadGeometry";

/* A round nut (Discussion #2775): a plain ring round the thread, with a diameter of its own. */

const nut = { threadRole: "nut" as const, threadHead: "round" as const };

/** Edges of the display mesh without a partner. */
function openEdges(fields: ThreadShapeFields) {
  const settings = threadSettings(fields);
  const footprint = threadNaturalFootprint(settings);
  const p = createThreadGeometry({ ...fields, width: footprint.width, depth: footprint.depth, height: threadNaturalHeight(settings) }).getAttribute("position").array as Float32Array;
  const key = (at: number) => `${p[at]},${p[at + 1]},${p[at + 2]}`;
  const edges = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let side = 0; side < 3; side += 1) {
      const edge = `${corners[side]}|${corners[(side + 1) % 3]}`;
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  return [...edges].filter(([edge, count]) => {
    const [from, to] = edge.split("|");
    return count !== (edges.get(`${to}|${from}`) ?? 0);
  }).length;
}

describe("round nut", () => {
  it("is as wide as the hexagon across flats until set", () => {
    const footprint = threadNaturalFootprint(threadSettings({ ...nut, threadDiameter: 8, threadPitch: 1.25 }));
    expect(footprint.width).toBeCloseTo(13);
    expect(footprint.depth).toBeCloseTo(13);
  });

  it("takes a diameter of its own and keeps the thread", () => {
    const settings = threadSettings({ ...nut, threadDiameter: 8, threadPitch: 1.25, threadNutSize: 40 });
    expect(threadNaturalFootprint(settings).width).toBeCloseTo(40);
    expect(settings.diameter).toBe(8);
  });

  it("never gets narrower than its bore and stays closed across its range", () => {
    for (const threadDiameter of [3, 8, 40]) {
      const limits = threadNutSizeLimits(threadSettings({ ...nut, threadDiameter }));
      expect(limits.min).toBeGreaterThan(threadDiameter);
      for (const threadNutSize of [0, 1e4]) {
        expect(openEdges({ ...nut, threadDiameter, threadNutSize, threadClearance: 1, threadChamfer: 1, threadCollarHeight: 2 })).toBe(0);
      }
    }
  }, 60_000);

  it("stays unstretched after a pull at its handles, its width never set", () => {
    for (const [threadDiameter, factor] of [[3, 5], [8, 2], [20, 0.25]]) {
      const fields = { ...nut, threadDiameter };
      const natural = threadNaturalFootprint(threadSettings(fields));
      const patch = threadFootprintPatch({ ...fields, width: natural.width * factor, depth: natural.depth * factor })!;
      expect(threadNaturalFootprint(threadSettings({ ...fields, ...patch })).width).toBeCloseTo(patch.width!, 6);
    }
  });

  it("keeps the collar inside its rim when it is barely wider than the wall round the collar", () => {
    for (const threadDiameter of [8, 40]) {
      const fields = { ...nut, threadDiameter, threadCollarHeight: 2, threadNutSize: threadDiameter * 1.3 + 0.4001, threadChamfer: 0 };
      expect(threadCollarDiameterLimits(threadSettings(fields)).min).toBeLessThanOrEqual(threadSettings(fields).nutSize - 0.05 + 1e-9);
    }
  });

  it("leaves a screw with the cylinder head", () => {
    expect(threadSettings({ threadRole: "screw", threadHead: "round" }).head).toBe("cylinder");
  });
});
