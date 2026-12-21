import { describe, expect, it } from "vitest";
import { sameNumberedEdgeIds, matchingEdgeIds } from "@/lib/edgeMatching";
import { toggledFaces } from "@/lib/cadFaceWall";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";

function makeEdges(count: number): CadModifierEdge[] {
  const edges: CadModifierEdge[] = [];
  for (let i = 0; i < count; i++) {
    edges.push({
      id: i + 1,
      points: i % 3 === 0 ? [i, 0, 0, i, 1, 0, i, 2, 0, i, 3, 0] : [i, 0, 0, i, 1, 0],
      dihedralAngle: 90,
      length: 1,
      faceIds: [i, i + 1],
    } as unknown as CadModifierEdge);
  }
  return edges;
}

function oldSameNumberedEdgeIds(
  oldEdges: readonly CadModifierEdge[],
  pickedIds: readonly number[],
  newEdges: readonly CadModifierEdge[],
  candidateIds: readonly number[],
  oldCandidateIds: readonly number[],
): number[] | null {
  if (oldEdges.length !== newEdges.length) return null;
  const straight = (edge: CadModifierEdge) => edge.points.length <= 6;
  const matched: number[] = [];
  for (const id of pickedIds) {
    if (!oldCandidateIds.includes(id)) continue;
    const before = oldEdges.find((edge) => edge.id === id);
    const after = newEdges.find((edge) => edge.id === id);
    if (!before || !after || !candidateIds.includes(id) || straight(before) !== straight(after)) return null;
    matched.push(id);
  }
  return matched.length ? matched : null;
}

function oldToggledFaces(picked: number[], faces: number[]) {
  const missing = faces.filter((id) => !picked.includes(id));
  return missing.length > 0 ? [...picked, ...missing] : picked.filter((id) => !faces.includes(id));
}

describe("C15 Set/Map lookups match previous array scans exactly (audit gp10-08)", () => {
  it("sameNumberedEdgeIds matches old implementation across 500 random cases and runs fast at 5,000 edges", () => {
    let seed = 42;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const base = makeEdges(40);
    for (let t = 0; t < 500; t++) {
      const oldCand = base.filter(() => rand() > 0.2).map((e) => e.id);
      const newCand = base.filter(() => rand() > 0.2).map((e) => e.id);
      const picked = base.filter(() => rand() > 0.4).map((e) => e.id);
      const changed = rand() > 0.8
        ? base.map((e, i) => (i === 5 ? ({ ...e, points: [0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0] } as unknown as CadModifierEdge) : e))
        : base;
      expect(sameNumberedEdgeIds(base, picked, changed, newCand, oldCand))
        .toEqual(oldSameNumberedEdgeIds(base, picked, changed, newCand, oldCand));
    }

    const edges5k = makeEdges(5000);
    const ids5k = edges5k.map((e) => e.id);
    const t0 = performance.now();
    const res = sameNumberedEdgeIds(edges5k, ids5k, edges5k, ids5k, ids5k);
    const ms = performance.now() - t0;
    expect(res?.length).toBe(5000);
    expect(ms).toBeLessThan(20);
  });

  it("toggledFaces matches old implementation across 500 random cases and runs fast at 5,000 faces", () => {
    let seed = 99;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let t = 0; t < 500; t++) {
      const picked = Array.from({ length: 20 }, (_, i) => i).filter(() => rand() > 0.5);
      const faces = Array.from({ length: 20 }, (_, i) => i).filter(() => rand() > 0.5);
      expect(toggledFaces(picked, faces)).toEqual(oldToggledFaces(picked, faces));
    }

    const faces5k = Array.from({ length: 5000 }, (_, i) => i);
    const t0 = performance.now();
    const res = toggledFaces(faces5k, faces5k);
    const ms = performance.now() - t0;
    expect(res).toEqual([]);
    expect(ms).toBeLessThan(20);
  });

  it("matchingEdgeIds finds identical edges after Set/Map lookup", () => {
    const edges = makeEdges(50);
    const ids = edges.map((e) => e.id);
    expect(matchingEdgeIds(edges, [1, 10, 25, 50], edges, ids, false)).toEqual([1, 10, 25, 50]);
  });
});
