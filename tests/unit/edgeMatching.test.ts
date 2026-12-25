import { describe, expect, it } from "vitest";
import { hollowWallBands, matchingEdgeIds, sameNumberedEdgeIds } from "@/lib/edgeMatching";
import type { CadModifierEdge } from "@/lib/cadModifierTypes";
import { shellGridFloor } from "@/lib/shellGridLimits";
import { shellStackFloor, shellStackRoom } from "@/lib/shellStackLimits";
import type { EdgeTreatmentFeature, WorkplaneShape } from "@/types/layerling";

const ring = (id: number, rx: number, rz: number, y: number, start = 0): CadModifierEdge => ({
  id,
  points: Array.from({ length: 17 }, (_, index) => {
    const turn = start + (index / 16) * Math.PI * 2;
    return [Math.cos(turn) * rx, y, Math.sin(turn) * rz];
  }).flat(),
  display: true,
  selectable: true,
  angle: 90,
  boundary: false,
  manifold: true,
});
const seam = (id: number, x: number): CadModifierEdge => ({ ...ring(id, 0, 0, 0), points: [x, 0, 0, x, 15, 0, x, 30, 0] });

describe("finding the edges of a rebuilt body again (forum, 621213)", () => {
  // As the kernel numbered them: the round tube starts with its top rim, the oval one with its seam.
  const round = [ring(0, 20, 20, 30), seam(1, 20), ring(2, 20, 20, 0), ring(3, 18, 18, 30), seam(4, 18), ring(5, 18, 18, 0)];
  const oval = [seam(0, 30), ring(1, 30, 20, 30, Math.PI), ring(2, 30, 20, 0), ring(3, 28, 18, 0), seam(4, 28), ring(5, 28, 18, 30)];
  const all = (edges: CadModifierEdge[]) => edges.map((edge) => edge.id);

  it("finds the top outer rim of a tube stretched into an oval", () => {
    expect(matchingEdgeIds(round, [0], oval, all(oval))).toEqual([1]);
    expect(matchingEdgeIds(round, [0, 3], oval, all(oval))).toEqual([1, 5]);
  });

  it("finds nothing when the edge is not there any more", () => {
    expect(matchingEdgeIds(round, [0], oval, [0, 2, 3, 4])).toBeNull();
    expect(matchingEdgeIds(round, [9], oval, all(oval))).toBeNull();
  });
});

describe("finding the edges again after an older fillet got another size (Discussion #175)", () => {
  const edge = (id: number, points: number[]): CadModifierEdge => ({ id, points, display: true, selectable: true, angle: 90, boundary: false, manifold: true });
  /** The top rim of a 40 x 30 x 20 box whose four upright edges are rounded with this radius: four straight edges of two points each, four arcs. */
  const rim = (radius: number, firstId = 0) => {
    const w = 20, d = 15, y = 20;
    const arc = (cx: number, cz: number, from: number) => Array.from({ length: 9 }, (_, index) => {
      const turn = from + (index / 8) * (Math.PI / 2);
      return [cx + Math.cos(turn) * radius, y, cz + Math.sin(turn) * radius];
    }).flat();
    return [
      edge(firstId, [-w + radius, y, -d, w - radius, y, -d]),
      edge(firstId + 1, arc(w - radius, -d + radius, -Math.PI / 2)),
      edge(firstId + 2, [w, y, -d + radius, w, y, d - radius]),
      edge(firstId + 3, arc(w - radius, d - radius, 0)),
      edge(firstId + 4, [w - radius, y, d, -w + radius, y, d]),
      edge(firstId + 5, arc(-w + radius, d - radius, Math.PI / 2)),
      edge(firstId + 6, [-w, y, d - radius, -w, y, -d + radius]),
      edge(firstId + 7, arc(-w + radius, -d + radius, Math.PI)),
      // The bottom rim, so that the frame of all edges is the box.
      edge(firstId + 8, [-w, 0, -d, w, 0, -d, w, 0, d, -w, 0, d, -w, 0, -d]),
    ];
  };
  const ids = (edges: CadModifierEdge[]) => edges.map((item) => item.id);

  it("follows the rim when the radius grows from 3 to 7 mm, where point to point the straight edges are gone", () => {
    const before = rim(3);
    // Numbered otherwise, as a rebuilt body may be.
    const after = rim(7, 20);
    const top = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(matchingEdgeIds(before, top, after, ids(after))).toBeNull();
    expect(matchingEdgeIds(before, top, after, ids(after), true)).toEqual([20, 21, 22, 23, 24, 25, 26, 27]);
    // And back, to a smaller radius.
    expect(matchingEdgeIds(after, [20, 22, 24, 26], before, ids(before), true)).toEqual([0, 2, 4, 6]);
  });

  it("still finds nothing for an edge that is gone: a radius that swallows the short sides", () => {
    const before = rim(3);
    const after = rim(15, 20).filter((item) => item.id !== 22 && item.id !== 26);
    expect(matchingEdgeIds(before, [2], after, ids(after), true)).toBeNull();
  });

  it("does not take an edge twice", () => {
    const before = rim(3);
    const after = rim(4, 20);
    const matched = matchingEdgeIds(before, [0, 1, 2, 3, 4, 5, 6, 7], after, ids(after), true);
    expect(new Set(matched).size).toBe(8);
  });
});

describe("a round rim cut into other pieces on the other body (gp33-107)", () => {
  type Numbers = [number, number, number];
  const edge = (id: number, points: number[]): CadModifierEdge => ({ id, points, display: true, selectable: true, angle: 90, boundary: false, manifold: true });
  const line = (id: number, a: Numbers, b: Numbers) => edge(id, [...a, ...b]);
  /** Part of a circle round an upright axis, from one angle to another in degrees; `wave`: as far as the rim of a mesh of 16 sides swings, a share of the radius. */
  const round = (id: number, radius: number, y: number, from = 0, to = 360, x = 0, wave = 0) => edge(id, Array.from({ length: 33 }, (_, i) => {
    const degrees = from + ((to - from) * i) / 32;
    const angle = (degrees * Math.PI) / 180;
    const r = radius * (1 - wave * (1 - Math.cos((degrees * 16 * Math.PI) / 180)) / 2);
    return [x + r * Math.cos(angle), y, r * Math.sin(angle)];
  }).flat());
  const plate = [line(0, [-50, 0, -40], [50, 0, -40]), line(1, [-50, 0, 40], [50, 0, 40]), line(2, [-50, 20, -40], [50, 20, -40]), line(3, [-50, 20, 40], [50, 20, 40])];
  /** A rim in two halves, numbered `id` and `id + 1`, the second drawn backwards. */
  const halves = (id: number, radius: number, y: number, x = 0, wave = 0, from = 0) => [round(id, radius, y, from, from + 180, x, wave), round(id + 1, radius, y, from + 360, from + 180, x, wave)];
  const ids = (edges: CadModifierEdge[]) => edges.map((item) => item.id);
  const both = [true, false];
  const find = (before: CadModifierEdge[], picked: number[], after: CadModifierEdge[], along: boolean, among = ids(after)) => matchingEdgeIds(before, picked, after, among, along)?.sort((a, b) => a - b) ?? null;

  const circles = [...plate, round(4, 10, 20), round(5, 10, 0), round(6, 14, 20)];
  const arcs = [...plate, ...halves(10, 10, 20), ...halves(12, 10, 0), ...halves(14, 14, 20)];

  it.each(both)("finds all pieces for all pieces (along: %s)", (along) => {
    expect(find(circles, [4], arcs, along)).toEqual([10, 11]);
    expect(find(circles, [6, 5], arcs, along)).toEqual([12, 13, 14, 15]);
    expect(find(arcs, [11, 10], circles, along)).toEqual([4]);
    expect(find(arcs, [14, 12, 15, 13, 0], circles, along)).toEqual([0, 5, 6]);
    // Cut alike on both bodies, each piece is found as ever.
    expect(find(arcs, [10, 13], arcs, along)).toEqual([10, 13]);
  });

  it.each(both)("finds nothing rather than a half (along: %s)", (along) => {
    expect(find(arcs, [10], circles, along)).toBeNull();
    expect(find(circles, [4], arcs, along, ids(arcs).filter((id) => id !== 11))).toBeNull();
  });

  it.each(both)("half a rim, the bow of a D-shaped hole or a quarter never stands for a whole circle, nor the other way round (along: %s)", (along) => {
    for (const [radius, to] of [[10, 180], [10, 240], [5, 90], [2, 180]]) {
      const [from, part] = [[...plate, round(4, radius, 20)], [...plate, round(20, radius, 20, 0, to)]];
      expect(find(from, [4], part, along), `${radius} mm, ${to} degrees`).toBeNull();
      expect(find(part, [20], from, along), `${to} degrees of ${radius} mm`).toBeNull();
    }
  });

  it.each(both)("a rim cut by a notch: all that is left of it, or nothing (along: %s)", (along) => {
    const notched = [...plate, round(20, 10, 20, 5, 180), round(21, 10, 20, 180, 355), line(22, [9.96, 20, 0.87], [9.96, 20, -0.87]), round(23, 10, 0)];
    expect(find(circles, [4], notched, along)).toEqual([20, 21]);
    expect(find(notched, [20, 21], circles, along)).toEqual([4]);
    expect(find(notched, [20], circles, along)).toBeNull();
    // Two notches part it into two pieces that do not touch: nothing tells that they are one rim.
    const parted = [...plate, round(20, 10, 20, 10, 170), round(21, 10, 20, 190, 260), round(22, 10, 20, 260, 350), round(23, 10, 0)];
    expect(find(circles, [4], parted, along)).toBeNull();
    expect(find(parted, [20, 21, 22], circles, along)).toBeNull();
    expect(find(parted, [21, 22], parted, along)).toEqual([21, 22]);
  });

  it.each(both)("does not take the rim next to one that is gone (along: %s)", (along) => {
    for (const other of [10.5, 9.6]) {
      const before = [...plate, ...halves(10, 10, 20), ...halves(12, other, 20)];
      const after = [...plate, round(22, other, 20)];
      expect(find(before, [10, 11], after, along)).toBeNull();
      expect(find(before, [12, 13], after, along)).toEqual([22]);
      expect(find([...plate, round(4, 10, 20), round(5, other, 20)], [4], [...plate, ...halves(22, other, 20)], along)).toBeNull();
    }
  });

  it.each(both)("does not run over a low step from one rim to the next (along: %s)", (along) => {
    // Two rims 0.05 mm apart in height, their seams between them, on 16 sides.
    const seams = [line(24, [10, 20, 0], [10, 19.95, 0]), line(25, [-10, 20, 0], [-10, 19.95, 0])];
    const after = [...plate, ...seams, ...halves(20, 10, 20, 0, 0.0112), ...halves(22, 10, 19.95, 0, 0.0112)];
    const before = [...plate, round(4, 10, 20), round(5, 10, 19.95)];
    expect(find(before, [4], after, along)).toEqual([20, 21]);
    expect(find(before, [5], after, along)).toEqual([22, 23]);
    expect(find(after, [20, 21], before, along)).toEqual([4]);
  });

  it.each(both)("arcs for arcs go edge by edge as ever: D-shaped hole, slot, rims cut into two and three (along: %s)", (along) => {
    const bow = [...plate, round(10, 10, 20, 60, 180), round(11, 10, 20, 300, 180), line(12, [5, 20, 8.66], [5, 20, -8.66])];
    expect(find(bow, [10, 12], bow, along)).toEqual([10, 12]);
    // Both halves of the bow, one piece now: each edge needs one of its own.
    expect(find(bow, [10, 11], [...plate, round(4, 10, 20, 60, 300), line(5, [5, 20, 8.66], [5, 20, -8.66])], along)).toBeNull();
    const slot = [...plate, round(10, 10, 20, -90, 0, 15), round(11, 10, 20, 0, 90, 15), round(12, 10, 20, 90, 270, -15), line(13, [-15, 20, 10], [15, 20, 10])];
    expect(find(slot, [10, 11, 12], slot, along)).toEqual([10, 11, 12]);
    // A thin wall that grows a little, a circle elsewhere on both bodies.
    const thin = (inner: number) => [...plate, round(8, 6, 0, 0, 360, 30), ...halves(10, 10, 20), ...halves(12, inner, 20)];
    expect(find(thin(9.6), [0, 10, 13], thin(9.5), along)).toEqual([0, 10, 13]);
  });

  it.each(both)("a wide thin tube: both rims lie close by, each finds its own (along: %s)", (along) => {
    const before = [...plate, ...halves(10, 35, 20), ...halves(12, 34.2, 20)];
    const after = [...plate, round(4, 35, 20), round(5, 34.2, 20)];
    expect(find(before, [10, 11], after, along)).toEqual([4]);
    expect(find(before, [12, 13], after, along)).toEqual([5]);
    expect(find(after, [5], before, along)).toEqual([12, 13]);
  });

  it.each(both)("two holes that touch, cut where they touch (along: %s)", (along) => {
    const before = [...plate, round(4, 10, 20, 0, 360, -10), round(5, 10, 20, 180, 540, 10)];
    const after = [...plate, ...halves(10, 10, 20, -10), ...halves(12, 10, 20, 10)];
    expect(find(before, [4], after, along)).toEqual([10, 11]);
    expect(find(before, [5], after, along)).toEqual([12, 13]);
    expect(find(after, [12, 13], before, along)).toEqual([5]);
  });

  it.each(both)("two rims lying on each other tell nothing (along: %s)", (along) => {
    const after = [...plate, ...halves(10, 10, 20), ...halves(12, 10, 20)];
    expect(find([...plate, round(4, 10, 20)], [4], after, along)).toBeNull();
    expect(find(after, [10, 11], [...plate, round(4, 10, 20)], along)).toBeNull();
  });
});

describe("the edges of a body built anew from its changed sketch, by their numbers (#1804)", () => {
  const edge = (id: number, points: number[], selectable = true): CadModifierEdge => ({ id, points, display: true, selectable, angle: 90, boundary: false, manifold: true });
  const arc = (id: number) => edge(id, [0, 0, 0, 1, 0, 1, 2, 0, 1.5, 3, 0, 1]);
  const before = [edge(0, [0, 0, 0, 10, 0, 0]), edge(1, [10, 0, 0, 10, 0, 8]), arc(2), edge(3, [0, 0, 8, 0, 0, 0])];
  // The same body with a corner dragged far out: no edge lies where it lay, each is still the one its number names.
  const after = [edge(0, [0, 0, 0, 30, 0, 5]), edge(1, [30, 0, 5, 12, 0, 25]), arc(2), edge(3, [0, 0, 25, 0, 0, 0])];
  const ids = (edges: CadModifierEdge[]) => edges.map((item) => item.id);

  it("takes the picked edges under their numbers when both bodies have as many edges", () => {
    expect(sameNumberedEdgeIds(before, [1, 3], after, ids(after), ids(before))).toEqual([1, 3]);
    expect(sameNumberedEdgeIds(before, [2], after, ids(after), ids(before))).toEqual([2]);
    // Lying where they lay, the dragged edges would not be found.
    expect(matchingEdgeIds(before, [1], after, ids(after), true)).toBeNull();
  });

  it("gives up when the body has another number of edges, or an edge is of another kind or cannot be picked", () => {
    expect(sameNumberedEdgeIds(before, [1], [...after, edge(4, [0, 0, 0, 1, 1, 1])], [0, 1, 2, 3, 4], ids(before))).toBeNull();
    const curvedNow = after.map((item) => (item.id === 1 ? { ...arc(1) } : item));
    expect(sameNumberedEdgeIds(before, [1], curvedNow, ids(curvedNow), ids(before))).toBeNull();
    expect(sameNumberedEdgeIds(before, [1], after, [0, 2, 3], ids(before))).toBeNull();
  });

  it("passes over an edge that could not be picked on the old body either, and has nothing to give when none is left", () => {
    expect(sameNumberedEdgeIds(before, [1, 3], after, ids(after), [1])).toEqual([1]);
    expect(sameNumberedEdgeIds(before, [3], after, ids(after), [1])).toBeNull();
  });
});

describe("finding the edges of a hollow body again after a resize (issue #2768)", () => {
  type Named = CadModifierEdge & { name: string };
  /** A channel along x, hollowed with its top and both ends open, its edges as the kernel gives them: straight, two points each. */
  const channel = (height: number, depth: number, wall: number, { floor = wall, length = 10, firstId = 0 } = {}): Named[] => {
    const x = length / 2, out = depth / 2, inner = out - wall;
    const lines: Array<[string, number[]]> = [];
    for (const s of [-1, 1]) {
      lines.push([`outside bottom ${s}`, [-x, 0, s * out, x, 0, s * out]], [`outside top ${s}`, [-x, height, s * out, x, height, s * out]]);
      lines.push([`inside top ${s}`, [-x, height, s * inner, x, height, s * inner]], [`inside bottom ${s}`, [-x, floor, s * inner, x, floor, s * inner]]);
      for (const e of [-1, 1]) {
        lines.push([`end outside ${s} ${e}`, [e * x, 0, s * out, e * x, height, s * out]], [`end inside ${s} ${e}`, [e * x, floor, s * inner, e * x, height, s * inner]]);
        lines.push([`end rim ${s} ${e}`, [e * x, height, s * out, e * x, height, s * inner]]);
      }
    }
    for (const e of [-1, 1]) lines.push([`end bottom ${e}`, [e * x, 0, -out, e * x, 0, out]], [`end floor ${e}`, [e * x, floor, -inner, e * x, floor, inner]]);
    return lines.map(([name, points], index) => ({ id: firstId + index, name, points, display: true, selectable: true, angle: 90, boundary: false, manifold: true }));
  };
  const hollow = (wall: number, more: Partial<EdgeTreatmentFeature> = {}, shape: Partial<WorkplaneShape> = {}) => ({
    rotation: 0, rotationX: 0, rotationZ: 0, edgeTreatments: [{ kind: "shell", amount: wall, edgeCount: 0, ...more }], ...shape,
  }) as unknown as WorkplaneShape;
  /** The names of the edges found for the picked ones, or null. */
  const found = (old: Named[], fresh: Named[], pick: (name: string) => boolean, bands = hollowWallBands(hollow(1), hollow(1))) => {
    const ids = matchingEdgeIds(old, old.filter((edge) => pick(edge.name)).map((edge) => edge.id), fresh, fresh.map((edge) => edge.id), false, bands);
    return ids?.map((id) => fresh.find((edge) => edge.id === id)!.name) ?? null;
  };
  const names = (edges: Named[], pick: (name: string) => boolean) => edges.map((edge) => edge.name).filter(pick);
  const every = () => true;
  const inside = (name: string) => name.includes("inside");

  it("finds every edge of a channel 6 mm high with a floor of 1 mm made 4.5, 3 or 12 mm high", () => {
    const old = channel(6, 10, 1);
    for (const height of [4.5, 3, 12, 40]) {
      const fresh = channel(height, 10, 1, { firstId: 50 });
      expect(found(old, fresh, every)).toEqual(names(old, every));
    }
    // Without the walls' thickness the floor counted as gone, and the body kept its squashed walls.
    expect(matchingEdgeIds(old, old.map((edge) => edge.id), channel(4.5, 10, 1), old.map((edge) => edge.id))).toBeNull();
  });

  it("takes the inner edges of a channel made half as deep, not the outer ones they now lie next to", () => {
    const old = channel(40, 60, 2, { length: 80 });
    const fresh = channel(40, 30, 2, { length: 80 });
    const bands = hollowWallBands(hollow(2), hollow(2));
    expect(found(old, fresh, inside, bands)).toEqual(names(old, inside));
    expect(found(old, fresh, inside, null)).not.toEqual(names(old, inside));
  });

  it("knows a floor thicker than half the body, and walls hollowed again with another thickness", () => {
    const thick = hollowWallBands(hollow(1, { shellFloor: 4 }), hollow(1, { shellFloor: 4 }));
    const old = channel(6, 10, 1, { floor: 4 });
    expect(found(old, channel(9, 10, 1, { floor: 4 }), every, thick)).toEqual(names(old, every));
    const thin = channel(20, 20, 1);
    expect(found(thin, channel(20, 20, 4), every, hollowWallBands(hollow(1), hollow(4)))).toEqual(names(thin, every));
  });

  it("finds the edges over a floor that reaches almost up to the open top", () => {
    const deep = hollowWallBands(hollow(2, { shellFloor: 4, openings: "top" }), hollow(2, { shellFloor: 4, openings: "top" }));
    const old = channel(6, 20, 2, { floor: 4 });
    expect(found(old, channel(12, 20, 2, { floor: 4 }), every, deep)).toEqual(names(old, every));
    const closed = hollowWallBands(hollow(2, { shellFloor: 4 }), hollow(2, { shellFloor: 4 }));
    expect(closed?.[0][1].old).toEqual([4, 2]);
    expect(hollowWallBands(hollow(2, { openings: "bottom" }), hollow(2, { openings: "bottom" }))?.[0][1].old).toEqual([0, 2]);
  });

  it("takes the floor as thick as the kernel makes it with sockets in it or a foot to stack on", () => {
    const floor = (more: Partial<EdgeTreatmentFeature>) => hollowWallBands(hollow(2, { openings: "top", ...more }), hollow(2, { openings: "top", ...more }))![0][1].old[0];
    expect(floor({ shellGrid: { cells: 1 } })).toBeCloseTo(shellGridFloor(null), 6);
    expect(floor({ shellGrid: { cells: 1, magnets: true } })).toBeCloseTo(shellGridFloor({ magnets: true }), 6);
    expect(floor({ shellStack: 3 })).toBeCloseTo(shellStackFloor(3, 2), 6);
    // The floor of a hollow foot is a wall thick, but the foot round it widens up to where a solid one ends.
    expect(floor({ shellStack: 3, shellStackFoot: { hollow: true } })).toBeCloseTo(shellStackFloor(3, 2), 6);
    const top = (more: Partial<EdgeTreatmentFeature>) => hollowWallBands(hollow(2, { openings: "top", ...more }), hollow(2, { openings: "top", ...more }))![0][1].old[1];
    expect(top({ shellStack: 3 })).toBe(0);
    expect(top({ shellStack: 3, shellDividers: { x: 1, z: 0 } })).toBeCloseTo(shellStackRoom(3), 6);
    expect(top({ shellStack: 3, shellDividers: { x: 1, z: 0 }, shellGrid: { cells: 1 } })).toBe(0);
    expect(floor({ shellStack: 3, shellGrid: { cells: 1 } })).toBeCloseTo(shellStackFloor(3, 2) - 1.2 + shellGridFloor(null), 6);
    // Socket steps at 4.05 mm and socket rims at 6.2 mm, in a box made twice as high: taken for a floor of 2 mm, the steps were found at the rims.
    const sockets = (height: number) => [ring(0, 25, 25, 0), ring(1, 25, 25, height), ring(2, 19, 19, 4.05), ring(3, 20, 20, 6.2)];
    const bands = hollowWallBands(hollow(2, { openings: "top", shellGrid: { cells: 1 } }), hollow(2, { openings: "top", shellGrid: { cells: 1 } }));
    for (const [from, to] of [[20, 40], [40, 20]]) {
      for (const id of [2, 3]) expect(matchingEdgeIds(sockets(from), [id], sockets(to), [0, 1, 2, 3], false, bands)).toEqual([id]);
    }
  });

  it("tells the two rims of a tube apart when it is made a third as wide", () => {
    const tube = (radius: number) => [ring(0, radius, radius, 30), ring(1, radius - 2, radius - 2, 30), ring(2, radius - 2, radius - 2, 2), ring(3, radius, radius, 0)];
    const bands = hollowWallBands(hollow(2), hollow(2));
    for (const [from, to] of [[60, 20], [20, 60], [30, 10], [20, 21]]) {
      for (const id of [0, 1, 2, 3]) expect(matchingEdgeIds(tube(from), [id], tube(to), [0, 1, 2, 3], false, bands)).toEqual([id]);
    }
  });

  it("gives nothing rather than the edge of the other side of the wall", () => {
    const old = channel(40, 60, 2, { length: 80 });
    const fresh = channel(40, 60, 2, { length: 80 }).filter((edge) => !inside(edge.name));
    expect(found(old, fresh, (name) => name === "inside top 1", hollowWallBands(hollow(2), hollow(2)))).toBeNull();
    // Turned by 45 degrees nothing is known of where the walls lie: still no wrong edge.
    expect(found(old, fresh, (name) => name === "inside top 1", [])).toBeNull();
  });

  it("knows the walls only of a body hollowed as it stands, straight along the axes", () => {
    expect(hollowWallBands(hollow(1), hollow(1))).toHaveLength(1);
    expect(hollowWallBands(hollow(1, {}, { rotation: 90 }), hollow(1, {}, { rotation: 90 }))).toHaveLength(1);
    expect(hollowWallBands(hollow(1, {}, { rotation: 45 }), hollow(1, {}, { rotation: 45 }))).toEqual([]);
    expect(hollowWallBands(hollow(1, {}, { rotationX: 90 }), hollow(1, {}, { rotationX: 90 }))).toEqual([]);
    const baked = hollow(1, {}, { edgeTreatmentHistory: [{ id: "a", createdAt: 0, feature: { kind: "shell", amount: 1, edgeCount: 0 }, before: { rotation: 30 } }] } as unknown as Partial<WorkplaneShape>);
    expect(hollowWallBands(hollow(1), baked)).toEqual([]);
    // A body that is not hollow is looked at as before.
    expect(hollowWallBands({ edgeTreatments: [] } as unknown as WorkplaneShape, hollow(1))).toBeNull();
    // An edge rounded after the hollowing puts the next one its radius further in.
    const twice = hollow(1, {}, { edgeTreatments: [{ kind: "shell", amount: 1, edgeCount: 0 }, { kind: "fillet", amount: 2, edgeCount: 4 }] } as Partial<WorkplaneShape>);
    expect(hollowWallBands(twice, twice)?.map((bands) => bands[0].old[0])).toEqual([1, 3]);
    // Several of them, side by side or on top of each other, and one that grows along its edge.
    const thrice = hollow(1, {}, { edgeTreatments: [{ kind: "shell", amount: 1, edgeCount: 0 }, { kind: "chamfer", amount: 2, edgeCount: 4 }, { kind: "fillet", amount: 0.5, endAmount: 3, edgeCount: 1 }] } as Partial<WorkplaneShape>);
    expect(hollowWallBands(thrice, thrice)?.map((bands) => bands[0].old[0])).toEqual([1, 4, 6]);
  });
});
