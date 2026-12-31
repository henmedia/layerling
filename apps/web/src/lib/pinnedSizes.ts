import type { WorkplaneShape } from "@/types/layerling";
import { tubeInnerDiameter } from "@/lib/tubeDiameters";
import { tubeBellPlan } from "@/lib/tubeBell";
import { localIdBase } from "@/lib/localIds";
import { shapeHasShapeDeform } from "@/lib/workplaneShapes";
import { roundSideCount } from "@/lib/roundSideCount";
import { tubeProfileInnerSize, tubeProfileIsRegular, tubeProfileSize, tubeProfilesOf } from "@/lib/tubeProfile";

/** The sizes of a body that can be pinned on screen (Discussion #2458): its three sizes, and the bore of a round tube or ring. */
export type PinnedSizeAxis = "width" | "depth" | "height" | "inner";

export const PINNED_SIZE_AXES: readonly PinnedSizeAxis[] = ["width", "depth", "height", "inner"];

/**
 * The round bore of a tube or ring, in mm; null for any other body (an oval or a deformed tube has no one diameter).
 * The straight tube's profiles (#2556): a solid one has no bore, a square or hexagonal bore no one diameter, and a regular
 * square, hexagonal or octagonal outside round a round bore has one, as the profile builds it (Antigravity, round 34).
 */
export function pinnableBoreDiameter(shape: WorkplaneShape): number | null {
  if (shape.kind !== "tube" && shape.kind !== "ring") return null;
  // A tapered, leaning or sloped tube has no one round bore across its top.
  if (shapeHasShapeDeform(shape)) return null;
  const width = shape.width ?? shape.size;
  const depth = shape.depth ?? shape.size;
  if (!Number.isFinite(width) || !Number.isFinite(depth)) return null;
  const { profile, innerProfile } = tubeProfilesOf(shape);
  if (innerProfile !== "round") return null;
  const wall = shape.bevel ?? 4;
  if (profile === "round") {
    if (Math.abs(width - depth) >= 0.01) return null;
    const bell = tubeBellPlan(shape);
    return bell.active ? bell.pipeInnerDiameter : tubeInnerDiameter(width, wall);
  }
  if (!tubeProfileIsRegular(profile, width, depth)) return null;
  return tubeProfileInnerSize(profile, innerProfile, tubeProfileSize(profile, width, depth), wall, roundSideCount(shape.sides, width, depth));
}

/** The pinned sizes of a body in a fixed order; anything else a saved file may hold is dropped. */
export function pinnedSizesOf(shape: Pick<WorkplaneShape, "pinnedSizes"> | null | undefined): PinnedSizeAxis[] {
  const saved = Array.isArray(shape?.pinnedSizes) ? shape.pinnedSizes : [];
  return PINNED_SIZE_AXES.filter((axis) => saved.includes(axis));
}

/** The patch that pins a size, or lets it go again; `undefined` when the last one goes, so a saved file stays as it was. */
export function togglePinnedSizePatch(shape: Pick<WorkplaneShape, "pinnedSizes">, axis: PinnedSizeAxis): Pick<WorkplaneShape, "pinnedSizes"> {
  const current = pinnedSizesOf(shape);
  const next = current.includes(axis) ? current.filter((entry) => entry !== axis) : PINNED_SIZE_AXES.filter((entry) => entry === axis || current.includes(entry));
  return { pinnedSizes: next.length > 0 ? next : undefined };
}

/**
 * How far right of a size label's middle its pin stands: half the box (about 15 px of padding and border plus 7.4 px
 * a character, never under 43) and the pin's own radius, with a little air, so a long number keeps its last digit.
 */
export function pinShiftPx(label: string): number {
  const width = Math.max(43, 15 + 7.4 * label.length);
  return Math.round(width / 2 + 14);
}

/** The sizes of a selection of several bodies that can be pinned (Discussion #2464): the three of the box round them. */
export type PinnedSelectionAxis = Exclude<PinnedSizeAxis, "inner">;

export type PinnedSelection = NonNullable<WorkplaneShape["pinnedSelections"]>[number];

const SELECTION_AXES: readonly PinnedSelectionAxis[] = ["width", "depth", "height"];

/** The key of a selection's pinned sizes: its bodies' ids in a fixed order, so the same bodies find their pin again. */
export function selectionPinKey(ids: readonly string[]): string {
  return [...new Set(ids)].sort().join("|");
}

/** A body's entries for pinned selections, with anything a saved file may hold that is not one dropped. */
export function pinnedSelectionsOf(shape: Pick<WorkplaneShape, "pinnedSelections"> | null | undefined): PinnedSelection[] {
  const saved = Array.isArray(shape?.pinnedSelections) ? shape.pinnedSelections : [];
  return saved.flatMap((entry) => {
    if (!entry || typeof entry.key !== "string" || !Array.isArray(entry.ids) || !Array.isArray(entry.axes)) return [];
    const axes = SELECTION_AXES.filter((axis) => entry.axes.includes(axis));
    const ids = entry.ids.filter((id): id is string => typeof id === "string");
    return axes.length > 0 && ids.length > 1 ? [{ key: entry.key, ids, axes }] : [];
  });
}

/** The bodies of a pool by id, and by the id they had before any grouping (localIds.ts). */
type MemberIndex = { exact: Set<string>; byBase: Map<string, string> };

function memberIndex(pool: readonly WorkplaneShape[]): MemberIndex {
  const exact = new Set(pool.map((shape) => shape.id));
  const byBase = new Map<string, string>();
  for (const shape of pool) {
    if (shape.id.includes("-bore-")) continue;
    const base = localIdBase(shape.id);
    if (!byBase.has(base)) byBase.set(base, shape.id);
  }
  return { exact, byBase };
}

/**
 * The bodies of a pool that the ids of an entry name: by their id, or, for a body that was grouped and ungrouped
 * again since and so has an id derived from its own (localIds.ts), by the id it had before (Antigravity round 29), as
 * named selections find theirs (selectionSets.ts). The holes a tool put into a body carry such an ending too and are
 * not the body. Keyed by the entry's id.
 */
function entryMembers(ids: readonly string[], { exact, byBase }: MemberIndex): Map<string, string> {
  const found = new Map<string, string>();
  for (const id of ids) {
    const live = exact.has(id) ? id : id.includes("-bore-") ? undefined : byBase.get(localIdBase(id));
    if (live) found.set(id, live);
  }
  return found;
}

/** The ids of the bodies of the pool an entry names, once each. */
function standingIds(ids: readonly string[], index: MemberIndex): string[] {
  return [...new Set(entryMembers(ids, index).values())];
}

/**
 * The entries of a selection of several bodies: the one under its key, and those made for more bodies of which these
 * are the ones still standing (shown) in the design, so a pin outlives a deleted or hidden body and is not made twice.
 */
function selectionPinEntries(shapes: readonly WorkplaneShape[], ids: readonly string[]): PinnedSelection[] {
  const members = [...new Set(ids)];
  if (members.length < 2) return [];
  const memberSet = new Set(members);
  let byId: Map<string, WorkplaneShape> | null = null;
  for (const shape of shapes) {
    if (memberSet.has(shape.id) && shape.pinnedSelections?.length) {
      byId ??= new Map();
      byId.set(shape.id, shape);
    }
  }
  if (!byId) return [];
  const key = selectionPinKey(members);
  const shown = memberIndex(shapes.filter((shape) => !shape.hidden));
  const found = new Map<string, PinnedSelection>();
  for (const id of members) {
    const shape = byId.get(id);
    if (!shape) continue;
    for (const entry of pinnedSelectionsOf(shape)) {
      if (found.has(entry.key)) continue;
      const standing = standingIds(entry.ids, shown);
      const standingSet = standing.length === members.length ? new Set(standing) : null;
      if (entry.key === key || (standingSet !== null && members.every((member) => standingSet.has(member)))) found.set(entry.key, entry);
    }
  }
  // The selection's own entry first: a size pinned anew goes there.
  return [...found.values()].sort((x, y) => Number(y.key === key) - Number(x.key === key));
}

/** The sizes pinned on a selection of several bodies, from all its entries. */
export function selectionPinnedAxes(shapes: readonly WorkplaneShape[], ids: readonly string[]): PinnedSelectionAxis[] {
  const axes = new Set(selectionPinEntries(shapes, ids).flatMap((entry) => entry.axes));
  return SELECTION_AXES.filter((axis) => axes.has(axis));
}

/**
 * The changes that pin one size of a selection of several bodies, or let it go again: each body gets the same entry,
 * so that it outlives any one of them being deleted, and the whole goes as one step of the history. With a key, only
 * that entry changes (the pin of one mark on screen); without, a size let go goes from every entry of the selection.
 */
export function toggleSelectionPinChanges(
  shapes: readonly WorkplaneShape[],
  ids: readonly string[],
  axis: PinnedSelectionAxis,
  targetKey?: string,
): Array<{ id: string; patch: Pick<WorkplaneShape, "pinnedSelections"> }> {
  const members = [...new Set(ids)];
  if (members.length < 2) return [];
  const all = selectionPinEntries(shapes, members);
  const entries = targetKey ? all.filter((entry) => entry.key === targetKey) : all;
  if (targetKey && entries.length === 0) return [];
  const updated = new Map<string, PinnedSelection>();
  if (entries.some((entry) => entry.axes.includes(axis))) {
    for (const entry of entries) if (entry.axes.includes(axis)) updated.set(entry.key, { ...entry, axes: entry.axes.filter((each) => each !== axis) });
  } else {
    // An entry made for more bodies keeps its key and its bodies, the hidden or deleted ones among them.
    const entry = entries[0] ?? { key: selectionPinKey(members), ids: [...members].sort(), axes: [] };
    updated.set(entry.key, { ...entry, axes: SELECTION_AXES.filter((each) => each === axis || entry.axes.includes(each)) });
  }
  // Ids of bodies grouped and ungrouped since are the ones they have now (entryMembers), so the change reaches them.
  const everyBody = memberIndex(shapes);
  for (const [key, entry] of updated) {
    const live = entryMembers(entry.ids, everyBody);
    updated.set(key, { ...entry, ids: [...new Set(entry.ids.map((id) => live.get(id) ?? id))] });
  }
  const touched = new Set([...updated.values()].flatMap((entry) => entry.ids));
  return [...touched].flatMap((id) => {
    const shape = shapes.find((candidate) => candidate.id === id);
    if (!shape) return [];
    const others = pinnedSelectionsOf(shape).filter((each) => !updated.has(each.key));
    const own = [...updated.values()].filter((entry) => entry.axes.length > 0 && entry.ids.includes(id));
    const next = [...others, ...own];
    return [{ id, patch: { pinnedSelections: next.length > 0 ? next : undefined } }];
  });
}

/**
 * The pinned selections to draw: one per key, with the ids of its bodies that still stand in the scene, as long as
 * two or more do. A copy keeps the entry of the bodies it was copied from, but its own id is not among their ids.
 */
export function livePinnedSelections(shapes: readonly WorkplaneShape[]): Array<{ key: string; ids: string[]; axes: PinnedSelectionAxis[] }> {
  const shown = memberIndex(shapes.filter((shape) => !shape.hidden));
  const found = new Map<string, { key: string; ids: string[]; axes: PinnedSelectionAxis[] }>();
  for (const shape of shapes) {
    for (const entry of pinnedSelectionsOf(shape)) {
      if (found.has(entry.key)) continue;
      // A body grouped and ungrouped again since is found by the id it had (entryMembers).
      const own = localIdBase(shape.id);
      if (!entry.ids.some((id) => id === shape.id || (!id.includes("-bore-") && !shape.id.includes("-bore-") && localIdBase(id) === own))) continue;
      const ids = standingIds(entry.ids, shown);
      if (ids.length > 1) found.set(entry.key, { key: entry.key, ids, axes: entry.axes });
    }
  }
  return [...found.values()];
}

/** Whether any part inside a group, however deep, has a size pinned (Discussion #2464). */
export function groupHasPinnedParts(shape: Pick<WorkplaneShape, "groupedShapes">): boolean {
  return (shape.groupedShapes ?? []).some((child) => pinnedSizesOf(child).length > 0 || groupHasPinnedParts(child));
}

/**
 * The group's parts with one part's pinned size let go or pinned, found by the ids from the group down to it; null
 * when the path leads nowhere. Only the pins change, so the group keeps its body.
 */
export function groupedShapesWithPartPin(group: Pick<WorkplaneShape, "groupedShapes">, path: readonly string[], axis: PinnedSizeAxis): WorkplaneShape[] | null {
  const [id, ...rest] = path;
  const children = group.groupedShapes ?? [];
  const index = children.findIndex((child) => child.id === id);
  if (index < 0) return null;
  const child = children[index];
  let next: WorkplaneShape;
  if (rest.length === 0) {
    next = { ...child, ...togglePinnedSizePatch(child, axis) };
  } else {
    const inner = groupedShapesWithPartPin(child, rest, axis);
    if (!inner) return null;
    next = { ...child, groupedShapes: inner };
  }
  return children.map((entry, at) => (at === index ? next : entry));
}
