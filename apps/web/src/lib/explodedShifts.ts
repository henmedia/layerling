import * as THREE from "three";
import type { ExplodedDirection } from "@/lib/explodedView";

/**
 * Where the parts of a design go in the exploded view (Discussion #3129), in millimetres at 100 %. Measured on what is
 * drawn, so it works for exact bodies and meshes alike.
 */
export type ExplodedPart = {
  key: string;
  box: THREE.Box3;
  /** Corners of its triangles, nine numbers each. Asked for only where the boxes do not say which part lies above which. */
  triangles: () => Float32Array;
};

type Axis = "x" | "y" | "z";
/** The editor's axes in the scene, where y is up and the depth runs the other way. */
const SCENE_AXIS: Record<Exclude<ExplodedDirection, "all">, { axis: Axis; sign: 1 | -1 }> = {
  x: { axis: "x", sign: 1 },
  y: { axis: "z", sign: -1 },
  z: { axis: "y", sign: 1 },
};
/** The room between two parts, of the design's diagonal; many parts on top of each other share less. */
const GAP = 0.08;
const GAPS_TOGETHER = 0.6;
/** Boxes that share less than this only touch, in mm. */
const TOUCH = 1e-3;
/** Lines per side of the spot two parts share, along which it is looked up which one lies above. */
const LINES = 12;
/** Of the lines that meet both parts, how many more have to say "above" than "below". */
const CLEARLY = 0.1;

export function explodedShifts(parts: readonly ExplodedPart[], direction: ExplodedDirection): Map<string, THREE.Vector3> {
  const all = parts.reduce((box, part) => box.union(part.box), new THREE.Box3());
  if (parts.length < 2 || all.isEmpty()) return new Map(parts.map(({ key }) => [key, new THREE.Vector3()]));
  return direction === "all" ? awayFromMiddle(parts, all) : alongAxis(parts, all, SCENE_AXIS[direction]);
}

/** Every part goes straight away from the middle, half as far again as it is from there, and on until it is clear of the parts nearer to it. */
function awayFromMiddle(parts: readonly ExplodedPart[], all: THREE.Box3) {
  const middle = all.getCenter(new THREE.Vector3());
  const size = all.getSize(new THREE.Vector3()).length();
  const ordered = parts
    .map(({ key, box }) => ({ key, box, from: box.getCenter(new THREE.Vector3()).sub(middle) }))
    .sort((a, b) => a.from.length() - b.from.length() || (a.key < b.key ? -1 : 1));
  const shifts = new Map<string, THREE.Vector3>();
  const placed: THREE.Box3[] = [];
  for (const { key, box, from } of ordered) {
    const distance = from.length();
    // One right in the middle goes up.
    const way = distance > size * 0.02 ? from.clone().divideScalar(distance) : new THREE.Vector3(0, 1, 0);
    // The stretches of the way in which it would lie over a part that has its place.
    const blocked = placed.flatMap((other) => overlapAlong(box, other, way, size * GAP)).sort((a, b) => a[0] - b[0]);
    let along = distance / 2;
    for (const [enter, leave] of blocked) if (along > enter && along < leave) along = leave;
    const shift = way.multiplyScalar(along);
    shifts.set(key, shift);
    placed.push(box.clone().translate(shift));
  }
  return shifts;
}

/** From where to where `box` is nearer than `gap` to `other` when it goes along `way`; empty when it never is. */
function overlapAlong(box: THREE.Box3, other: THREE.Box3, way: THREE.Vector3, gap: number): [number, number][] {
  let [enter, leave] = [-Infinity, Infinity];
  for (const axis of ["x", "y", "z"] as const) {
    const [low, high] = [other.min[axis] - gap - box.max[axis], other.max[axis] + gap - box.min[axis]];
    const speed = way[axis];
    if (Math.abs(speed) < 1e-9) {
      if (low >= 0 || high <= 0) return [];
      continue;
    }
    enter = Math.max(enter, Math.min(low / speed, high / speed));
    leave = Math.min(leave, Math.max(low / speed, high / speed));
  }
  return enter < leave ? [[enter, leave]] : [];
}

/**
 * A part with nothing below it stays, the others go up from it in the order they lie on each other: case, board, lid,
 * screws. Their boxes alone do not tell that order - a board lies inside the box of its case, a screw reaches down
 * through the lid - so for those it is looked up along lines through both parts. Parts beside each other never meet on
 * the way and do not wait for each other. "Up" is the way along the axis, whichever that is.
 */
function alongAxis(parts: readonly ExplodedPart[], all: THREE.Box3, { axis, sign }: { axis: Axis; sign: 1 | -1 }) {
  const across = (["x", "y", "z"] as const).filter((other) => other !== axis) as [Axis, Axis];
  const spans = parts.map(({ box }) => (sign === 1 ? { low: box.min[axis], high: box.max[axis] } : { low: -box.max[axis], high: -box.min[axis] }));
  const middles = spans.map(({ low, high }) => (low + high) / 2);
  /** Per part the ones it meets on the way, with whether it is known to lie above them. */
  const meets = parts.map(() => new Map<number, "above" | "below" | "either">());
  // By where they begin on one side, so each is held against its neighbours only.
  const [side] = across;
  const bySide = parts.map((_, index) => index).sort((a, b) => parts[a].box.min[side] - parts[b].box.min[side]);
  for (let i = 0; i < bySide.length; i += 1) {
    const a = bySide[i];
    for (let j = i + 1; j < bySide.length; j += 1) {
      const b = bySide[j];
      if (parts[b].box.min[side] > parts[a].box.max[side] - TOUCH) break;
      const relation = relationOf(parts[a], parts[b], spans[a], spans[b], axis, across, sign);
      if (!relation) continue;
      meets[a].set(b, relation);
      meets[b].set(a, relation === "above" ? "below" : relation === "below" ? "above" : "either");
    }
  }

  // The lowest first, and none before what lies below it. Where parts lie around each other, as an axle in its wheel,
  // the one with the least below it goes first.
  const below = meets.map((others) => [...others.values()].filter((relation) => relation === "above").length);
  const left = new Set(parts.map((_, index) => index));
  const order: number[] = [];
  while (left.size) {
    let next = -1;
    for (const index of left) {
      if (next < 0 || below[index] < below[next] || (below[index] === below[next] && (middles[index] < middles[next] || (middles[index] === middles[next] && parts[index].key < parts[next].key)))) next = index;
    }
    left.delete(next);
    order.push(next);
    meets[next].forEach((relation, other) => {
      if (relation === "below") below[other] -= 1;
    });
  }

  const level = parts.map(() => -1);
  const under = (index: number) => [...meets[index].keys()].filter((other) => level[other] >= 0);
  const placedUnder = order.map((index) => {
    const others = under(index);
    level[index] = Math.max(0, ...others.map((other) => level[other] + 1));
    return others;
  });
  const gap = all.getSize(new THREE.Vector3()).length() * Math.min(GAP, GAPS_TOGETHER / Math.max(1, ...level));
  const along = parts.map(() => 0);
  order.forEach((index, at) => {
    // Never less than what it lies on, so at 200 % it is clear of that as well.
    for (const other of placedUnder[at]) along[index] = Math.max(along[index], along[other] + Math.max(0, spans[other].high - spans[index].low + gap));
  });
  return new Map(parts.map(({ key }, index) => [key, new THREE.Vector3().setComponent("xyz".indexOf(axis), along[index] * sign)]));
}

/** Whether `a` lies above or below `b` along the axis, "either" where that is not clear, null where they never meet. */
function relationOf(a: ExplodedPart, b: ExplodedPart, spanA: { low: number; high: number }, spanB: { low: number; high: number }, axis: Axis, [u, v]: [Axis, Axis], sign: 1 | -1) {
  const lowU = Math.max(a.box.min[u], b.box.min[u]);
  const lowV = Math.max(a.box.min[v], b.box.min[v]);
  const sizeU = Math.min(a.box.max[u], b.box.max[u]) - lowU;
  const sizeV = Math.min(a.box.max[v], b.box.max[v]) - lowV;
  if (!(sizeU > TOUCH && sizeV > TOUCH)) return null;
  if (spanA.low >= spanB.high - TOUCH) return "above";
  if (spanB.low >= spanA.high - TOUCH) return "below";
  const at = (name: Axis) => "xyz".indexOf(name);
  const window = { u: at(u), v: at(v), w: at(axis), lowU, lowV, stepU: sizeU / LINES, stepV: sizeV / LINES };
  const linesA = crossings(a.triangles(), window);
  const linesB = crossings(b.triangles(), window);
  let shared = 0;
  let sum = 0;
  for (let line = 0; line < linesA.length; line += 1) {
    const [onA, onB] = [linesA[line], linesB[line]];
    if (!onA || !onB) continue;
    shared += 1;
    let above = 0;
    for (const high of onA) for (const low of onB) above += Math.sign(high - low);
    sum += above / (onA.length * onB.length);
  }
  // Without one, as a plain axle in its wheel, they are around each other: neither lies above, and they go apart too.
  if (Math.abs(sum) <= shared * CLEARLY) return "either";
  return sum * sign > 0 ? "above" : "below";
}

/** Where the lines of the window go through the triangles. */
function crossings(triangles: Float32Array, { u, v, w, lowU, lowV, stepU, stepV }: { u: number; v: number; w: number; lowU: number; lowV: number; stepU: number; stepV: number }) {
  const lines: Array<number[] | undefined> = new Array(LINES * LINES);
  // A little beside the middle of its field, so that no line runs along the edges of an evenly made body.
  const firstU = lowU + stepU * 0.4871;
  const firstV = lowV + stepV * 0.5237;
  for (let i = 0; i < triangles.length; i += 9) {
    const au = triangles[i + u], av = triangles[i + v];
    const bu = triangles[i + 3 + u], bv = triangles[i + 3 + v];
    const cu = triangles[i + 6 + u], cv = triangles[i + 6 + v];
    const fromU = Math.max(0, Math.ceil((Math.min(au, bu, cu) - firstU) / stepU));
    const toU = Math.min(LINES - 1, Math.floor((Math.max(au, bu, cu) - firstU) / stepU));
    if (fromU > toU) continue;
    const fromV = Math.max(0, Math.ceil((Math.min(av, bv, cv) - firstV) / stepV));
    const toV = Math.min(LINES - 1, Math.floor((Math.max(av, bv, cv) - firstV) / stepV));
    if (fromV > toV) continue;
    const area = (bu - au) * (cv - av) - (cu - au) * (bv - av);
    if (Math.abs(area) < 1e-12) continue;
    for (let j = fromV; j <= toV; j += 1) {
      const pv = firstV + j * stepV;
      for (let k = fromU; k <= toU; k += 1) {
        const pu = firstU + k * stepU;
        const s = ((pu - au) * (cv - av) - (cu - au) * (pv - av)) / area;
        const t = ((bu - au) * (pv - av) - (pu - au) * (bv - av)) / area;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const aw = triangles[i + w];
        (lines[j * LINES + k] ??= []).push(aw + s * (triangles[i + 3 + w] - aw) + t * (triangles[i + 6 + w] - aw));
      }
    }
  }
  return lines;
}
