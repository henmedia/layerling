import { createLocalId, localIdBase } from "@/lib/localIds";
import { defaultProfileBarSnap, MAX_PROFILE_BAR_FILL_PLAY, maxProfileBarFillPlay, maxProfileBarSnap, MIN_PROFILE_BAR_SNAP, normalizeProfileBarType, profileBarFillBar, profileBarFillSize } from "@/lib/profileBar";
import { bodyLocked } from "@/lib/shapeLock";
import type { ProfileBarFill, WorkplaneShape } from "@/types/layerling";

/*
 * The fill of a slotted profile bar's slots (Discussion #3039): a profile bar of its own, as long as the bar, that fills a
 * slot down to its floor. It lies beside the bar, ready to print, and follows it while the bar is there. It keeps the
 * section it was made for, so it stands without the bar too: with the bar deleted it stays, a body of its own.
 *
 * There are two: the solid one, slid in from the bar's end, and a strip that snaps in from outside and comes out again. A
 * bar can have one of each.
 */

export type ProfileBarFillKind = "solid" | "snap";
export const profileBarFillKind = (shape: WorkplaneShape): ProfileBarFillKind => (shape.profileBarFill?.snap === undefined ? "solid" : "snap");

export const DEFAULT_PROFILE_BAR_FILL_PLAY = 0.2;
/** Free room between the bar and its fill on the plate. */
const BESIDE = 5;

/** The shape while it still is a profile bar with settings; null for one whose edges were worked on. */
const barOf = (shape: WorkplaneShape | null | undefined) => (shape?.kind === "profileBar" && !shape.edgeTreatments?.length ? shape : null);

/** Whether this is a slotted bar, whose slots can have a fill. */
export function isSlottedBar(shape: WorkplaneShape | null | undefined) {
  return Boolean(barOf(shape) && normalizeProfileBarType(shape!.profileBarType) === "slotted");
}

/** The fill of this kind of this bar among the shapes, if it has one, also one whose edges were worked on since. */
export function profileBarFillOf(bar: WorkplaneShape, shapes: readonly WorkplaneShape[], kind: ProfileBarFillKind = "solid") {
  return shapes.find((shape) => shape.profileBarFill?.of === bar.id && profileBarFillKind(shape) === kind) ?? null;
}

/** The play within what the slot takes, or null for a slot that takes no fill. */
export function profileBarFillPlay(bar: ProfileBarFill["bar"], play: number | null | undefined, kind: ProfileBarFillKind = "solid") {
  const most = maxProfileBarFillPlay(bar, kind === "snap");
  if (most === null) return null;
  const wanted = typeof play === "number" && Number.isFinite(play) ? play : DEFAULT_PROFILE_BAR_FILL_PLAY;
  return Math.min(most, MAX_PROFILE_BAR_FILL_PLAY, Math.max(0, wanted));
}

/** The same fill as a body of its own. */
export function withoutBar({ of: _of, ...fill }: ProfileBarFill): ProfileBarFill {
  return fill;
}

/** What makes a bar the fill `fill` describes, at its own size. As a hole it grows by its play and is the slot itself. */
function fillPatch(fill: ProfileBarFill, depth: number) {
  const play = profileBarFillPlay(fill.bar, fill.play, fill.snap === undefined ? "solid" : "snap");
  if (play === null) return null;
  const profileBarFill = { ...fill, play };
  if (fill.snap !== undefined) profileBarFill.snap = Math.min(maxProfileBarSnap(fill.bar, play)!, Math.max(MIN_PROFILE_BAR_SNAP, fill.snap));
  const size = profileBarFillSize(profileBarFill);
  return size && { profileBarType: "insert" as const, profileBarFill, profileBarClearance: play, ...size, depth, size: Math.max(size.width, depth) };
}

/** Another play for a fill: the gap to its slot, so its size follows. */
export function profileBarFillPlayPatch(shape: WorkplaneShape, play: number): Partial<WorkplaneShape> {
  return (shape.profileBarFill && fillPatch({ ...shape.profileBarFill, play }, shape.depth ?? shape.size)) || {};
}

/** How far a snap-in strip reaches behind the lips: more holds tighter, and is harder to press in and take out. */
export function profileBarSnapPatch(shape: WorkplaneShape, snap: number): Partial<WorkplaneShape> {
  return (shape.profileBarFill?.snap !== undefined && fillPatch({ ...shape.profileBarFill, snap }, shape.depth ?? shape.size)) || {};
}

/** Whether two bodies' boxes meet as seen from above, whichever way they are turned. */
function boxesMeet(a: WorkplaneShape, b: WorkplaneShape) {
  const reach = (shape: WorkplaneShape) => {
    const turn = ((shape.rotation ?? 0) * Math.PI) / 180;
    const [c, s, w, d] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn)), (shape.width ?? shape.size) / 2, (shape.depth ?? shape.size) / 2];
    return { x: c * w + s * d, z: s * w + c * d };
  };
  const [ra, rb] = [reach(a), reach(b)];
  return Math.abs(a.x - b.x) < ra.x + rb.x && Math.abs(a.z - b.z) < ra.z + rb.z;
}

/** A new fill for a bar, lying on the plate beside it: to the right, or to the left where something stands there. */
export function newProfileBarFill(bar: WorkplaneShape, play: number | null | undefined, name: string, others: readonly WorkplaneShape[] = [], kind: ProfileBarFillKind = "solid"): WorkplaneShape | null {
  const section = profileBarFillBar({ ...bar, width: bar.width ?? bar.size });
  const patch = fillPatch({ of: bar.id, play: play ?? DEFAULT_PROFILE_BAR_FILL_PLAY, ...(kind === "snap" ? { snap: defaultProfileBarSnap(section) } : {}), bar: section }, bar.depth ?? bar.size);
  if (!patch) return null;
  const turn = ((bar.rotation ?? 0) * Math.PI) / 180;
  const away = (bar.width ?? bar.size) / 2 + BESIDE + patch.width / 2;
  const at = (side: 1 | -1): WorkplaneShape => ({
    ...patch,
    id: createLocalId("profile-bar-fill"),
    name,
    kind: "profileBar",
    color: bar.color,
    rotation: bar.rotation,
    elevation: 0,
    x: bar.x + side * Math.cos(turn) * away,
    z: bar.z - side * Math.sin(turn) * away,
    ...(bar.finish !== undefined ? { finish: bar.finish } : {}),
    ...(bar.transparent !== undefined ? { transparent: bar.transparent } : {}),
    ...(bar.listFolder !== undefined ? { listFolder: bar.listFolder } : {}),
  });
  const right = at(1);
  const free = (made: WorkplaneShape) => others.every((other) => other.id === bar.id || other.hidden || !boxesMeet(made, other));
  if (free(right)) return right;
  const left = at(-1);
  return free(left) ? left : right;
}

/** Whether a selection holds a fill that its bar sets back to its own measure whatever is pulled: size handles there would only confuse. */
export function selectionHoldsFollowingFill(shapesById: ReadonlyMap<string, WorkplaneShape>, selectedIds: readonly string[], withHidden = false) {
  const pulled = new Set<string>();
  const fills: WorkplaneShape[] = [];
  const walk = (shape: WorkplaneShape) => {
    pulled.add(shape.id);
    if (barOf(shape)?.profileBarFill?.of) fills.push(shape);
    shape.groupedShapes?.forEach(walk);
  };
  for (const id of selectedIds) {
    const shape = shapesById.get(id);
    if (shape && (withHidden || !shape.hidden)) walk(shape);
  }
  return fills.some(({ profileBarFill }) => isSlottedBar(shapesById.get(profileBarFill!.of!)) && !pulled.has(profileBarFill!.of!));
}

/** Whether two states of a bar differ in anything its fill takes from it, or it asks of its fill. */
const barChanged = (a: WorkplaneShape, b: WorkplaneShape) => a !== b && (["kind", "width", "depth", "height", "profileBarType", "profileBarWeb", "profileBarFlange",
  "profileBarSlot", "profileBarDouble", "profileBarFill", "locked", "shapeLocked", "edgeTreatments"] as const).some((key) => a[key] !== b[key]);

const near = (a: number | undefined, b: number) => Math.abs((a ?? 0) - b) <= 1e-6 * Math.max(1, Math.abs(b));

/** The fill as its bar asks for it; the same object when nothing needs to change. */
function followed(fill: WorkplaneShape, bar: WorkplaneShape, barMoved: boolean): WorkplaneShape {
  const link = fill.profileBarFill!;
  const section = profileBarFillBar({ ...bar, width: bar.width ?? bar.size });
  // A strip nobody set the reach of has the usual one for the new slot too.
  const usual = link.snap !== undefined && near(link.snap, defaultProfileBarSnap(link.bar));
  const patch = fillPatch({ ...link, ...(usual ? { snap: defaultProfileBarSnap(section) } : {}), bar: section }, bar.depth ?? bar.size);
  // A slot that takes no fill leaves the one there is alone.
  if (!patch) return fill;
  const sameSection = JSON.stringify(link) === JSON.stringify(patch.profileBarFill);
  // One whose edges were worked on cannot be built again: it is a body of its own once its bar changes.
  if (!barOf(fill)) return barMoved && (!sameSection || !near(fill.depth, patch.depth)) ? { ...fill, profileBarFill: withoutBar(link) } : fill;
  if (sameSection && near(fill.width, patch.width) && near(fill.depth, patch.depth) && near(fill.height, patch.height)) return fill;
  return { ...fill, ...patch };
}

/** The fill of a bar that has no slots any more: gone with them, but one whose edges were worked on is a body of its own then. */
function withoutSlot(fill: WorkplaneShape, barMoved: boolean): WorkplaneShape | null {
  if (barOf(fill)) return null;
  return barMoved ? { ...fill, profileBarFill: withoutBar(fill.profileBarFill!) } : fill;
}

/** The fills whose bar got another id from a group round it linked to it again. The same array when none is. */
function linkedAgain(shapes: WorkplaneShape[]): WorkplaneShape[] {
  const present = new Set(shapes.map((shape) => shape.id));
  if (!shapes.some((shape) => shape.profileBarFill?.of && !present.has(shape.profileBarFill.of))) return shapes;
  const bars = shapes.filter(isSlottedBar);
  let linked = false;
  const next = shapes.map((shape) => {
    const of = shape.profileBarFill?.of;
    if (!of || present.has(of)) return shape;
    const own = bars.filter((bar) => localIdBase(bar.id) === localIdBase(of));
    if (own.length !== 1) return shape;
    linked = true;
    return { ...shape, profileBarFill: { ...shape.profileBarFill!, of: own[0].id } };
  });
  return linked ? next : shapes;
}

/**
 * The shapes of a step with every fill following its bar, whatever made the step. Only a fill that changed, or whose bar
 * did, is looked at. A bar turned into another profile takes its fill along, unless that is locked
 * or its edges were worked on; a deleted one leaves it.
 */
export function withProfileBarFillsFollowing(before: readonly WorkplaneShape[], asked: WorkplaneShape[]): WorkplaneShape[] {
  if (!asked.some((shape) => shape.profileBarFill?.of)) return asked;
  const next = linkedAgain(asked);
  const wanted = new Set(next.flatMap((shape) => (shape.profileBarFill?.of ? [shape.id, shape.profileBarFill.of] : [])));
  const pick = (shapes: readonly WorkplaneShape[]) => new Map(shapes.filter((shape) => wanted.has(shape.id)).map((shape) => [shape.id, shape]));
  const [old, now] = [pick(before), pick(next)];
  const changed = (id: string) => {
    const [a, b] = [old.get(id), now.get(id)];
    return Boolean(b && (!a || barChanged(a, b)));
  };
  let moved = false;
  const result = next.flatMap((shape) => {
    const of = shape.profileBarFill?.of;
    const bar = of ? barOf(now.get(of)) : null;
    if (!bar || bodyLocked(shape) || !(changed(of!) || changed(shape.id))) return [shape];
    const made = isSlottedBar(bar) ? followed(shape, bar, changed(of!)) : withoutSlot(shape, changed(of!));
    if (made !== shape) moved = true;
    return made ? [made] : [];
  });
  return moved ? result : next;
}
