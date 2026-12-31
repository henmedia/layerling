/**
 * The edges of a mesh, each found by its two corner numbers, in flat lists instead of a Map with a text or a small
 * list per edge: a few hundred thousand triangles took a second and hundreds of megabytes that way. An edge is its two
 * corners whichever way round; `slot` gives its place in the lists, the same place every time, and whoever uses the
 * table keeps what it needs per edge in lists of its own, `capacity` long.
 */
export class EdgeTable {
  readonly capacity: number;
  private readonly mask: number;
  private readonly low: Int32Array;
  private readonly high: Int32Array;
  /** Whether the last `slot` call met the edge for the first time. */
  added = false;

  /** `edges`: the most edges that can come, three per triangle. */
  constructor(edges: number) {
    let capacity = 4;
    while (capacity < edges * 2) capacity <<= 1;
    this.capacity = capacity;
    this.mask = capacity - 1;
    this.low = new Int32Array(capacity).fill(-1);
    this.high = new Int32Array(capacity);
  }

  /** The place of the edge between corners `a` and `b` (not negative); it is taken in when it is new. */
  slot(a: number, b: number) {
    const low = a < b ? a : b;
    const high = a < b ? b : a;
    let slot = (Math.imul(low, 73856093) ^ Math.imul(high, 19349663)) & this.mask;
    while (this.low[slot] !== -1 && (this.low[slot] !== low || this.high[slot] !== high)) slot = (slot + 1) & this.mask;
    this.added = this.low[slot] === -1;
    if (this.added) {
      this.low[slot] = low;
      this.high[slot] = high;
    }
    return slot;
  }
}

/**
 * The edges of a mesh each way round: from `a` to `b` is another edge than from `b` to `a`. As EdgeTable, a place per
 * edge in flat lists, for whoever asks whether a face's edge has its partner running the other way: a Map or a Set
 * with a number made of both corners per edge took most of the time on a few hundred thousand triangles.
 */
export class DirectedEdgeTable {
  readonly capacity: number;
  private readonly mask: number;
  private readonly from: Int32Array;
  private readonly to: Int32Array;
  /** Whether the last `slot` call met the edge for the first time. */
  added = false;

  /** `edges`: the most edges that can come, three per triangle. */
  constructor(edges: number) {
    let capacity = 4;
    while (capacity < edges * 2) capacity <<= 1;
    this.capacity = capacity;
    this.mask = capacity - 1;
    this.from = new Int32Array(capacity).fill(-1);
    this.to = new Int32Array(capacity);
  }

  /** The place of the edge from `from` to `to` (not negative); it is taken in when it is new. */
  slot(from: number, to: number) {
    let slot = (Math.imul(from, 73856093) ^ Math.imul(to, 19349663)) & this.mask;
    while (this.from[slot] !== -1 && (this.from[slot] !== from || this.to[slot] !== to)) slot = (slot + 1) & this.mask;
    this.added = this.from[slot] === -1;
    if (this.added) {
      this.from[slot] = from;
      this.to[slot] = to;
    }
    return slot;
  }

  /** The place of the edge from `from` to `to`, or -1 when it was never taken in. */
  find(from: number, to: number) {
    let slot = (Math.imul(from, 73856093) ^ Math.imul(to, 19349663)) & this.mask;
    while (this.from[slot] !== -1) {
      if (this.from[slot] === from && this.to[slot] === to) return slot;
      slot = (slot + 1) & this.mask;
    }
    return -1;
  }
}

/**
 * The edges of a whole mesh each way round, sorted by the corner they start at, for whoever asks every edge for its
 * partner: a corner's few edges lie side by side in memory, where a table reads another place of it for each of them.
 * An edge is known by its place in `faces`: the one from `faces[at]` to the face's next corner is edge `at`.
 */
export type SortedEdges = {
  /** The last edge from `from` to `to`, or -1 where there is none. */
  find: (from: number, to: number) => number;
};

/**
 * The edges of `faces` (three corners each, all below `corners`) sorted for `find`; null where so many edges meet in one
 * corner (the middle of a fan of thousands of faces) that looking through them would take longer than a table.
 */
export function sortedEdges(faces: ArrayLike<number>, corners: number): SortedEdges | null {
  const count = faces.length - (faces.length % 3);
  const start = new Int32Array(corners + 1);
  for (let at = 0; at < count; at += 1) start[faces[at] + 1] += 1;
  let work = 0;
  for (let corner = 0; corner < corners; corner += 1) {
    const here = start[corner + 1];
    work += here * here;
    start[corner + 1] = start[corner] + here;
  }
  // About six edges start at a corner of a usual mesh.
  if (work > count * 24) return null;
  const next = start.slice(0, corners);
  const ends = new Int32Array(count);
  const edges = new Int32Array(count);
  for (let at = 0; at < count; at += 1) {
    const place = next[faces[at]]++;
    ends[place] = faces[at % 3 === 2 ? at - 2 : at + 1];
    edges[place] = at;
  }
  return {
    find: (from, to) => {
      const first = start[from];
      for (let place = start[from + 1] - 1; place >= first; place -= 1) if (ends[place] === to) return edges[place];
      return -1;
    },
  };
}
