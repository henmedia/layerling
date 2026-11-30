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
