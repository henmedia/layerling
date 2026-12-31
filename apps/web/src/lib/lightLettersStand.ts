import type { LightLettersSettings, LightRing } from "@/lib/lightLetters";
import type { LightBox, LightLayer } from "@/lib/lightLettersPlan";

/*
 * What a sign stands on: a socket, hollow and open below, with a dovetail slot for every foot of a letter. The letter is
 * pushed in from behind until it stops, and its cable comes down through the foot into the socket and out of it by a notch
 * in its lower edge. There is one socket for each letter, one for all of them, or one for each that joins the next by a
 * dovetail in its side.
 *
 * The sign lies on its back in the plan, so a socket lies below it: its height runs along z, from its top down to the
 * table, its depth along the levels of the sign. Most of its layers are `turned`: outlines of x and level, pulled along z.
 */

/** How far a foot reaches into the socket, how much wider it is there on either side, and what stays below it, in mm. */
const TAIL = 4;
const FLARE = 2.4;
const UNDER_TAIL = 2;
/** The walls of a socket, in mm. */
const SOCKET_WALL = 2.4;
/** How far a socket reaches past the letters at its ends, and what stays between two that stand side by side, in mm. */
const END = 8;
const APART = 1;
/** The dovetail in the side of a socket: how far it reaches, and how wide it is at its neck, in mm. */
const SIDE_TAIL = 4;
const SIDE_NECK = 9;
/** A screw's head stands this far above the table, in mm. */
const UNDER_HEAD = 4;
/** The least height of a socket, in mm: its top with the slot and room for a cable below it. */
export const standTop = TAIL + UNDER_TAIL;

type Point = { x: number; z: number };
export type StandLetter = { index: number; box: LightBox; rings: LightRing[]; roomRings: LightRing[] };
/** Where a letter stands: the middle of its foot, how wide it is, and where the letter's wall begins above it. */
export type LightFoot = { letter: number; x: number; half: number; top: number; inside: number | null };
export type LightStand = {
  /** The letter it is for; -1 for one that carries them all. */
  letter: number;
  /** Seen from above: x, and the levels of the sign as z, its back towards the smaller ones. */
  box: LightBox;
  layers: LightLayer[];
  /** Where the feet go in, seen from above. */
  slots: LightRing[];
  screws: Point[];
  exits: Point[];
};

const rect = (minX: number, minZ: number, maxX: number, maxZ: number): LightRing => [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
const circle = (x: number, z: number, radius: number): LightRing => Array.from({ length: 48 }, (_, index): [number, number] => [x + radius * Math.cos((index / 48) * 2 * Math.PI), z + radius * Math.sin((index / 48) * 2 * Math.PI)]);

/** Where an upright line at `x` crosses an outline, from the top down. */
function crossingsUpright(rings: readonly LightRing[], x: number): number[] {
  const found: number[] = [];
  for (const ring of rings) {
    for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
      const [ax, az] = ring[index];
      const [bx, bz] = ring[before];
      if ((ax > x) !== (bx > x)) found.push(((bz - az) * (x - ax)) / (bx - ax) + az);
    }
  }
  return found.sort((a, b) => a - b);
}

/** How wide the way of a cable through a foot is, in mm. */
export const footChannel = (settings: LightLettersSettings) => settings.cableDiameter + 0.5;

/** How wide a gap the slots of two feet need between the feet's necks: their dovetails, and the walls of the sockets there. */
const footGap = (settings: LightLettersSettings, walls: number) => 2 * (FLARE + settings.clearance) + walls;
const footHalf = (settings: LightLettersSettings) => Math.min(24, Math.max(9, footChannel(settings) + 4, 0.16 * settings.height)) / 2;
const socketGap = (settings: LightLettersSettings) => (settings.stand === "linked" ? Math.max(0.1, settings.clearance) : APART);

/** A foot at `x`: up to the letter above it, and into its room where that is open across the whole width of the cable's way. */
function footAt({ index, rings, roomRings }: StandLetter, x: number, bottom: number, settings: LightLettersSettings): LightFoot {
  const channel = footChannel(settings) / 2;
  const floors = [-1, -0.5, 0, 0.5, 1].map((share) => crossingsUpright(roomRings, x + share * channel).at(-1));
  const inside = floors.some((floor) => floor === undefined) ? null : Math.min(...(floors as number[])) - 0.2;
  return { letter: index, x, half: footHalf(settings), top: bottom - Math.min(settings.wall, 1), inside: inside !== null && bottom - inside < 0.4 * settings.height + 10 ? inside : null };
}

/**
 * The feet of all letters with room for a wall between their slots: two that stand too close move apart as far as their
 * letters carry them, and where that does not help one is left out, sooner from a letter that has another one.
 */
export function spacedFeet(letters: readonly StandLetter[], wanted: readonly LightFoot[], settings: LightLettersSettings, single: boolean): LightFoot[] {
  const apart = (a: LightFoot, b: LightFoot) => footGap(settings, single || a.letter === b.letter ? SOCKET_WALL : 2 * SOCKET_WALL + socketGap(settings)) + a.half + b.half;
  const moved = (foot: LightFoot, by: number): LightFoot | null => {
    if (!by) return foot;
    const letter = letters.find(({ index }) => index === foot.letter)!;
    const bottoms = [-0.5, 0, 0.5].map((share) => crossingsUpright(letter.rings, foot.x + by + share * foot.half).at(-1));
    if (bottoms.some((bottom) => bottom === undefined || letter.box.maxZ - bottom > Math.max(3, 0.12 * settings.height))) return null;
    const there = footAt(letter, foot.x + by, Math.min(...(bottoms as number[])), settings);
    return foot.inside !== null && there.inside === null ? null : there;
  };
  const kept: LightFoot[] = [];
  for (const foot of [...wanted].sort((a, b) => a.x - b.x)) {
    const before = kept[kept.length - 1];
    if (!before || foot.x - before.x >= apart(before, foot)) {
      kept.push(foot);
      continue;
    }
    const missing = apart(before, foot) - (foot.x - before.x);
    let done = false;
    // Half of it each, else more of it by one of them.
    for (const share of [0.5, 0.25, 0.75, 0, 1]) {
      const left = moved(before, -share * missing);
      const right = moved(foot, (1 - share) * missing);
      const further = kept[kept.length - 2];
      if (!left || !right || (further && left.x - further.x < apart(further, left) - 1e-6)) continue;
      kept.splice(-1, 1, left, right);
      done = true;
      break;
    }
    if (done) continue;
    const others = (one: LightFoot) => kept.some((other) => other !== one && other.letter === one.letter) || wanted.some((other) => other.letter === one.letter && other.x > foot.x);
    if (others(before) && !others(foot)) kept.splice(-1, 1, foot);
  }
  return kept;
}

/**
 * The feet of a letter: one below its middle where it comes down there, else one under each of its outer legs. A foot is
 * wide enough for the cable and grows with the letter.
 */
export function lightFeet(letter: StandLetter, settings: LightLettersSettings): LightFoot[] {
  const { box, rings, roomRings } = letter;
  const half = footHalf(settings);
  const width = box.maxX - box.minX;
  const middle = (box.minX + box.maxX) / 2;
  const spots: { x: number; bottom: number }[] = [];
  for (let step = 0; step <= 60; step += 1) {
    const x = box.minX + (width * (step + 0.5)) / 61;
    const bottoms = [-0.8, -0.4, 0, 0.4, 0.8].map((share) => crossingsUpright(rings, x + share * Math.min(half, width / 3)).at(-1));
    if (bottoms.some((bottom) => bottom === undefined)) continue;
    spots.push({ x, bottom: Math.min(...(bottoms as number[])) });
  }
  if (!spots.length) spots.push({ x: middle, bottom: box.maxZ });
  // The outline need not reach all the way down on either side of a foot, as under an O or the round of a U.
  const reach = Math.max(3, 0.12 * settings.height);
  const low = spots.filter(({ bottom }) => box.maxZ - bottom <= reach);
  const usable = low.length ? low : [spots.reduce((best, spot) => (spot.bottom > best.bottom ? spot : best))];
  const nearest = usable.reduce((best, spot) => (Math.abs(spot.x - middle) < Math.abs(best.x - middle) ? spot : best));
  const chosen = Math.abs(nearest.x - middle) <= 0.16 * width || usable[usable.length - 1].x - usable[0].x < 2 * half + footGap(settings, SOCKET_WALL) ? [nearest] : [usable[0], usable[usable.length - 1]];
  return chosen.map(({ x, bottom }) => footAt(letter, x, bottom, settings));
}

/** A foot seen from the front: its neck down to the socket's top at `ground`, and the dovetail below it. */
export const footRing = ({ x, half, top }: LightFoot, ground: number): LightRing => [[x - half, top], [x + half, top], [x + half, ground], [x + half + FLARE, ground + TAIL], [x - half - FLARE, ground + TAIL], [x - half, ground]];

/** The way of the cable through a foot, from the letter's room down into the socket; null where the room does not reach. */
export const footWay = ({ x, inside }: LightFoot, ground: number, settings: LightLettersSettings): LightRing | null => (inside === null ? null : rect(x - footChannel(settings) / 2, inside, x + footChannel(settings) / 2, ground + TAIL + 1));

type Give = { letters: readonly StandLetter[]; feet: readonly LightFoot[]; ground: number; /** The feet reach up to this level of the sign, the way of the cable lies between those. */ to: number; way: { from: number; to: number }; front: number };

/** The sockets for the letters of a line. `ground` is the level they are all pushed in at. */
export function lightStands(settings: LightLettersSettings, { letters, feet, ground, to, way, front }: Give): LightStand[] {
  const single = settings.stand === "whole";
  // A letter without a foot rests on the sockets beside it.
  const row = letters.filter(({ index }) => single || feet.some(({ letter }) => letter === index)).sort((a, b) => a.box.minX - b.box.minX);
  const linked = settings.stand === "linked" && row.length > 1;
  const play = settings.clearance;
  // The dovetail in the side lies in front of the slots of the feet, with a wall on either side of it.
  const tailHalf = SIDE_NECK / 2 + 0.6 * SIDE_TAIL + play;
  const depth = Math.max(settings.standDepth, front + 2 * (SOCKET_WALL + 1), linked ? 2 * (to + play + 2 * (SOCKET_WALL + tailHalf)) - front : 0);
  const rear = front / 2 - depth / 2;
  const bottom = ground + settings.standHeight;
  const footEnds = (index: number) => feet.filter(({ letter }) => letter === index).flatMap(({ x, half }) => [x - half - FLARE - play - SOCKET_WALL, x + half + FLARE + play + SOCKET_WALL]);
  // An end reaches past every letter, one without a foot too.
  const [least, most] = [Math.min(...letters.map(({ box }) => box.minX)), Math.max(...letters.map(({ box }) => box.maxX))];
  const spans = single
    ? [{ letter: -1, minX: least - END, maxX: most + END }]
    : row.map((letter, place) => {
      const gap = socketGap(settings) / 2;
      // Between the letters, but never into the slot of a foot.
      const border = (a: StandLetter, b: StandLetter) => Math.min(Math.min(...footEnds(b.index)) - gap, Math.max(Math.max(...footEnds(a.index)) + gap, (a.box.maxX + b.box.minX) / 2));
      const before = row[place - 1];
      const after = row[place + 1];
      return { letter: letter.index, minX: before ? border(before, letter) + gap : Math.min(least, ...footEnds(letter.index)) - END, maxX: after ? border(letter, after) - gap : Math.max(most, ...footEnds(letter.index)) + END };
    });
  const turned = (op: "add" | "cut", rings: LightRing[], top: number, end: number): LightLayer => ({ op, rings, from: top, to: end, turned: true });
  return spans.map(({ letter, minX, maxX }, place): LightStand => {
    const box: LightBox = { minX, maxX, minZ: rear, maxZ: rear + depth };
    const own = feet.filter((foot) => letter < 0 || foot.letter === letter);
    const slotted = linked && place > 0;
    const tailed = linked && place < spans.length - 1;
    const sideTail = (x: number, more: number, longer: number): LightRing => {
      const z = Math.min(rear + depth - SOCKET_WALL - tailHalf, Math.max(rear + 0.72 * depth, to + play + SOCKET_WALL + tailHalf));
      const flare = SIDE_TAIL * 0.6;
      return [[x - 0.5, z - SIDE_NECK / 2 - more], [x, z - SIDE_NECK / 2 - more], [x + SIDE_TAIL, z - SIDE_NECK / 2 - flare - more], ...(longer ? [[x + SIDE_TAIL + longer, z - SIDE_NECK / 2 - flare - more], [x + SIDE_TAIL + longer, z + SIDE_NECK / 2 + flare + more]] as LightRing : []), [x + SIDE_TAIL, z + SIDE_NECK / 2 + flare + more], [x, z + SIDE_NECK / 2 + more], [x - 0.5, z + SIDE_NECK / 2 + more]];
    };
    const left = minX + SOCKET_WALL + (slotted ? SIDE_TAIL + 1 : 0);
    const layers: LightLayer[] = [turned("add", [rect(minX, rear, maxX, rear + depth)], ground, bottom)];
    if (tailed) layers.push(turned("add", [sideTail(maxX, 0, 0)], ground, bottom));
    if (slotted) layers.push(turned("cut", [sideTail(minX, play, play)], ground - 1, bottom + 1));
    layers.push(turned("cut", [rect(left, rear + SOCKET_WALL, maxX - SOCKET_WALL, rear + depth - SOCKET_WALL)], ground + standTop, bottom + 1));

    // The screws go down beside the letters through columns that carry the socket on the table.
    const head = settings.screw + 0.5;
    const column = head + 2;
    const clear = (spot: Point) => spot.x >= left - SOCKET_WALL + column && spot.x <= maxX - column && spot.z >= rear + column && spot.z <= rear + depth - column
      && (spot.z + head < -0.5 || spot.z - head > front + 0.5)
      && own.every((foot) => spot.z - head > to + 1 || Math.abs(spot.x - foot.x) >= foot.half + FLARE + head + 1.2);
    const given = settings.places.filter((spot) => spot.kind === "standScrew" && (spot.letter === letter || spot.letter < 0));
    const at = (spot: { x: number; y: number }): Point => ({ x: minX + spot.x * (maxX - minX), z: rear + spot.y * depth });
    const held = (spot: Point): Point => ({ x: Math.min(maxX - column, Math.max(left - SOCKET_WALL + column, spot.x)), z: Math.min(rear + depth - column, Math.max(rear + column, spot.z)) });
    // A place where no screw fits goes to the nearest one where it does.
    const nearestClear = (spot: Point): Point | null => {
      if (clear(spot)) return spot;
      let best: { spot: Point; off: number } | null = null;
      for (let across = 0; across <= 80; across += 1) {
        for (let along = 0; along <= 40; along += 1) {
          const other = held({ x: minX + ((maxX - minX) * across) / 80, z: rear + (depth * along) / 40 });
          const off = Math.hypot(other.x - spot.x, other.z - spot.z);
          if ((!best || off < best.off) && clear(other)) best = { spot: other, off };
        }
      }
      return best?.spot ?? null;
    };
    let screws: Point[] = [];
    if (settings.standScrews) {
      if (settings.places.some(({ kind }) => kind === "standScrew")) screws = given.flatMap((spot) => nearestClear(held(at(spot))) ?? []);
      else {
        const z = Math.min(rear / 2, -head - 0.6);
        const free = Array.from({ length: 81 }, (_, step): Point => held({ x: minX + ((maxX - minX) * step) / 80, z })).filter(clear);
        if (free.length) screws = free[free.length - 1].x - free[0].x >= 2 * column + 4 ? [free[0], free[free.length - 1]] : [free[Math.floor(free.length / 2)]];
      }
    }
    const rings = (radius: number) => screws.map(({ x, z }) => circle(x, z, radius));
    if (screws.length) layers.push(turned("add", rings(column), ground + standTop - 0.5, bottom));

    // Out of the socket by a notch in its lower edge, where the cable is laid in: nothing has to be threaded.
    const notch = settings.cableDiameter + 1;
    const tall = Math.min(notch, settings.standHeight - standTop - 0.5);
    const exits: Point[] = [];
    const notches: LightRing[] = [];
    const exit = (spot: Point) => {
      const sides = [
        { off: spot.z - rear, back: true, end: rear },
        { off: rear + depth - spot.z, back: true, end: rear + depth },
        ...(slotted ? [] : [{ off: spot.x - minX, back: false, end: minX }]),
        ...(tailed ? [] : [{ off: maxX - spot.x, back: false, end: maxX }]),
      ];
      const { back, end } = sides.reduce((best, side) => (side.off < best.off ? side : best));
      const most = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value)));
      const place = back ? { x: most(spot.x, left + notch / 2 + 0.5, maxX - SOCKET_WALL - notch / 2 - 0.5), z: end } : { x: end, z: most(spot.z, rear + SOCKET_WALL + notch / 2 + 0.5, rear + depth - SOCKET_WALL - notch / 2 - 0.5) };
      exits.push(place);
      notches.push(back ? rect(place.x - notch / 2, end - SOCKET_WALL - 1, place.x + notch / 2, end + SOCKET_WALL + 1) : rect(end - SOCKET_WALL - 1, place.z - notch / 2, end + SOCKET_WALL + 1, place.z + notch / 2));
    };
    if (settings.standCable) {
      const wanted = settings.places.filter((spot) => spot.kind === "standCable" && (spot.letter === letter || spot.letter < 0));
      if (settings.places.some(({ kind }) => kind === "standCable")) wanted.forEach((spot) => exit(at(spot)));
      else if (!linked || place === 0) {
        // Behind the middle, beside a screw's column where one stands there.
        const middle = (left + maxX - SOCKET_WALL) / 2;
        const beside = Array.from({ length: 41 }, (_, step) => middle + ((step % 2 ? 1 : -1) * Math.ceil(step / 2) * (maxX - minX)) / 90).find((x) => screws.every((screw) => Math.abs(screw.x - x) > column + notch / 2)) ?? middle;
        exit({ x: beside, z: rear });
      }
    }
    // Sockets in a row let the cable through to the next one.
    if (slotted) notches.push(rect(minX - 1, rear + 0.3 * depth - notch / 2, left + 1, rear + 0.3 * depth + notch / 2));
    if (tailed) notches.push(rect(maxX - SOCKET_WALL - 1, rear + 0.3 * depth - notch / 2, maxX + 1, rear + 0.3 * depth + notch / 2));
    notches.forEach((ring) => layers.push(turned("cut", [ring], bottom - tall, bottom + 1)));
    if (screws.length) {
      layers.push(turned("cut", rings(head), ground - 1, bottom - UNDER_HEAD));
      layers.push(turned("cut", rings((settings.screw + 0.5) / 2), bottom - UNDER_HEAD - 0.5, bottom + 1));
    }
    for (const foot of own) {
      const { x, half } = foot;
      // Open at the back, closed in front, where the foot comes to rest.
      layers.push({ op: "cut", from: rear - 1, to: to + play, rings: [[[x - half - play, ground - 1], [x + half + play, ground - 1], [x + half + play, ground], [x + half + FLARE + play, ground + TAIL], [x + half + FLARE + play, ground + TAIL + play], [x - half - FLARE - play, ground + TAIL + play], [x - half - FLARE - play, ground + TAIL], [x - half - play, ground]]] });
      if (foot.inside !== null) layers.push(turned("cut", [rect(x - footChannel(settings) / 2, way.from, x + footChannel(settings) / 2, way.to)], ground + 1, ground + standTop + 0.5));
    }
    const slots = own.map(({ x, half }) => rect(x - half, 0, x + half, to));
    return { letter, box, layers, slots, screws, exits };
  });
}
