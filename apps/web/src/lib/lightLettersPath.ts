import type { LightRing } from "@/lib/lightLetters";

/*
 * The way an LED strip takes through a letter: down the middle of its strokes, wherever the strip has room. The room is
 * laid on a fine grid and thinned to a line one cell wide (Zhang and Suen's thinning), the line is followed from branch
 * to branch, smoothed and given back in mm. It is where the mark and the rails go and how the length of the strip is
 * found; no wall is made from it.
 */

/** Cells along the longer side of a letter: fine enough for a smooth line, few enough to follow while a slider is dragged. */
const CELLS = 160;
const LEAST_CELL = 0.4;

type Grid = { width: number; height: number; cells: Uint8Array };

/** The cells whose middle lies inside an outline. */
function filledCells(rings: readonly LightRing[], left: number, top: number, cell: number, width: number, height: number): Uint8Array {
  const cells = new Uint8Array(width * height);
  const crossings: number[] = [];
  for (let row = 0; row < height; row += 1) {
    const z = top + (row + 0.5) * cell;
    crossings.length = 0;
    for (const ring of rings) {
      for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
        const [ax, az] = ring[index];
        const [bx, bz] = ring[before];
        if ((az > z) !== (bz > z)) crossings.push(((bx - ax) * (z - az)) / (bz - az) + ax);
      }
    }
    crossings.sort((a, b) => a - b);
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const from = Math.max(0, Math.ceil((crossings[index] - left) / cell - 0.5));
      const to = Math.min(width - 1, Math.floor((crossings[index + 1] - left) / cell - 0.5));
      for (let column = from; column <= to; column += 1) cells[row * width + column] = 1;
    }
  }
  return cells;
}

/** Zhang and Suen's thinning: takes cells off the rim, two sides at a time, until a line one cell wide is left. */
function thinned({ width, height, cells }: Grid): Uint8Array {
  const line = cells.slice();
  // Clockwise from the cell above.
  const around = [-width, -width + 1, 1, width + 1, width, width - 1, -1, -width - 1];
  const taken: number[] = [];
  for (let changed = true; changed;) {
    changed = false;
    for (let pass = 0; pass < 2; pass += 1) {
      taken.length = 0;
      for (let row = 1; row < height - 1; row += 1) {
        for (let column = 1; column < width - 1; column += 1) {
          const at = row * width + column;
          if (!line[at]) continue;
          let neighbours = 0;
          let steps = 0;
          for (let side = 0; side < 8; side += 1) {
            const here = line[at + around[side]];
            neighbours += here;
            if (!here && line[at + around[(side + 1) % 8]]) steps += 1;
          }
          if (neighbours < 2 || neighbours > 6 || steps !== 1) continue;
          const [up, right, down, left] = [line[at - width], line[at + 1], line[at + width], line[at - 1]];
          if (pass === 0 ? (up && right && down) || (right && down && left) : (up && right && left) || (up && down && left)) continue;
          taken.push(at);
        }
      }
      for (const at of taken) line[at] = 0;
      changed ||= taken.length > 0;
    }
  }
  return line;
}

/** A line without the points it can do without: those kept stray further than `slack` from the straight way between the points kept. */
export function simplifiedLine(points: LightRing, slack: number): LightRing {
  if (points.length < 3) return points;
  const kept = new Uint8Array(points.length);
  kept[0] = 1;
  kept[points.length - 1] = 1;
  const open: [number, number][] = [[0, points.length - 1]];
  while (open.length) {
    const [from, to] = open.pop()!;
    const [ax, az] = points[from];
    const [bx, bz] = points[to];
    const length = Math.hypot(bx - ax, bz - az);
    let worst = slack;
    let at = -1;
    for (let index = from + 1; index < to; index += 1) {
      const [x, z] = points[index];
      const off = length > 1e-9 ? Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / length : Math.hypot(x - ax, z - az);
      if (off > worst) {
        worst = off;
        at = index;
      }
    }
    if (at < 0) continue;
    kept[at] = 1;
    open.push([from, at], [at, to]);
  }
  return points.filter((_, index) => kept[index]);
}

/** A line of cells made smooth: each point the mean of those round it, the ends where they are. */
function smoothed(points: LightRing, closed: boolean): LightRing {
  let line = points;
  for (let round = 0; round < 10; round += 1) {
    line = line.map(([x, z], index): [number, number] => {
      if (!closed && (index === 0 || index === line.length - 1)) return [x, z];
      const [ax, az] = line[(index + line.length - 1) % line.length];
      const [bx, bz] = line[(index + 1) % line.length];
      return [(ax + 2 * x + bx) / 4, (az + 2 * z + bz) / 4];
    });
  }
  return line;
}

export const lineLength = (line: LightRing) => line.reduce((sum, [x, z], index) => (index ? sum + Math.hypot(x - line[index - 1][0], z - line[index - 1][1]) : 0), 0);

/**
 * The middle line of a letter's room where a strip fits: `room` is the room inside the walls, `reach` where the strip's
 * middle can go (the room less half the strip all round). Open lines, a closed one ending where it starts. `fine` is how
 * many cells the longer side of the letter is divided into.
 */
export function letterPath(room: readonly LightRing[], reach: readonly LightRing[], stripWidth: number, fine = CELLS): LightRing[] {
  if (!room.length || !reach.length) return [];
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const ring of room) {
    for (const [x, z] of ring) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
  }
  const cell = Math.max(LEAST_CELL, Math.max(maxX - minX, maxZ - minZ) / fine);
  const left = minX - 2 * cell;
  const top = minZ - 2 * cell;
  const width = Math.ceil((maxX - minX) / cell) + 4;
  const height = Math.ceil((maxZ - minZ) / cell) + 4;
  const line = thinned({ width, height, cells: filledCells(room, left, top, cell, width, height) });
  const allowed = filledCells(reach, left, top, cell, width, height);
  // A stroke the strip just fits has a reach narrower than a cell: a cell beside one that is allowed counts too.
  for (let at = width + 1; at < line.length - width - 1; at += 1) {
    if (!line[at]) continue;
    let near = false;
    for (const step of [0, 1, -1, width, -width, width + 1, width - 1, -width + 1, -width - 1]) near ||= Boolean(allowed[at + step]);
    if (!near) line[at] = 2;
  }
  for (let at = 0; at < line.length; at += 1) if (line[at] === 2) line[at] = 0;

  const steps = [-width, 1, width, -1, -width + 1, width + 1, width - 1, -width - 1];
  // A cell reached round a corner counts once: the diagonal is left out where a straight step leads there too.
  const next = (at: number) => steps.filter((step, side) => {
    if (!line[at + step]) return false;
    if (side < 4) return true;
    const across = Math.abs(step) === width + 1 ? Math.sign(step) : -Math.sign(step);
    return !line[at + across] && !line[at + step - across];
  }).map((step) => at + step);
  const node = (at: number) => next(at).length !== 2;
  const point = (at: number): [number, number] => [left + ((at % width) + 0.5) * cell, top + (Math.floor(at / width) + 0.5) * cell];
  const used = new Set<string>();
  const found: { cells: number[]; closed: boolean }[] = [];
  const follow = (start: number, second: number) => {
    const cells = [start, second];
    used.add(`${start}>${second}`);
    while (cells.length < line.length) {
      const at = cells[cells.length - 1];
      if (node(at) || at === start) break;
      const onward = next(at).find((other) => other !== cells[cells.length - 2]);
      if (onward === undefined) break;
      cells.push(onward);
    }
    used.add(`${cells[cells.length - 1]}>${cells[cells.length - 2]}`);
    return cells;
  };
  const visited = new Uint8Array(line.length);
  for (let at = 0; at < line.length; at += 1) {
    if (!line[at] || !node(at)) continue;
    visited[at] = 1;
    for (const second of next(at)) {
      if (used.has(`${at}>${second}`)) continue;
      const cells = follow(at, second);
      cells.forEach((one) => { visited[one] = 1; });
      found.push({ cells, closed: false });
    }
  }
  // What is left are rings without a branch, as in an O.
  for (let at = 0; at < line.length; at += 1) {
    if (!line[at] || visited[at]) continue;
    const [second] = next(at);
    if (second === undefined) continue;
    const cells = follow(at, second);
    cells.forEach((one) => { visited[one] = 1; });
    found.push({ cells, closed: cells[0] === cells[cells.length - 1] });
  }
  const loose = (at: number) => next(at).length < 2;
  const lines = found.flatMap(({ cells, closed }) => {
    const points = cells.map(point);
    const length = lineLength(points);
    // Short spurs run into a corner; the strip does not go there. A line on its own stays, however short.
    const spur = !closed && loose(cells[0]) !== loose(cells[cells.length - 1]);
    if ((spur && length < 0.8 * stripWidth) || points.length < 2) return [];
    const smooth = closed ? smoothed(points.slice(0, -1), true) : smoothed(points, false);
    const kept = simplifiedLine(closed ? [...smooth, smooth[0]] : smooth, 0.4 * cell);
    return kept.length >= 2 && lineLength(kept) > cell ? [kept] : [];
  });
  // Crumbs of the line, left where the room is wide enough for a moment only, are no way for a strip beside a real one.
  const touches = (line: LightRing) => lines.some((other) => other !== line && [line[0], line[line.length - 1]].some(([x, z]) => other.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 2 * cell)));
  const real = lines.some((line) => lineLength(line) >= stripWidth);
  return real ? lines.filter((line) => lineLength(line) >= 0.6 * stripWidth || touches(line)) : lines;
}
