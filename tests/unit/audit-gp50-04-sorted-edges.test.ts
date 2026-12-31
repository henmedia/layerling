import { describe, expect, it } from "vitest";
import { DirectedEdgeTable, sortedEdges } from "@/lib/edgeTable";
import { closeSeams } from "@/lib/meshSeams";

/** A small seeded generator, so a failure can be run again. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

/** What the table says: the last edge that runs from one corner to the other. */
function byTable(faces: readonly number[]) {
  const table = new DirectedEdgeTable(faces.length);
  const last = new Int32Array(table.capacity).fill(-1);
  faces.forEach((from, at) => {
    last[table.slot(from, faces[at % 3 === 2 ? at - 2 : at + 1])] = at;
  });
  return (from: number, to: number) => {
    const slot = table.find(from, to);
    return slot < 0 ? -1 : last[slot];
  };
}

describe("the edges of a whole mesh sorted by their corner", () => {
  it("finds what the edge table finds, edges run twice the same way and faces shrunk to a line included", () => {
    let twice = 0, alone = 0, met = 0, sorted = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const random = seeded(seed);
      const corners = 6 + Math.floor(random() * 40);
      const faces = Array.from({ length: 3 * Math.floor(1 + random() * corners * 2) }, () => Math.floor(random() * corners));
      const edges = sortedEdges(faces, corners);
      if (!edges) continue;
      sorted += 1;
      const table = byTable(faces);
      for (let at = 0; at < faces.length; at += 1) {
        const from = faces[at], to = faces[at % 3 === 2 ? at - 2 : at + 1];
        const same = edges.find(from, to);
        const across = edges.find(to, from);
        expect(same, `seed ${seed}`).toBe(table(from, to));
        expect(across, `seed ${seed}`).toBe(table(to, from));
        if (same !== at) twice += 1;
        if (across < 0) alone += 1;
        else met += 1;
      }
    }
    expect(Math.min(sorted, twice, alone, met)).toBeGreaterThan(200);
  });

  it("leaves a fan of thousands of faces to the table, and its seams close as ever", () => {
    const count = 20_000;
    const positions: number[] = [];
    const rim = (at: number) => [Math.cos((at / count) * 2 * Math.PI) * 400, 0, Math.sin((at / count) * 2 * Math.PI) * 400];
    for (let at = 0; at < count; at += 1) {
      const here = rim(at), next = rim((at + 1) % count);
      positions.push(0, 5, 0, ...next, ...here, 0, -5, 0, ...here, ...next);
    }
    const faces = Array.from({ length: positions.length / 3 }, (_, corner) => corner);
    const closed = closeSeams(positions, faces, 1e-6);
    expect(closed.closed).toBe(true);
    expect(closed.faces.length).toBe(count * 6);
    expect(sortedEdges(closed.faces, count + 2)).toBeNull();
    const open = closeSeams(positions.slice(9), faces.slice(3), 1e-6);
    expect(open.closed).toBe(false);
  });
});
