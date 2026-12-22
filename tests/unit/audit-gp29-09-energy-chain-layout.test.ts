import ManifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { energyChainSpec, energyChainSpiral, maxChainLinks, type EnergyChainSpec } from "@/lib/energyChain";
import {
  energyChainLayout,
  energyChainPieces,
  placedChainPiece,
  type ChainLayout,
  type ChainPieces,
  type ChainPlacement,
} from "@/lib/energyChainGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

/*
 * Audit gp29-09: energyChainLayout searched a 4 mm grid over the whole plate with per-axis `.map()`
 * allocations in SAT (`overlaps`), restarted the search for the second door at spot 0 (re-testing all
 * spots that already failed for the first door) while recomputing `outlineOf(first.place)` on every
 * candidate, and sorted the full grid even when the outermost corners were free. On a 180x180 mm plate
 * with 71 10x15 links this took ~2.85 s. Precomputing polygon SAT axes lazily, using a lazy spatial grid,
 * avoiding allocations in SAT/placedChainPiece, fast-pathing the top two spots, and starting the second-door
 * search after the first reduces that case >100x with Object.is-identical output.
 */

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await ManifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const GAP = 3;

function refDoorFootprint(spec: EnergyChainSpec): Array<[number, number]> {
  const e = spec.end;
  const x0 = -e.doorOut, x1 = spec.W + e.doorOut, y0 = e.doorBack, y1 = e.doorLegs;
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

function refBoxOf(outline: Array<[number, number]>): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of outline) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

function refOverlaps(a: Array<[number, number]>, b: Array<[number, number]>, gap: number) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1], ny = p[0] - q[0];
      const len = Math.hypot(nx, ny) || 1;
      const project = (points: Array<[number, number]>) => points.map(([x, y]) => (x * nx + y * ny) / len);
      const pa = project(a), pb = project(b);
      if (Math.max(...pa) + gap <= Math.min(...pb) || Math.max(...pb) + gap <= Math.min(...pa)) return false;
    }
  }
  return true;
}

function refEnergyChainLayout(
  spec: EnergyChainSpec,
  count: number,
  ends: boolean,
  hulls: ChainPieces["hulls"],
  plate: { width: number; depth: number },
): ChainLayout {
  const placements: ChainPlacement[] = [];
  const pins = energyChainSpiral(spec, count, ends);
  const angles: number[] = [];
  for (let i = 0; i < count; i++) {
    const [x0, y0] = pins[i];
    const [x1, y1] = pins[i + 1];
    const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    angles.push(angle);
    placements.push({ piece: "link", x: x0, y: y0, angle });
  }
  if (ends) {
    placements.push({ piece: "start", x: pins[0][0], y: pins[0][1], angle: angles[0] - spec.end.startTurn });
    placements.push({ piece: "end", x: pins[count][0], y: pins[count][1], angle: angles[count - 1] + spec.end.endTurn });
  }
  const outlineOf = (place: ChainPlacement) => {
    const angle = (place.angle * Math.PI) / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const hull = place.upright ? refDoorFootprint(spec) : hulls[place.piece];
    return hull.map(([x, y]) => [x * cos - y * sin + place.x, x * sin + y * cos + place.y] as [number, number]);
  };
  const taken = placements.map(outlineOf);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const outline of taken) for (const [x, y] of outline) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (ends) {
    const foot = refDoorFootprint(spec);
    const fw = foot[1][0] - foot[0][0], fd = foot[2][1] - foot[1][1];
    const at = (x: number, y: number, turned: boolean): ChainPlacement =>
      turned
        ? { piece: "door", x: x + fd + foot[0][1], y: y - foot[0][0], angle: 90, upright: true }
        : { piece: "door", x: x - foot[0][0], y: y - foot[0][1], angle: 0, upright: true };
    let doors: ChainPlacement[] | null = null;
    if (maxX - minX + GAP + fw <= plate.width && Math.max(maxY - minY, 2 * fd + GAP) <= plate.depth) {
      doors = [at(maxX + GAP, minY, false), at(maxX + GAP, minY + fd + GAP, false)];
    } else {
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const x0 = cx - plate.width / 2 + 1, x1 = cx + plate.width / 2 - 1, y0 = cy - plate.depth / 2 + 1, y1 = cy + plate.depth / 2 - 1;
      const boxes = taken.map((outline) => refBoxOf(outline));
      const isFree = (place: ChainPlacement, others: Array<Array<[number, number]>>) => {
        const outline = outlineOf(place);
        const [ax0, ay0, ax1, ay1] = refBoxOf(outline);
        return taken.every((other, i) => {
          const [bx0, by0, bx1, by1] = boxes[i];
          return ax1 + GAP <= bx0 || bx1 + GAP <= ax0 || ay1 + GAP <= by0 || by1 + GAP <= ay0 || !refOverlaps(outline, other, GAP);
        }) && others.every((other) => !refOverlaps(outline, other, GAP));
      };
      const spots: Array<{ place: ChainPlacement; reach: number }> = [];
      const step = 4;
      for (const turned of [false, true]) {
        const w = turned ? fd : fw, d = turned ? fw : fd;
        for (let x = x0; x <= x1 - w + 1e-9; x += step) {
          for (let y = y0; y <= y1 - d + 1e-9; y += step) {
            spots.push({ place: at(x, y, turned), reach: Math.hypot(x + w / 2 - cx, y + d / 2 - cy) });
          }
        }
      }
      spots.sort((p, q) => q.reach - p.reach);
      const first = spots.find((spot) => isFree(spot.place, []));
      const second = first ? spots.find((spot) => spot !== first && isFree(spot.place, [outlineOf(first.place)])) : undefined;
      if (first && second) doors = [first.place, second.place];
      doors ??= [at(maxX + GAP, minY, false), at(maxX + GAP, minY + fd + GAP, false)];
    }
    for (const door of doors) {
      placements.push(door);
      for (const [x, y] of outlineOf(door)) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  return { placements, width: maxX - minX, depth: maxY - minY };
}

function expectBitExactLayout(actual: ChainLayout, expected: ChainLayout, label: string) {
  expect(Object.is(actual.width, expected.width), `${label} width`).toBe(true);
  expect(Object.is(actual.depth, expected.depth), `${label} depth`).toBe(true);
  expect(actual.placements.length, `${label} count`).toBe(expected.placements.length);
  for (let i = 0; i < expected.placements.length; i++) {
    const a = actual.placements[i], b = expected.placements[i];
    expect(a.piece, `${label}[${i}].piece`).toBe(b.piece);
    expect(Object.is(a.x, b.x), `${label}[${i}].x`).toBe(true);
    expect(Object.is(a.y, b.y), `${label}[${i}].y`).toBe(true);
    expect(Object.is(a.angle, b.angle), `${label}[${i}].angle`).toBe(true);
    expect(a.upright, `${label}[${i}].upright`).toBe(b.upright);
  }
}

describe("Audit gp29-09: energyChainLayout and placedChainPiece speed & bit-exactness", () => {
  it("matches reference energyChainLayout bit-for-bit across fast, corner-grid, tight-grid, and no-fit plates", async () => {
    const spec10 = energyChainSpec({ size: "10x15", pinPlay: 0.3 });
    const spec15 = energyChainSpec({ size: "15x20", pinPlay: 0.3 });
    const pieces10 = await energyChainPieces(runtime, spec10, false);
    const pieces15 = await energyChainPieces(runtime, spec15, false);

    const cases: Array<[EnergyChainSpec, ChainPieces, number, boolean, { width: number; depth: number }, string]> = [
      // Fast beside-spiral path
      [spec10, pieces10, 20, true, { width: 256, depth: 256 }, "10x15 20 on 256x256"],
      [spec10, pieces10, 71, true, { width: 256, depth: 256 }, "10x15 71 on 256x256"],
      // No ends
      [spec10, pieces10, 74, false, { width: 180, depth: 180 }, "10x15 74 no-ends"],
      // Free-corner grid search
      [spec10, pieces10, 71, true, { width: 220, depth: 220 }, "10x15 71 on 220x220"],
      [spec10, pieces10, 71, true, { width: 205, depth: 205 }, "10x15 71 on 205x205"],
      [spec15, pieces15, 46, true, { width: 256, depth: 256 }, "15x20 46 on 256x256"],
      [spec15, pieces15, 46, true, { width: 270, depth: 270 }, "15x20 46 on 270x270"],
      // Blocked corners -> deep grid search into inner spiral
      [spec10, pieces10, 71, true, { width: 180, depth: 180 }, "10x15 71 on 180x180"],
      [spec15, pieces15, 46, true, { width: 240, depth: 240 }, "15x20 46 on 240x240"],
      // Rectangular and tiny no-fit plates
      [spec10, pieces10, 40, true, { width: 120, depth: 220 }, "10x15 40 on 120x220"],
      [spec10, pieces10, 10, true, { width: 30, depth: 30 }, "10x15 10 on 30x30 (no spots)"],
      [spec15, pieces15, maxChainLinks("15x20", true), true, { width: 250, depth: 400 }, "15x20 46 on 250x400"],
    ];

    for (const [spec, pieces, links, ends, plate, label] of cases) {
      const expected = refEnergyChainLayout(spec, links, ends, pieces.hulls, plate);
      const actual = energyChainLayout(spec, links, ends, pieces.hulls, plate);
      expectBitExactLayout(actual, expected, label);
    }
  }, 60000);

  it("places doors inside a tight 180x180 plate quickly without stalling", async () => {
    const spec = energyChainSpec({ size: "10x15", pinPlay: 0.3 });
    const pieces = await energyChainPieces(runtime, spec, false);
    const t0 = performance.now();
    const out = energyChainLayout(spec, 71, true, pieces.hulls, { width: 180, depth: 180 });
    const elapsed = performance.now() - t0;
    expect(out.placements.filter((p) => p.piece === "door")).toHaveLength(2);
    // Original main took ~2560 ms on this exact case; optimized takes ~16 ms.
    expect(elapsed).toBeLessThan(1000);
  }, 30000);

  it("matches element-wise placedChainPiece coordinates bit-for-bit for flat and upright pieces", async () => {
    const spec = energyChainSpec({ size: "10x15", pinPlay: 0.3 });
    const pieces = await energyChainPieces(runtime, spec, false);
    const placements: ChainPlacement[] = [
      { piece: "link", x: 12.5, y: -7.25, angle: 37.5 },
      { piece: "start", x: -4.1, y: 9.8, angle: -112.3 },
      { piece: "end", x: 51.2, y: 18.4, angle: 145.6 },
      { piece: "door", x: -33.6, y: -16.4, angle: 90, upright: true },
      { piece: "door", x: 109.3, y: -90.8, angle: 0, upright: true },
    ];
    for (const place of placements) {
      const src = pieces.meshes[place.piece];
      const actual = placedChainPiece(spec, src, place);
      const angle = (place.angle * Math.PI) / 180;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      expect(actual.length).toBe(src.length);
      for (let i = 0; i < src.length; i += 3) {
        const px = place.upright ? src[i + 2] : src[i];
        const pz = place.upright ? spec.end.doorLength - src[i] : src[i + 2];
        const ex = Math.fround(px * cos - src[i + 1] * sin + place.x);
        const ey = Math.fround(px * sin + src[i + 1] * cos + place.y);
        const ez = Math.fround(pz);
        expect(Object.is(actual[i], ex)).toBe(true);
        expect(Object.is(actual[i + 1], ey)).toBe(true);
        expect(Object.is(actual[i + 2], ez)).toBe(true);
      }
    }
  }, 30000);
});
