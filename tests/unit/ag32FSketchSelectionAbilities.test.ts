import { describe, expect, it } from "vitest";
import { sketchSelectionAbilities } from "@/components/SketchWorkspace";
import { curveStretches } from "@/lib/sketchCurveThroughPoints";
import { canApplySketchCornerTreatment } from "@/lib/sketchFilletChamfer";
import { isSegmentCurved } from "@/lib/sketchSegmentCurve";
import { sketchSelectedPointIds, sketchSelectedSegmentIds, sketchSelectionMovePointIds, type SketchSelection } from "@/lib/sketchSelection";
import { canSplitSketchPoint } from "@/lib/sketchSmoothHandles";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

// The bar's reading as it was before round 32: a search of the whole sketch per selected point or line.
function before(displayProfile: SketchProfile, selected: SketchSelection, curveThrough: boolean, setPointsMode: boolean) {
  const selectedCornerIds = sketchSelectedPointIds(selected);
  const selectedLines = sketchSelectedSegmentIds(selected)
    .map((id) => displayProfile.segments.find((segment) => segment.id === id))
    .filter((segment): segment is SketchSegment => Boolean(segment));
  const canCurveLines = selectedLines.some((segment) => !isSegmentCurved(displayProfile, segment));
  const canStraightenLines = selectedLines.some((segment) => isSegmentCurved(displayProfile, segment) || (segment.kind ?? "line") !== "line");
  const manyCorners = selected?.kind === "multiple" && selectedCornerIds.some((id) => canApplySketchCornerTreatment(displayProfile, id));
  const canCurveThroughPoints = selected?.kind === "multiple" && curveThrough && selectedCornerIds.length >= 3 && curveStretches(displayProfile, selectedCornerIds).length > 0;
  const multiSplitPointIds = selected?.kind === "multiple" && !selected.imageIds?.length ? sketchSelectionMovePointIds(displayProfile, selected) : [];
  const canSplitPoints = selected?.kind === "multiple" && setPointsMode && multiSplitPointIds.some((id) => {
    const point = displayProfile.points.find((entry) => entry.id === id);
    return Boolean(point && canSplitSketchPoint(point));
  });
  return { selectedLines, canCurveLines, canStraightenLines, manyCorners, canCurveThroughPoints, multiSplitPointIds, canSplitPoints };
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function randomSketch(rand: () => number): SketchProfile {
  const count = 3 + Math.floor(rand() * 14);
  const points: SketchPoint[] = Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    x: Math.round(rand() * 40),
    z: Math.round(rand() * 40),
    ...(rand() < 0.3 ? { handleIn: { x: rand() * 40, z: rand() * 40 } } : {}),
    ...(rand() < 0.3 ? { handleOut: { x: rand() * 40, z: rand() * 40 } } : {}),
    ...(rand() < 0.3 ? { mode: (["corner", "smooth", "split"] as const)[Math.floor(rand() * 3)] } : {}),
    ...(rand() < 0.1 ? { locked: true } : {}),
  }));
  // Now and then a point whose id is taken twice: the first one counts, as find did.
  if (rand() < 0.2) points.push({ ...points[0], x: points[0].x + 5 });
  const segments: SketchSegment[] = [];
  const closed = rand() < 0.6;
  for (let index = 0; index < count - (closed ? 0 : 1); index += 1) {
    segments.push({
      id: `s${index}`,
      startId: `p${index}`,
      endId: `p${(index + 1) % count}`,
      ...(rand() < 0.3 ? { kind: (["line", "bezier", "smooth"] as const)[Math.floor(rand() * 3)] } : {}),
      ...(rand() < 0.1 ? { construction: true } : {}),
    });
  }
  // Extra lines across, a line to a missing point, a loop on one point.
  if (rand() < 0.4) segments.push({ id: "x1", startId: `p${Math.floor(rand() * count)}`, endId: `p${Math.floor(rand() * count)}` });
  if (rand() < 0.2) segments.push({ id: "x2", startId: "p0", endId: "gone" });
  if (rand() < 0.2) segments.push({ id: "s0", startId: "p1", endId: "p2", kind: "bezier" });
  return { points, segments };
}

function randomSelection(rand: () => number, profile: SketchProfile): SketchSelection {
  const roll = rand();
  if (roll < 0.1) return null;
  if (roll < 0.2) return { kind: "point", id: profile.points[Math.floor(rand() * profile.points.length)].id };
  if (roll < 0.3) return { kind: "segment", id: profile.segments[Math.floor(rand() * profile.segments.length)]?.id ?? "none" };
  const pointIds = profile.points.filter(() => rand() < 0.5).map((point) => point.id);
  const segmentIds = profile.segments.filter(() => rand() < 0.5).map((segment) => segment.id);
  if (rand() < 0.2) segmentIds.push("missing");
  return { kind: "multiple", pointIds, segmentIds, ...(rand() < 0.1 ? { imageIds: ["i"] } : {}) };
}

describe("Antigravity round 32, point 14: the sketch selection bar reads the selection through maps", () => {
  it("gives what the search of the whole sketch gave, for 3,000 random sketches and selections", () => {
    const rand = random(32);
    for (let run = 0; run < 3000; run += 1) {
      const profile = randomSketch(rand);
      const selected = randomSelection(rand, profile);
      const through = rand() < 0.8;
      const split = rand() < 0.8;
      expect(sketchSelectionAbilities(profile, selected, through, split)).toEqual(before(profile, selected, through, split));
    }
  });
});
