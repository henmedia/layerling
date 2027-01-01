import { channelJoint, type ChannelBranchEnd } from "@/lib/uChannelDovetail";

/*
 * The U channel's side branch: a straight channel with a second one leaving its middle, a T piece. Its section runs
 * once along the closed side and twice round the inside corners into the branch, over one T-shaped floor. The snap-on
 * lid is the same with the lid's section, so it follows the channel round the same corners.
 *
 * Described once, as flat faces (whose edges may be arcs) and walls turned round the two corners; the display mesh and
 * the exact body are both made from it. No three.js here.
 *
 * Drawn with `s` along the channel, `u` across it with the branch towards -u, and `z` up from the channel's underside.
 */

export type TeePoint = [s: number, u: number, z: number];
/** The edge from this corner to the next is part of a circle, given by its middle and the angles it runs between. */
export type TeeArc = { center: [s: number, u: number]; radius: number; from: number; to: number };
export type TeeCorner = { at: TeePoint; arc?: TeeArc };
export type TeeFace = TeeCorner[];
/** One edge of the section turned round an inside corner. */
export type TeeTurn = { a: TeePoint; b: TeePoint; arcs: [TeeArc, TeeArc]; out: [across: number, up: number] };
export type TeeShape = { faces: TeeFace[]; turns: TeeTurn[] };

export type TeeSettings = {
  /** Half of the section, counter-clockwise from the middle of its underside to the middle of the plate's top: how far out and how high. */
  half: ReadonlyArray<[out: number, z: number]>;
  /** The channel's half width, the corners' radius at that width. */
  side: number;
  radius: number;
  length: number;
  /** From the channel's middle to the branch's opening. */
  branch: number;
  /** What the three openings are; a joint needs `section` and `gap`, for the channel itself. */
  start: ChannelBranchEnd;
  end: ChannelBranchEnd;
  branchEnd: ChannelBranchEnd;
  section?: { size: number; width: number; wall: number; ridge: number };
  floor: number;
  gap: number;
};

const EPS = 1e-9;

/** A face turned so that it is counter-clockwise seen from the side `out` points to. */
function facing(face: TeeFace, out: TeePoint): TeeFace {
  const normal: TeePoint = [0, 0, 0];
  face.forEach(({ at: a }, index) => {
    const b = face[(index + 1) % face.length].at;
    normal[0] += (a[1] - b[1]) * (a[2] + b[2]);
    normal[1] += (a[2] - b[2]) * (a[0] + b[0]);
    normal[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  return normal[0] * out[0] + normal[1] * out[1] + normal[2] * out[2] < 0 ? reversedFace(face) : face;
}

/** The face run the other way round, each arc with the edge it belongs to. */
export function reversedFace(face: TeeFace): TeeFace {
  return face.map((_corner, index) => {
    const at = face[face.length - 1 - index].at;
    // The edge on from here was the one that led here.
    const arc = face[(2 * face.length - 2 - index) % face.length].arc;
    return arc ? { at, arc: { ...arc, from: arc.to, to: arc.from } } : { at };
  });
}

export function teeShape(settings: TeeSettings): TeeShape {
  const { half, side, radius, length, branch, section, floor, gap } = settings;
  const middle = length / 2;
  const corner = side + radius;
  const faces: TeeFace[] = [];
  const turns: TeeTurn[] = [];
  const flat = (points: TeePoint[], out: TeePoint) => faces.push(facing(points.map((at) => ({ at })), out));
  // The corner on the start's side turns from along the channel into the branch; the other from the branch along the channel.
  const leftArc = (out: number): TeeArc => ({ center: [middle - corner, -corner], radius: corner - out, from: Math.PI / 2, to: 0 });
  const rightArc = (out: number): TeeArc => ({ center: [middle + corner, -corner], radius: corner - out, from: Math.PI, to: Math.PI / 2 });

  for (let index = 1; index + 2 < half.length; index += 1) {
    const [d0, z0] = half[index];
    const [d1, z1] = half[index + 1];
    const [across, up] = [z1 - z0, d0 - d1];
    const strip = (at: (d: number, end: 0 | 1) => [number, number], out: TeePoint) => flat([
      [...at(d0, 0), z0], [...at(d0, 1), z0], [...at(d1, 1), z1], [...at(d1, 0), z1],
    ] as TeePoint[], out);
    strip((d, end) => [end * length, d], [0, across, up]);
    strip((d, end) => [end * (middle - corner), -d], [0, -across, up]);
    strip((d, end) => [end ? length : middle + corner, -d], [0, -across, up]);
    strip((d, end) => [middle - d, end ? -branch : -corner], [-across, 0, up]);
    strip((d, end) => [middle + d, end ? -branch : -corner], [across, 0, up]);
    turns.push(
      { a: [middle - corner, -d0, z0], b: [middle - corner, -d1, z1], arcs: [leftArc(d0), leftArc(d1)], out: [across, up] },
      { a: [middle + d0, -corner, z0], b: [middle + d1, -corner, z1], arcs: [rightArc(d0), rightArc(d1)], out: [across, up] },
    );
  }

  // Each opening in its own frame, `s` into the body from 0, set onto the channel.
  const openings: Array<{ kind: ChannelBranchEnd; set: (point: TeePoint) => TeePoint; out: TeePoint }> = [
    { kind: settings.start, set: ([s, u, z]) => [s, u, z], out: [-1, 0, 0] },
    { kind: settings.branchEnd, set: ([s, u, z]) => [middle - u, s - branch, z], out: [0, -1, 0] },
    { kind: settings.end, set: ([s, u, z]) => [length - s, -u, z], out: [1, 0, 0] },
  ];
  const mouths = openings.map(({ kind, set, out }) => {
    if (kind === "plain" || !section) {
      const rim = half.slice(1, -1);
      flat([...rim.map(([d, z]) => set([0, d, z])), ...[...rim].reverse().map(([d, z]) => set([0, -d, z]))], out);
      return { under: [] as TeePoint[], over: [] as TeePoint[] };
    }
    const joint = channelJoint(kind, section, floor, gap);
    joint.faces.forEach((face) => faces.push(face.map((point) => ({ at: set(point) }))));
    return {
      under: joint.underside.map(([s, u]) => set([s, u, half[0][1]])),
      over: joint.floor.map(([s, u]) => set([s, u, half[half.length - 1][1]])),
    };
  });

  // The two T-shaped plates: the underside and the floor, with the joints' outlines in their openings.
  const plate = (d: number, z: number, cut: "under" | "over", up: number) => {
    const at = (s: number, u: number): TeeCorner => ({ at: [s, u, z] });
    const mouth = (index: number) => mouths[index][cut].map((point) => ({ at: point }));
    faces.push(facing([
      at(0, d), ...mouth(0), at(0, -d),
      { ...at(middle - corner, -d), arc: leftArc(d) }, at(middle - d, -corner),
      at(middle - d, -branch), ...mouth(1), at(middle + d, -branch),
      { ...at(middle + d, -corner), arc: rightArc(d) }, at(middle + corner, -d),
      at(length, -d), ...mouth(2), at(length, d),
    ], [0, 0, up]));
  };
  plate(half[1][0], half[0][1], "under", -1);
  plate(half[half.length - 2][0], half[half.length - 1][1], "over", 1);
  return { faces, turns };
}

/** A point of an arc; its two ends are the corners themselves, so that everything that meets there shares them. */
export function teeArcPoint(arc: TeeArc, share: number, z: number): TeePoint {
  const angle = arc.from + (arc.to - arc.from) * share;
  const cos = Math.abs(Math.cos(angle)) < EPS ? 0 : Math.cos(angle);
  const sin = Math.abs(Math.sin(angle)) < EPS ? 0 : Math.sin(angle);
  return [arc.center[0] + arc.radius * cos, arc.center[1] + arc.radius * sin, z];
}

/** The body as flat faces for the display: every arc in `steps` straight pieces, every turned wall in as many quads. */
export function teePolygons(shape: TeeShape, steps: number): TeePoint[][] {
  const polygons = shape.faces.map((face) => face.flatMap(({ at, arc }) => (
    arc ? [at, ...Array.from({ length: steps - 1 }, (_, index) => arcStep(arc, index + 1, steps, at[2]))] : [at]
  )));
  for (const { arcs: [first, second], a, b, out } of shape.turns) {
    for (let step = 0; step < steps; step += 1) {
      const corners = [arcStep(first, step, steps, a[2]), arcStep(first, step + 1, steps, a[2]), arcStep(second, step + 1, steps, b[2]), arcStep(second, step, steps, b[2])];
      // Out of the section is towards the corner's middle, round which the walls are turned.
      const angle = first.from + ((first.to - first.from) * (step + 0.5)) / steps;
      polygons.push(facing(corners.map((at) => ({ at })), [-Math.cos(angle) * out[0], -Math.sin(angle) * out[0], out[1]]).map(({ at }) => at));
    }
  }
  return polygons;
}

/** The same point whichever way round the arc is run: always reckoned from its smaller angle. */
function arcStep(arc: TeeArc, step: number, steps: number, z: number): TeePoint {
  return arc.from <= arc.to ? teeArcPoint(arc, step / steps, z) : teeArcPoint({ ...arc, from: arc.to, to: arc.from }, (steps - step) / steps, z);
}
