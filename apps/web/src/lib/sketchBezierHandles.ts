import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

type Pt = { x: number; z: number };
type Handles = { handleIn: Pt; handleOut: Pt };

/** A handle that lies on its own point cannot be seen or grabbed, and bends nothing (#636). */
export function isDegenerateHandle(point: Pt, handle: Pt | undefined) {
  return !handle || (Math.abs(handle.x - point.x) < 1e-9 && Math.abs(handle.z - point.z) < 1e-9);
}

/** A third of the way from `point` to `toward`: where a handle with no length of its own is drawn and, once pulled, starts. */
export function thirdToward(point: Pt, toward: Pt): Pt {
  return { x: point.x + (toward.x - point.x) / 3, z: point.z + (toward.z - point.z) / 3 };
}

/**
 * What a new Bezier point gets from a plain click: a handle that lies on the point itself, on the side that leads
 * to it, as in Tinkercad. It pulls nothing, so the side arrives straight from the handle of the point before, and a
 * chain of plain clicks stays straight. It is drawn a third of the way back (displayedHandle), so it can be taken
 * at once (#636). Before, it lay a third of the way back and pulled, with its mirror image on the far side, and the
 * side came out flatter than in Tinkercad (mail from Making Layers after 1.189.0). Null when nothing leads to it.
 */
export function clickedHandles(from: Pt | null, point: Pt): { handleIn: Pt } | null {
  if (!from || (Math.abs(from.x - point.x) < 1e-9 && Math.abs(from.z - point.z) < 1e-9)) return null;
  return { handleIn: { x: point.x, z: point.z } };
}

/**
 * A side only bends when both of its ends have the handle that faces it. The Bezier tool gives every new point
 * handles, but a point that was there before - one it starts from or ends on - has none unless it was curved
 * already, and the side stayed straight (#635). Here the point the side starts from gets an outgoing handle, and
 * the point it ends on an incoming one. Where nothing was dragged out of the end, its handle lies on the point
 * itself, and the start's always does (withBezierStartHandle); handles a point already has are left alone.
 *
 * `dragged` is what the pointer pulled out of `pointId` (the same handles the tool gives a new point), null for a
 * plain click. `activeId` is the point the chain runs from, null when `pointId` starts it. Null when nothing changes.
 */
export function withBezierHandles(
  profile: SketchProfile,
  pointId: string,
  dragged: Handles | null,
  activeId: string | null,
  mode: "smooth" | "split" = "smooth",
): SketchProfile | null {
  const next = cloneSketchProfile(profile);
  const point = next.points.find((entry) => entry.id === pointId);
  if (!point) return null;
  const active = activeId && activeId !== pointId ? next.points.find((entry) => entry.id === activeId) ?? null : null;
  let changed = false;
  // A locked corner keeps what it has: a side may start or end there, but a handle added to it - even one lying on it -
  // counted as a change to the locked outline, and the whole side was refused (Antigravity round 33).
  if (point.locked) {
    if (active && !active.locked && !active.handleOut) {
      active.handleOut = { x: active.x, z: active.z };
      return next;
    }
    return null;
  }
  const pulled = dragged && !isDegenerateHandle(point, dragged.handleOut) ? dragged : null;
  // Handles lying on the point (from a click, or the start's from withBezierStartHandle) pull nothing and do not count:
  // a drag on such a point still makes it smooth or split (Antigravity round 28).
  const hadHandles = !isDegenerateHandle(point, point.handleIn) || !isDegenerateHandle(point, point.handleOut);
  // The side that ends here needs the incoming handle, the one that starts here the outgoing one; a drag sets the
  // facing one and fills the other with its mirror image only when it is missing.
  if (activeId) {
    if (pulled) {
      point.handleIn = pulled.handleIn;
      changed = true;
      if (isDegenerateHandle(point, point.handleOut)) point.handleOut = pulled.handleOut;
    } else if (!point.handleIn && active) {
      // Only clicked: the handle lies on the point and pulls nothing, see clickedHandles.
      point.handleIn = { x: point.x, z: point.z };
      changed = true;
    }
  } else if (pulled) {
    point.handleOut = pulled.handleOut;
    changed = true;
    if (isDegenerateHandle(point, point.handleIn)) point.handleIn = pulled.handleIn;
  }
  if (pulled && !hadHandles) point.mode = mode;
  if (active && !active.locked && !active.handleOut) {
    // The start the side runs from pulls nothing, clicked or dragged at this end, see withBezierStartHandle.
    active.handleOut = { x: active.x, z: active.z };
    changed = true;
  }
  return changed ? next : null;
}

/**
 * The outgoing handle the point a chain runs from needs for the next side to bend, or the profile itself when it
 * has one. It lies on the start point itself and pulls nothing: the side leaves the start straight toward the
 * handle at its end, as in Tinkercad, and two plain clicks give a straight side that stays straight when either end
 * is moved. A third of the way along, it gave the side a small kink at its start (mail from Making Layers after
 * 1.189.0), and after a plain click it stayed where it was when the end moved, and bent the side. It is still drawn
 * a third of the way (displayedHandle) and can be taken there.
 */
export function withBezierStartHandle(profile: SketchProfile, activeId: string | null): SketchProfile {
  if (!activeId) return profile;
  const active = profile.points.find((entry) => entry.id === activeId);
  if (!active || active.handleOut || active.locked) return profile;
  const handleOut = { x: active.x, z: active.z };
  return { ...profile, points: profile.points.map((entry) => (entry.id === activeId ? { ...entry, handleOut } : entry)) };
}

/**
 * The curve the Bezier tool would draw from `active` to a plain click at `end`, as an SVG path, or null when that
 * side comes out straight. It bends when the point the chain runs from has a real outgoing handle, or when the click
 * lands on a point that has a real incoming handle already (closing on a start that was dragged out); a clicked new
 * end pulls nothing (clickedHandles).
 */
export function bezierClickPreviewPath(active: Pt & { handleOut?: Pt }, end: Pt, endHandleIn?: Pt): string | null {
  if (isDegenerateHandle(active, end)) return null;
  const outReal = !isDegenerateHandle(active, active.handleOut);
  const inReal = !isDegenerateHandle(end, endHandleIn);
  if (!outReal && !inReal) return null;
  const handleOut = outReal ? (active.handleOut as Pt) : active;
  const handleIn = inReal ? (endHandleIn as Pt) : end;
  return `M ${active.x} ${active.z} C ${handleOut.x} ${handleOut.z} ${handleIn.x} ${handleIn.z} ${end.x} ${end.z}`;
}

/**
 * Where a handle is drawn. One that lies on its point (older sketches kept those from a click) is shown a third of
 * the way to the neighbour on that side, so it can be taken; the curve stays as it is until it is dragged.
 */
export function displayedHandle(profile: SketchProfile, point: SketchPoint, which: "in" | "out"): Pt | undefined {
  const handle = which === "in" ? point.handleIn : point.handleOut;
  if (!handle || !isDegenerateHandle(point, handle)) return handle;
  const side = profile.segments.find((segment) => (which === "in" ? segment.endId : segment.startId) === point.id && (segment.kind ?? "line") !== "line");
  const neighbourId = side ? (which === "in" ? side.startId : side.endId) : null;
  const neighbour = neighbourId ? profile.points.find((entry) => entry.id === neighbourId) : null;
  return neighbour ? thirdToward(point, neighbour) : handle;
}

/**
 * Where a handle lies from its own point, as it is drawn (#1250): the numbers its fields show. Undefined when the
 * point has no such handle.
 */
export function handleOffset(profile: SketchProfile, point: SketchPoint, which: "in" | "out"): Pt | undefined {
  const at = displayedHandle(profile, point, which);
  return at ? { x: at.x - point.x, z: at.z - point.z } : undefined;
}

/** Where a handle goes for a typed offset from its point, kept on the plate as a dragged one is (#1250). */
export function handleAtOffset(point: Pt, offset: Pt, reach: { halfWidth: number; halfDepth: number }): Pt {
  return {
    x: Math.min(reach.halfWidth, Math.max(-reach.halfWidth, point.x + offset.x)),
    z: Math.min(reach.halfDepth, Math.max(-reach.halfDepth, point.z + offset.z)),
  };
}
