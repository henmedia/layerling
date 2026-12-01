import { describe, expect, it } from "vitest";
import { cleanDxfLoop, dxfLoopEntities, DXF_FIT_TOLERANCE, DXF_ROUND_SAGITTA, type DxfEntity, type DxfPoint } from "@/lib/dxfExport";

/*
 * Reading a loop as lines, arcs and circles tries far fewer runs than it did: nothing past the next sharp corner or
 * straight side, every thirteenth run while runs hold, and none at all across a stretch that is flat within the
 * tolerance. What comes out must not have changed by a single digit: it is held here against the plain way, which
 * tries every run from every corner, one after the other.
 */

type Point = { x: number; y: number };
type Loop = DxfPoint[];

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function distanceToLine(point: Point, a: Point, b: Point) {
  const length = distance(a, b);
  if (length < 1e-12) return distance(point, a);
  return Math.abs((b.x - a.x) * (a.y - point.y) - (a.x - point.x) * (b.y - a.y)) / length;
}

/** The plain way to clean a loop: take each corner on a line out of the list at once and look at its place again. */
function plainClean(points: readonly DxfPoint[]): Point[] {
  const loop: Point[] = [];
  points.forEach(([x, y]) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const point = { x, y };
    if (loop.length === 0 || distance(loop[loop.length - 1], point) > 1e-3) loop.push(point);
  });
  while (loop.length > 1 && distance(loop[0], loop[loop.length - 1]) <= 1e-3) loop.pop();
  let removed = true;
  while (removed && loop.length > 3) {
    removed = false;
    for (let index = 0; index < loop.length && loop.length > 3; index += 1) {
      const previous = loop[(index - 1 + loop.length) % loop.length];
      const next = loop[(index + 1) % loop.length];
      if (distanceToLine(loop[index], previous, next) < 1e-4) {
        loop.splice(index, 1);
        index -= 1;
        removed = true;
      }
    }
  }
  return loop;
}

function circleThrough(a: Point, b: Point, c: Point) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  const center = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { center, radius: distance(center, a) };
}

const sagitta = (chord: number, radius: number) => (chord >= 2 * radius ? radius : radius - Math.sqrt(radius * radius - (chord * chord) / 4));
const round = (radius: number) => Number.isFinite(radius) && radius >= 1e-4 && radius <= 100_000;

function runAround(points: readonly Point[], from: number, to: number, center: Point, radius: number) {
  const count = points.length;
  const steps: number[] = [];
  let total = 0;
  for (let index = from; index < to; index += 1) {
    const a = points[index % count], b = points[(index + 1) % count];
    const angle = Math.atan2(b.y - center.y, b.x - center.x) - Math.atan2(a.y - center.y, a.x - center.x);
    const step = Math.atan2(Math.sin(angle), Math.cos(angle));
    steps.push(step);
    total += step;
  }
  const sign = Math.sign(total);
  if (sign === 0 || steps.some((step) => sign * step < 0 && Math.abs(step) * radius > DXF_FIT_TOLERANCE)) return { sign: 0, total };
  return { sign, total };
}

function sharpTurn(points: readonly Point[], index: number) {
  const count = points.length;
  const previous = points[(index - 1 + count) % count], point = points[index % count], next = points[(index + 1) % count];
  return Math.abs(Math.atan2(
    (point.x - previous.x) * (next.y - point.y) - (point.y - previous.y) * (next.x - point.x),
    (point.x - previous.x) * (next.x - point.x) + (point.y - previous.y) * (next.y - point.y),
  )) > (40 * Math.PI) / 180;
}

function straightSide(points: readonly Point[], index: number) {
  const count = points.length;
  const at = (offset: number) => points[(((index + offset) % count) + count) % count];
  return distance(at(0), at(1)) > 3 * Math.max(distance(at(-1), at(0)), distance(at(1), at(2)));
}

function arcRun(points: readonly Point[], from: number, to: number) {
  const count = points.length;
  if (to - from < 2 || to - from >= count) return null;
  const at = (index: number) => points[index % count];
  const start = at(from), end = at(to);
  const circle = circleThrough(start, at(Math.floor((from + to) / 2)), end);
  if (!circle || !round(circle.radius)) return null;
  const { sign, total } = runAround(points, from, to, circle.center, circle.radius);
  if (sign === 0) return null;
  for (let index = from; index < to; index += 1) {
    if (index > from && sharpTurn(points, index)) return null;
    if (index > from && Math.abs(distance(at(index), circle.center) - circle.radius) > DXF_FIT_TOLERANCE) return null;
    if (sagitta(distance(at(index), at(index + 1)), circle.radius) > DXF_ROUND_SAGITTA) return null;
    if (straightSide(points, index)) return null;
  }
  if (Math.abs(total) >= Math.PI * 2 - 1e-6) return null;
  let bent = false;
  for (let index = from + 1; index < to && !bent; index += 1) bent = distanceToLine(at(index), start, end) > DXF_FIT_TOLERANCE;
  return { center: circle.center, radius: circle.radius, sign, bent };
}

function smoothCorner(points: readonly Point[], index: number) {
  const count = points.length;
  const previous = points[(index - 1 + count) % count], point = points[index], next = points[(index + 1) % count];
  const circle = circleThrough(previous, point, next);
  if (!circle || !round(circle.radius) || sharpTurn(points, index)) return false;
  if (straightSide(points, index) || straightSide(points, index - 1)) return false;
  return sagitta(distance(previous, point), circle.radius) <= DXF_ROUND_SAGITTA && sagitta(distance(point, next), circle.radius) <= DXF_ROUND_SAGITTA;
}

const degrees = (radians: number) => {
  const value = (((radians * 180) / Math.PI % 360) + 360) % 360;
  return value > 360 - 1e-7 ? 0 : value;
};

/**
 * The plain way to read a cleaned loop that is no whole circle: from every corner every run in turn, until thirteen
 * in a row are no arc; the last bent one is the arc, and without one the side is a line.
 */
function plainEntities(points: readonly Point[]): DxfEntity[] {
  const count = points.length;
  const tuple = (point: Point): DxfPoint => [point.x, point.y];
  const side = (index: number) => distance(points[(index + count - 1) % count], points[index]) + distance(points[index], points[(index + 1) % count]);
  let first = 0;
  for (let index = 0, longest = -1; index < count; index += 1) {
    if (smoothCorner(points, index) || side(index) <= longest) continue;
    longest = side(index);
    first = index;
  }
  const entities: DxfEntity[] = [];
  const last = first + count;
  for (let index = first; index < last;) {
    let best: { to: number; center: Point; radius: number; sign: number } | null = null;
    for (let to = index + 2, misses = 0; to <= last && misses <= 12; to += 1) {
      const run = arcRun(points, index, to);
      if (!run) {
        misses += 1;
        continue;
      }
      misses = 0;
      if (run.bent) best = { to, ...run };
    }
    if (best) {
      const a = points[index % count], b = points[best.to % count];
      const angleA = Math.atan2(a.y - best.center.y, a.x - best.center.x), angleB = Math.atan2(b.y - best.center.y, b.x - best.center.x);
      const [startAngle, endAngle] = best.sign > 0 ? [degrees(angleA), degrees(angleB)] : [degrees(angleB), degrees(angleA)];
      entities.push({ type: "arc", center: tuple(best.center), radius: best.radius, startAngle, endAngle });
      index = best.to;
    } else {
      entities.push({ type: "line", from: tuple(points[index % count]), to: tuple(points[(index + 1) % count]) });
      index += 1;
    }
  }
  return entities;
}

/** Held against the plain way; a loop read as one circle or with fewer than three corners has no runs to try. */
function expectAsPlain(loop: Loop) {
  const cleaned = cleanDxfLoop(loop);
  expect(cleaned).toStrictEqual(plainClean(loop));
  const entities = dxfLoopEntities(loop);
  if (cleaned.length < 3 || entities[0]?.type === "circle") return entities;
  expect(entities).toStrictEqual(plainEntities(cleaned));
  return entities;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n: number): Loop =>
  Array.from({ length: n + 1 }, (_, i): DxfPoint => [cx + r * Math.cos(a0 + (a1 - a0) * i / n), cy + r * Math.sin(a0 + (a1 - a0) * i / n)]);
const circle = (r: number, n: number, phase = 0) => arc(0, 0, r, phase, phase + Math.PI * 2, n).slice(0, n);
const roundedRect = (w: number, h: number, r: number, n: number): Loop => [
  ...arc(w - r, h - r, r, 0, Math.PI / 2, n), ...arc(r, h - r, r, Math.PI / 2, Math.PI, n),
  ...arc(r, r, r, Math.PI, Math.PI * 1.5, n), ...arc(w - r, r, r, Math.PI * 1.5, Math.PI * 2, n),
];
const dShape = (r: number, n: number) => arc(0, 0, r, 0.6, Math.PI * 2 - 0.6, n - 1);
const notchedDisc = (r: number, n: number): Loop => [
  ...arc(0, 0, r, 0.05, Math.PI * 2 - 0.05, n - 3),
  [r * 0.9 * Math.cos(-0.05), r * 0.9 * Math.sin(-0.05)], [r * 0.9 * Math.cos(0.05), r * 0.9 * Math.sin(0.05)],
];
const slot = (length: number, r: number, n: number): Loop => [...arc(length, 0, r, -Math.PI / 2, Math.PI / 2, n), ...arc(0, 0, r, Math.PI / 2, Math.PI * 1.5, n)];
const jitter = (loop: Loop, amount: number, random: () => number): Loop => loop.map(([x, y]) => [x + (random() * 2 - 1) * amount, y + (random() * 2 - 1) * amount]);
const rotate = (loop: Loop, by: number): Loop => loop.map((_, i) => loop[(i + by) % loop.length]);
const subdivide = (loop: Loop, parts: number): Loop => loop.flatMap(([x, y], i) => {
  const [nx, ny] = loop[(i + 1) % loop.length];
  return Array.from({ length: parts }, (_, k): DxfPoint => [x + (nx - x) * k / parts, y + (ny - y) * k / parts]);
});
/** A very flat curve over a chord, wobbling by `noise`, closed by a box below it. */
const flatCurve = (radius: number, n: number, chord: number, noise: number, random: () => number): Loop => {
  const half = Math.asin(chord / 2 / radius);
  return [...jitter(arc(0, -radius, radius, Math.PI / 2 + half, Math.PI / 2 - half, n - 1), noise, random), [chord / 2, -5], [-chord / 2, -5]];
};
const noisySide = (n: number, length: number, noise: number, random: () => number): Loop => [
  ...Array.from({ length: n }, (_, i): DxfPoint => [length * i / (n - 1), (random() * 2 - 1) * noise]), [length, -4], [0, -4],
];
const kinds = (entities: DxfEntity[]) => entities.map((entity) => entity.type[0]).join("");

describe("cleaning a loop without taking corners out of the list one by one", () => {
  it("drops the same corners as the plain way", () => {
    const random = rng(11);
    const square: Loop = [[0, 0], [40, 0], [40, 40], [0, 40]];
    expect(cleanDxfLoop(subdivide(square, 500))).toStrictEqual(plainClean(subdivide(square, 500)));
    expect(cleanDxfLoop(subdivide(square, 500))).toHaveLength(4);
    for (const noise of [0, 5e-5, 9e-5, 1.1e-4, 3e-4]) {
      for (const parts of [1, 2, 3, 7, 60]) {
        for (const corners of [3, 4, 5, 9]) {
          const loop = jitter(subdivide(circle(20, corners, 0.2), parts), noise, random);
          expect(cleanDxfLoop(loop)).toStrictEqual(plainClean(loop));
          expect(cleanDxfLoop(rotate(loop, 1))).toStrictEqual(plainClean(rotate(loop, 1)));
          expect(cleanDxfLoop([...loop].reverse())).toStrictEqual(plainClean([...loop].reverse()));
        }
      }
    }
    // Fewer corners than a pass may leave, corners that are no numbers, corners all on one line.
    for (const loop of [
      [], [[1, 1]], [[0, 0], [5, 5]], [[0, 0], [5, 0], [10, 0]], [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 0.00001]],
      [[0, 0], [Number.NaN, 2], [10, 0], [10, 10], [Number.POSITIVE_INFINITY, 3], [0, 10]], [[0, 0], [0, 0], [5, 0], [5, 0], [5, 5], [0, 0]],
    ] as Loop[]) expect(cleanDxfLoop(loop)).toStrictEqual(plainClean(loop));
  });
});

describe("the longest arc from a corner, found with fewer runs tried", () => {
  it("reads round shapes as the plain way does", () => {
    for (const r of [0.5, 3, 25, 150]) {
      for (const n of [4, 9, 16, 40, 97, 240]) {
        expectAsPlain(dShape(r, n));
        expectAsPlain(notchedDisc(r, Math.max(n, 6)));
        expectAsPlain(arc(0, 0, r, 0, Math.PI, n));
        expectAsPlain(circle(r, n).map(([x, y]) => [x * 1.7, y]));
      }
      for (const n of [1, 2, 5, 14, 40]) {
        expectAsPlain(roundedRect(r * 5, r * 3, r, n));
        expectAsPlain(slot(r * 4, r, n * 2));
        expectAsPlain(slot(r * 0.3, r, n * 2));
      }
    }
    expect(kinds(expectAsPlain(dShape(25, 240)))).toMatch(/^(al|la)$/);
    expect(kinds(expectAsPlain(roundedRect(60, 40, 5, 40)))).toMatch(/^(lalalala|alalalal)$/);
    expect(kinds(expectAsPlain(slot(20, 3, 30)))).toMatch(/^(lala|alal)$/);
    expect(kinds(expectAsPlain(notchedDisc(30, 120))).replace(/l/g, "")).toBe("a");
    expect(dxfLoopEntities(circle(10, 64))).toHaveLength(1);
  });

  it("reads polygons and wobbly outlines as the plain way does, both ways round", () => {
    const random = rng(23);
    for (const n of [3, 4, 5, 6, 8, 12]) {
      expectAsPlain(circle(20, n, 0.3));
      expectAsPlain(circle(20, n * 2).map(([x, y], i) => (i % 2 ? [x * 0.4, y * 0.4] : [x, y])));
      expectAsPlain(subdivide(circle(20, n, 0.3), 40));
    }
    for (const noise of [9e-5, 5e-4, 2e-3, 4.9e-3, 9e-3, 0.0101, 0.03]) {
      for (const n of [5, 30, 110]) {
        for (const loop of [
          jitter(circle(40, n), noise, random), jitter(roundedRect(60, 40, 8, n), noise, random), jitter(dShape(30, n), noise, random),
          jitter(subdivide(circle(20, 5), n), noise, random),
        ]) {
          expectAsPlain(loop);
          expectAsPlain([...loop].reverse());
        }
      }
    }
  });

  it("gives the same from whichever corner the loop is told", () => {
    const random = rng(31);
    for (const loop of [roundedRect(30, 20, 5, 9), dShape(12, 40), notchedDisc(30, 50), jitter(roundedRect(30, 20, 5, 9), 2e-3, random), flatCurve(8000, 30, 24, 5e-4, random)]) {
      for (let by = 0; by < loop.length; by += 1) {
        expectAsPlain(rotate(loop, by));
        expectAsPlain(rotate([...loop].reverse(), by));
      }
    }
  });
});

describe("a stretch flat within the tolerance, read as lines at once", () => {
  it("is all lines, as the plain way finds corner by corner", () => {
    const random = rng(47);
    // A curve 24 mm long on a circle of 8 m bends 0.009 mm: every run on it is a line, not an arc.
    const curve = flatCurve(8000, 120, 24, 5e-4, random);
    expect(kinds(expectAsPlain(curve))).toMatch(/^l+$/);
    const side = noisySide(120, 60, 3e-3, random);
    expect(kinds(expectAsPlain(side))).toMatch(/^l+$/);
    expect(kinds(expectAsPlain([...side].reverse()))).toMatch(/^l+$/);
  });

  it("stays out of it where the stretch is too wide, bends or turns back", () => {
    const random = rng(53);
    for (const noise of [4.9e-3, 4.99e-3, 5e-3, 5.01e-3, 5.2e-3, 6e-3, 0.011]) {
      expectAsPlain(noisySide(90, 60, noise, random));
      // Two corners sit exactly at the two edges of a band as wide as the tolerance.
      const edged = noisySide(60, 30, noise * 0.2, random);
      edged[20] = [edged[20][0], noise];
      edged[41] = [edged[41][0], -noise];
      expectAsPlain(edged);
    }
    for (const radius of [200, 2000, 8000, 50_000, 99_000, 150_000]) {
      for (const noise of [0, 2e-4, 2e-3, 6e-3]) {
        expectAsPlain(flatCurve(radius, 80, 24, noise, random));
        expectAsPlain(flatCurve(radius, 80, 60, noise, random));
      }
    }
    // Corners that step back along the stretch.
    const back = noisySide(80, 40, 2e-3, random);
    [back[30], back[31]] = [back[31], back[30]];
    expectAsPlain(back);
  });
});

describe("random loops", () => {
  it("come out as the plain way reads them", () => {
    const random = rng(20261130);
    for (let i = 0; i < 400; i += 1) {
      const n = 3 + Math.floor(random() * 70);
      const scale = 10 ** (random() * 4 - 1);
      const kind = i % 5;
      let loop: Loop;
      if (kind === 0) loop = Array.from({ length: n }, (): DxfPoint => [random() * scale, random() * scale]);
      else if (kind === 1) {
        const waves = 1 + Math.floor(random() * 5), depth = random() * 0.5;
        loop = circle(1, n).map(([x, y], k) => {
          const r = scale * (1 + depth * Math.sin(waves * k / n * Math.PI * 2));
          return [x * r, y * r];
        });
      } else if (kind === 2) loop = jitter(roundedRect(scale * 4, scale * 2, scale * random() * 0.9, 2 + Math.floor(random() * 20)), [0, 1e-4, 1e-3, 5e-3, 0.012][i % 4], random);
      else if (kind === 3) loop = flatCurve(10 ** (2 + random() * 3.2), n, 2 + random() * 60, [0, 1e-4, 5e-4, 5e-3, 0.011][Math.floor(random() * 5)], random);
      else loop = noisySide(n, 1 + random() * 200, [1e-4, 5e-4, 3e-3, 5e-3, 0.01, 0.02][Math.floor(random() * 6)], random);
      expectAsPlain(loop);
      if (i % 3 === 0) expectAsPlain([...loop].reverse());
    }
  });
});
