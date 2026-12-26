/*
 * Room for the rotate arrows (#2020): on a thin body the arrows of two axes come to stand on each other on the
 * screen, and the label with the angles stood on top of them. Both are laid out here, in screen pixels.
 */

type ScreenPoint = { x: number; y: number };

/** The least distance of two rotate arrows' middles on the screen: each can still be told apart and taken with a finger. */
export const ROTATE_ARROW_GAP = 46;
/** How far an arrow's picture reaches from its middle. */
export const ROTATE_ARROW_REACH = 28;
/** Minimum screen distance (px) from a rotate arrow's middle to a covering size box (and its pin). */
export const ROTATE_ARROW_BOX_CLEARANCE = 22;
/** Smooth lateral fade band (px) outside the clearance zone so turning or dragging never makes an arrow jump. */
const ROTATE_ARROW_BOX_FADE = 40;
/** Smooth radial fade band (px) when a box moves ahead of the arrow while zooming closely in. */
const ROTATE_ARROW_BOX_NEAR_FADE = 85;
const ROUNDS = 6;

export type SizeBoxRect = { left: number; right: number; top: number; bottom: number };

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Smooth push along unit ray `(ux, uy)` from `(curX, curY)` to clear `box` by at least `clearance` px.
 * Every point `(u, v)` on `box` in ray coordinates contributes `max(0, u + clearance) * w(|v|)` where `w` is 1
 * inside `|v| <= clearance` and smoothly tapers to 0 over `ROTATE_ARROW_BOX_FADE` with zero derivative at both ends,
 * so the maximum over the box is Lipschitz-continuous everywhere with no steep corner cliffs.
 */
function smoothBoxPushAlongRay(
  curX: number,
  curY: number,
  ux: number,
  uy: number,
  box: SizeBoxRect,
  clearance: number,
): number {
  const vx = -uy;
  const vy = ux;
  const corners: Array<[number, number]> = [
    [box.left, box.top],
    [box.right, box.top],
    [box.right, box.bottom],
    [box.left, box.bottom],
  ];
  const pts = corners.map(([cx, cy]) => {
    const rx = cx - curX;
    const ry = cy - curY;
    return { u: rx * ux + ry * uy, v: rx * vx + ry * vy };
  });
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  for (const p of pts) {
    if (p.u < minU) minU = p.u;
    if (p.u > maxU) maxU = p.u;
    if (p.v < minV) minV = p.v;
    if (p.v > maxV) maxV = p.v;
  }
  const outer = clearance + ROTATE_ARROW_BOX_FADE;
  const nearOuter = clearance + ROTATE_ARROW_BOX_NEAR_FADE;
  const latDist = minV > 0 ? minV : maxV < 0 ? -maxV : 0;
  if (latDist >= outer || maxU <= -clearance || minU >= nearOuter) return 0;

  let best = 0;
  const evalPoint = (u: number, v: number) => {
    const need = u + clearance;
    if (need <= 0) return;
    const av = Math.abs(v);
    if (av >= outer) return;
    const wLat = av <= clearance ? 1 : smoothstep(outer, clearance, av);
    const candidate = need * wLat;
    if (candidate > best) best = candidate;
  };

  for (let i = 0; i < 4; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % 4];
    evalPoint(a.u, a.v);
    const dv = b.v - a.v;
    if (Math.abs(dv) > 1e-6) {
      for (const targetV of [-clearance, 0, clearance]) {
        const t = (targetV - a.v) / dv;
        if (t > 0 && t < 1) evalPoint(a.u + (b.u - a.u) * t, targetV);
      }
    }
    // Sample intermediate points along the edge so any interior peak inside the fade band is captured smoothly.
    for (let s = 1; s <= 7; s += 1) {
      const t = s / 8;
      evalPoint(a.u + (b.u - a.u) * t, a.v + dv * t);
    }
  }
  if (best <= 0) return 0;
  const wNear = minU <= clearance ? 1 : smoothstep(nearOuter, clearance, minU);
  return best * wNear;
}

/**
 * Moves any rotate arrow that a visible size box covers further out along its outward ray from `(baseX, baseY)`
 * so its middle can be grabbed cleanly. Uses a smooth fade band outside `clearance` so turning, dragging or
 * zooming the view glides continuously without jumping.
 */
export function clearRotateArrowsOfSizeBoxes<T extends ScreenPoint & { baseX: number; baseY: number }>(
  arrows: readonly T[],
  boxes: readonly SizeBoxRect[],
  clearance = ROTATE_ARROW_BOX_CLEARANCE,
): T[] {
  if (boxes.length === 0) return arrows.map((arrow) => ({ ...arrow }));
  return arrows.map((arrow) => {
    const dx = arrow.x - arrow.baseX;
    const dy = arrow.y - arrow.baseY;
    const length = Math.hypot(dx, dy);
    if (!Number.isFinite(length) || length < 1e-3) return { ...arrow };
    const ux = dx / length;
    const uy = dy / length;
    let totalPush = 0;
    for (const box of boxes) {
      const push = smoothBoxPushAlongRay(arrow.x, arrow.y, ux, uy, box, clearance);
      if (push > totalPush) totalPush = push;
    }
    return totalPush > 0 ? { ...arrow, x: arrow.x + ux * totalPush, y: arrow.y + uy * totalPush } : { ...arrow };
  });
}

/** Moves arrows that stand closer than `gap` apart, each half the way along the line between them; the others stay. */
export function spreadRotateArrows<T extends ScreenPoint>(arrows: readonly T[], gap = ROTATE_ARROW_GAP): T[] {
  const spread = arrows.map((arrow) => ({ ...arrow }));
  for (let round = 0; round < ROUNDS; round += 1) {
    let moved = false;
    for (let i = 0; i < spread.length; i += 1) {
      for (let j = i + 1; j < spread.length; j += 1) {
        const a = spread[i];
        const b = spread[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (!Number.isFinite(distance) || distance >= gap - 1e-6) continue;
        // Right on each other there is no line between them: side by side then.
        const way = distance > 1e-6 ? { x: dx / distance, y: dy / distance } : { x: 1, y: 0 };
        const half = (gap - distance) / 2;
        a.x -= way.x * half;
        a.y -= way.y * half;
        b.x += way.x * half;
        b.y += way.y * half;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return spread;
}

/** Two square 82 px catch zones (a finger's) that far apart never meet, whichever way they lie: no more room is needed. */
const ROTATE_ARROW_FULL_ROOM = 116;

/** Each arrow with the distance to its nearest neighbour; the style sheet keeps its grab area within half of that. */
export function withRotateArrowRooms<T extends ScreenPoint>(arrows: readonly T[]): Array<T & { room: number }> {
  return arrows.map((arrow, index) => ({
    ...arrow,
    room: arrows.reduce(
      (room, other, at) => (at === index ? room : Math.min(room, Math.round(Math.hypot(other.x - arrow.x, other.y - arrow.y)))),
      ROTATE_ARROW_FULL_ROOM,
    ),
  }));
}

/**
 * The place of a text's letter size: from `start` downwards, past every number box and handle it would cover, and inside the
 * visible area. Each obstacle is a box round its middle.
 */
export function letterSizeTagPoint(
  start: ScreenPoint,
  halfWidth: number,
  halfHeight: number,
  obstacles: ReadonlyArray<ScreenPoint & { halfWidth: number; halfHeight: number }>,
  area: { left: number; right: number; top: number; bottom: number },
): ScreenPoint {
  // In a view narrower than the tag it stands in the middle, not over one edge.
  const inside = (at: number, from: number, to: number, half: number) => (to - from < 2 * half ? (from + to) / 2 : Math.max(from + half, Math.min(to - half, at)));
  const x = inside(start.x, area.left, area.right, halfWidth);
  const inColumn = obstacles.filter((entry) => Math.abs(entry.x - x) < halfWidth + entry.halfWidth);
  const baseY = inside(start.y, area.top, area.bottom, halfHeight);
  let y = baseY;
  for (const other of [...inColumn].sort((a, b) => (a.y - a.halfHeight) - (b.y - b.halfHeight))) {
    if (Math.abs(other.y - y) < halfHeight + other.halfHeight) y = other.y + other.halfHeight + halfHeight;
  }
  if (y + halfHeight > area.bottom && area.bottom - area.top >= 2 * halfHeight) {
    // No room left below: step upward above the obstacles instead of clamping back onto them.
    let above = baseY;
    for (const other of [...inColumn].sort((a, b) => (b.y + b.halfHeight) - (a.y + a.halfHeight))) {
      if (Math.abs(other.y - above) < halfHeight + other.halfHeight) above = other.y - other.halfHeight - halfHeight;
    }
    if (above - halfHeight >= area.top) y = above;
  }
  return { x, y: inside(y, area.top, area.bottom, halfHeight) };
}

/** The label's place below the lowest handle, centred under the selection, and below every rotate arrow it would cover. */
export function angleBadgePoint(handles: readonly ScreenPoint[], rotateArrows: readonly ScreenPoint[], halfWidth = 85, halfHeight = 12): ScreenPoint {
  const x = handles.reduce((sum, handle) => sum + handle.x, 0) / handles.length;
  let y = Math.max(...handles.map((handle) => handle.y)) + 30;
  const inColumn = rotateArrows.filter((arrow) => Math.abs(arrow.x - x) < halfWidth + ROTATE_ARROW_REACH).sort((a, b) => a.y - b.y);
  for (const arrow of inColumn) {
    const clear = arrow.y + ROTATE_ARROW_REACH + halfHeight;
    if (y < clear && y > arrow.y - ROTATE_ARROW_REACH - halfHeight) y = clear;
  }
  return { x, y };
}
