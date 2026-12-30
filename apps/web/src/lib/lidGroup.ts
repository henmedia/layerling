import * as THREE from "three";
import { plateCenterX, plateCenterZ, plateIndexAt, shapeMovedBy, type PlateWorkspace } from "@/lib/buildPlates";
import { boundsForShapes, localGroupBounds } from "@/lib/editorMeshCore";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { normalizeGridfinityType } from "@/lib/gridfinityGeometry";
import { composedShapeRotation, quaternionForShape, rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import { shapeBedFootprint } from "@/lib/printBed";
import { multicolorChoiceOf } from "@/lib/groupColors";
import { groupedContentScale } from "@/lib/groupScale";
import { hingeKnuckleRadius, isBrickHingeId } from "@/lib/lidTool";
import { CLONED_ID_END, isSameBodyRegrouped, localIdBase } from "@/lib/localIds";
import { canChangeSurfaceTexture, shapeUnderSurfaceTexture } from "@/lib/surfaceTextureShape";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, resizedShapeSize, shapeDepth, shapeWidth, shellRebuildEntry } from "@/lib/workplaneShapes";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * A box that Make lid grouped with the lid's parts - a hinge's knuckles, latches' cheeks, magnets' pockets and posts -
 * and what Hollow, the Lid tool and a resize need of it: the hollowed box inside the group, as it stands in the design.
 */

/** The part of a lid's group that is the box: the solid that can be hollowed again from its settings. */
const isHollowedBox = (child: WorkplaneShape) => !child.hole && shellRebuildEntry(child) !== null;

/**
 * The part of a lid's group that is the box the lid was made for, as the Lid tool sees it: a hollowed box, or a
 * Gridfinity bin or tray, which is open at the top as it is made and is not hollowed (issue #2252). Hollow keeps to
 * hollowed boxes: a Gridfinity bin is made again from its own settings, not from a hollowing. A resize goes by `lidGroupBox`.
 */
export const isLidBox = (child: WorkplaneShape) => isHollowedBox(child) || (!child.hole && child.kind === "gridfinity" && normalizeGridfinityType(child.gridfinityType) !== "baseplate");

/**
 * What Make lid groups with a box, by the id it gives each part (`lidForShapes`): a hinge's knuckles and slots, a latch's
 * cheeks (or tubes, rails ...) and its labels, magnets' posts and pockets, a gasket's groove and rim, dimples, a finger
 * notch, a thread, lugs, a tether's bead, a slide-in lid's grooves. The id keeps saying it as the part is grouped and ungrouped.
 */
const LID_PART = new RegExp(`-(?:${[
  "hinge", "hinge-cuts", "latch-(?:rails|tubes|catches|blocks|ledges|bosses|cheeks)(?:-[0-9a-z]+){3,5}-label-\\d+", "latch-(?:rails|tubes|catches|blocks|ledges|bosses|cheeks)",
  "magnet", "magnet-posts?", "gasket-groove", "gasket-rim", "click-dimples", "finger-notch", "thread", "lugs", "tether-bead", "slide-grooves",
].join("|")})(?:-[0-9a-z]+){3,5}${CLONED_ID_END}$`);
export const lidGroupPart = (shape: Pick<WorkplaneShape, "id">) => LID_PART.test(localIdBase(shape.id)) && !isBrickHingeId(shape.id);

/**
 * The one body in a lid's group that no lid put there, where everything else in it came from the lid: the box, however it
 * was made - a cube with a hole in it, a Gridfinity bin. Null where a part of the person's own stands in the group too,
 * which would be lost with the lid's parts, and for a group that is itself the box (a plain lid adds nothing to it).
 */
export function lidGroupOnlyBox(group: WorkplaneShape): WorkplaneShape | null {
  const own = (group.groupedShapes ?? []).filter((child) => !lidGroupPart(child));
  return own.length === 1 && !own[0].hole && group.groupedShapes!.length > 1 ? own[0] : null;
}

/** The part of `group` that a resize makes the lid again for: the hollowed box as ever, or the only box in it (Discussion #3087). */
export function lidGroupBox(group: WorkplaneShape): (child: WorkplaneShape) => boolean {
  if (group.groupedShapes?.some(isHollowedBox)) return isHollowedBox;
  const box = lidGroupOnlyBox(group);
  return (child) => child === box;
}

/** What a box looks like or is called, and how it is held: none of it asks for another lid. */
const NOT_ITS_FORM = new Set(["id", "name", "color", "locked", "shapeLocked", "hidden", "transparent", "finish", "listFolder", "paint", "multicolor", "multicolorFromPaint", "pinnedSizes", "pinnedSelections", "formulas", "rotationPivot", "groupResize", "size", "x", "z", "elevation", "width", "depth", "height", "rotation", "rotationX", "rotationZ"]);

/**
 * Whether the box in a lid's group became another while the group was open: `before` are its parts as they were taken out
 * of it, `after` as they stand when it is closed (Discussion #3087). True for a box of another size, form, turn or place
 * among the lid's parts; not for one only painted or named anew, nor where a lid's part was taken out or one of the
 * person's own put in: the group is as they made it then.
 */
export function lidGroupBoxChanged(before: readonly WorkplaneShape[], after: readonly WorkplaneShape[]): boolean {
  const split = (parts: readonly WorkplaneShape[]) => ({ own: parts.filter((part) => !lidGroupPart(part)), lid: parts.filter(lidGroupPart) });
  const was = split(before);
  const now = split(after);
  if (was.own.length !== 1 || now.own.length !== 1 || !was.lid.length || was.lid.length !== now.lid.length || now.own[0].hole) return false;
  const [a, b] = [was.own[0], now.own[0]];
  const differs = (one: number, other: number, by = 0.005) => Math.abs(one - other) > by;
  if (differs(shapeWidth(a), shapeWidth(b)) || differs(shapeDepth(a), shapeDepth(b)) || differs(a.height, b.height)) return true;
  if (quaternionForShape(a).angleTo(quaternionForShape(b)) > 1e-3) return true;
  // Moved together with the lid's parts it is where it was; standing where it stood, the person set those parts by hand.
  // Each opening gives the parts new ids behind the one they were made with, which stays.
  const byId = new Map(now.lid.map((part) => [localIdBase(part.id), part]));
  const middle = (part: WorkplaneShape) => [part.x, (part.elevation ?? 0) + part.height / 2, part.z];
  const from = (box: WorkplaneShape, part: WorkplaneShape) => middle(box).map((value, axis) => value - middle(part)[axis]);
  const kept = was.lid.map((part, index) => [part, byId.get(localIdBase(part.id)) ?? now.lid[index]] as const);
  const moved = middle(a).some((value, axis) => differs(value, middle(b)[axis]));
  if (moved && !kept.some(([one, other]) => from(a, one).every((value, axis) => !differs(value, from(b, other)[axis])))) return true;
  const form = (box: WorkplaneShape) => JSON.stringify(Object.entries(box).filter(([key, value]) => value !== undefined && !NOT_ITS_FORM.has(key)).sort(([one], [other]) => (one < other ? -1 : 1)));
  return form(a) !== form(b);
}

/**
 * The hollowed box inside a body that Make lid grouped with the lid's parts, as it stands in the design and under the
 * group's id and name: Hollow works on it, and the lid's parts are made again with the lid afterwards. Null for anything
 * else, and for a box that cannot be hollowed again from its settings.
 */
export function lidGroupBody(group: WorkplaneShape, isBox: (child: WorkplaneShape) => boolean = isHollowedBox): WorkplaneShape | null {
  if (!group.groupedShapes?.length || group.hole) return null;
  const at = group.groupedShapes.findIndex(isBox);
  const inner = at < 0 ? undefined : restoreGroupedChildren(group)[at];
  // The group's own pins, folder, look, formulas and shape lock stay on the box (Discussion #2464).
  return inner ? carryShapePivot(group, carryPreservedShapeMetadata(group, {
    ...inner,
    id: group.id,
    name: group.name,
    pinnedSizes: group.pinnedSizes,
    pinnedSelections: group.pinnedSelections,
    listFolder: group.listFolder,
    ...(group.finish !== undefined ? { finish: group.finish } : {}),
    ...(group.transparent !== undefined ? { transparent: group.transparent } : {}),
    ...(group.formulas ? { formulas: group.formulas } : {}),
    ...(group.shapeLocked ? { shapeLocked: group.shapeLocked } : {}),
  })) : null;
}

/**
 * What a lid put onto the box `standing`, as it stands in the design: what the box was grouped with (a hinge's knuckles,
 * latches, posts), and the lid's loose parts that are printed on the box (`lidLatchOnBox`: bolts, levers, bars, hooks).
 * Those that lie beside the lid, or were moved away from the box, are none of it.
 */
export function lidPartsOnBox(standing: WorkplaneShape, shapes: readonly WorkplaneShape[]): WorkplaneShape[] {
  const at = standing.hole ? -1 : standing.groupedShapes?.findIndex(isHollowedBox) ?? -1;
  const grouped = at < 0 ? [] : restoreGroupedChildren(standing).filter((child, index) => index !== at && !child.hole);
  const loose = new Set(lidsOf(shapes, standing).filter((shape) => lidLatchOnBox(shape.lidFor!.options.latchStyle as string | undefined)).flatMap((lid) => lid.lidFor!.parts ?? []));
  const box = boundsForShapes([standing]);
  const onBox = shapes.filter((shape) => {
    if (!loose.has(shape.id) || shape.hole) return false;
    const part = boundsForShapes([shape]);
    return part.minX < box.maxX && part.maxX > box.minX && part.minZ < box.maxZ && part.maxZ > box.minZ && part.minY < box.maxY && part.maxY > box.minY;
  });
  return [...grouped, ...onBox];
}

const OPPOSITE_SIDE: Partial<Record<string, ShellSide>> = { front: "back", back: "front", left: "right", right: "left" };

/**
 * What a drawer asks of the box's lids: posts in its corners, the sides, as the box stands, with a hinge in the edge itself,
 * and how thick that hinge's knuckles are where the wall under them is filled to their depth.
 */
export function drawerLidFacts(lids: readonly { magnets?: unknown; cornerScrews?: unknown; hinge?: unknown; hingeSide?: unknown; hingeStyle?: unknown; hingeWallFill?: unknown; hingePin?: number; hingePinPlay?: number; split?: unknown }[]) {
  const filled = lids.flatMap((lid) => (lid.hinge === true && lid.hingeStyle === "flush" && lid.hingeWallFill === true && lid.hingePin ? [2 * hingeKnuckleRadius({ hingePin: lid.hingePin, hingePinPlay: lid.hingePinPlay })] : []));
  return {
    lidPosts: lids.some((lid) => lid.magnets === true || lid.cornerScrews === true),
    edgeHinges: lids.filter((lid) => lid.hinge === true && lid.hingeStyle === "flush").flatMap((lid) => {
      const side = String(lid.hingeSide ?? "back") as ShellSide;
      // Two doors have a hinge on either side.
      return lid.split === "doors" ? [side, OPPOSITE_SIDE[side] ?? side] : [side];
    }),
    ...(filled.length ? { filledHinge: Math.max(...filled) } : {}),
  };
}

/**
 * The inverse of `lidGroupBody`: when Make lid groups a lone box with the lid's parts (hinge knuckles, latch cheeks,
 * magnet pockets and posts), the new group takes the box's own pivot, look, folder, lock, formulas and pinned sizes.
 * Selection-wide pins (`pinnedSelections`) stay dropped, as they named the old ids.
 */
export function lidGroupWithBoxMetadata(source: WorkplaneShape, group: WorkplaneShape): WorkplaneShape {
  const withMeta = carryPreservedShapeMetadata(source, {
    ...group,
    ...(source.hidden ? { hidden: true } : {}),
    pinnedSizes: source.pinnedSizes,
    ...(source.formulas ? { formulas: source.formulas } : {}),
  });
  const carried = carryShapePivot(source, withMeta);
  return carried.pinnedSelections !== undefined ? { ...carried, pinnedSelections: undefined } : carried;
}

type Standing = Pick<WorkplaneShape, "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorY" | "mirrorZ">;

/**
 * Which of a body's ends is up, as the body itself sees it: the direction that points up in the design, in the body's
 * own frame - before its turns and its mirroring. A body turned about the vertical keeps its answer; one turned over or
 * mirrored top to bottom gets the opposite one. Make lid remembers it on the lid (`lidFor.up`), so the Lid tool knows
 * later which end the lid was made for (Discussion #2052).
 */
export function lidBodyUp(body: Standing): [number, number, number] {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(body).invert());
  const clean = (value: number, mirrored: boolean | undefined) => (Math.round(value * 1e4) / 1e4) * (mirrored ? -1 : 1) + 0;
  return [clean(up.x, body.mirrorX), clean(up.y, body.mirrorY), clean(up.z, body.mirrorZ)];
}

/**
 * Whether a lid sits on the end of `body` that is up now: the end it was made for. A lid from before the end was
 * remembered is taken to sit there, as it was until then.
 */
export function lidSitsOnTop(lid: Pick<WorkplaneShape, "lidFor">, body: Standing): boolean {
  const made = lid.lidFor?.up;
  if (!made) return true;
  const now = lidBodyUp(body);
  return made[0] * now[0] + made[1] * now[1] + made[2] * now[2] > 0.999;
}

/** The resolved top-level owner of a lid, and the child-index path to the matched part inside its groups (`[]` at top level). */
export type ResolvedLidOwner = { owner: WorkplaneShape; path: readonly number[] };

type LidOwnerEntry = { lid: WorkplaneShape; path: readonly number[] };
type LidOwnerIndex = {
  byLid: ReadonlyMap<string, ResolvedLidOwner>;
  byOwner: ReadonlyMap<string, readonly LidOwnerEntry[]>;
};

const EMPTY_OWNER_INDEX: LidOwnerIndex = { byLid: new Map(), byOwner: new Map() };
const ownerIndexCache = new WeakMap<readonly WorkplaneShape[], LidOwnerIndex>();

/**
 * Resolves every lid in `shapes` to its unambiguous top-level owner: an exact top-level id match always wins; otherwise
 * the one top-level shape that is, or holds at any depth in its groups, the unique part matching `isSameBodyRegrouped(id, lidFor.body)`,
 * the rule `relinkCrossBodyLinks` goes by too: a piece cut off the box is none.
 * Cached per `shapes` array; plain designs without lids exit in one linear check with no allocations or group walks.
 */
function lidOwnerIndex(shapes: readonly WorkplaneShape[]): LidOwnerIndex {
  const cached = ownerIndexCache.get(shapes);
  if (cached) return cached;
  let lids: WorkplaneShape[] | null = null;
  for (const shape of shapes) {
    if (shape.lidFor) (lids ??= []).push(shape);
  }
  if (!lids) {
    ownerIndexCache.set(shapes, EMPTY_OWNER_INDEX);
    return EMPTY_OWNER_INDEX;
  }
  const byId = new Map<string, WorkplaneShape>();
  for (const shape of shapes) byId.set(shape.id, shape);
  const byLid = new Map<string, ResolvedLidOwner>();
  const byOwner = new Map<string, LidOwnerEntry[]>();
  const record = (lid: WorkplaneShape, owner: WorkplaneShape, path: readonly number[]) => {
    byLid.set(lid.id, { owner, path });
    let list = byOwner.get(owner.id);
    if (!list) {
      list = [];
      byOwner.set(owner.id, list);
    }
    list.push({ lid, path });
  };
  const unresolved: WorkplaneShape[] = [];
  for (const lid of lids) {
    const exact = byId.get(lid.lidFor!.body);
    if (exact && exact.id !== lid.id) record(lid, exact, []);
    else unresolved.push(lid);
  }
  if (unresolved.length) {
    const needed = new Set(unresolved.map((lid) => localIdBase(lid.lidFor!.body)));
    const candidates = new Map<string, { owner: WorkplaneShape; path: readonly number[]; node: WorkplaneShape }[]>();
    const walk = (root: WorkplaneShape, node: WorkplaneShape, path: readonly number[], matched: ReadonlySet<string>) => {
      if (node.lidFor) return;
      const base = localIdBase(node.id);
      let nextMatched: ReadonlySet<string> = matched;
      if (needed.has(base) && !matched.has(base) && isSameBodyRegrouped(node.id, base)) {
        let bucket = candidates.get(base);
        if (!bucket) {
          bucket = [];
          candidates.set(base, bucket);
        }
        bucket.push({ owner: root, path, node });
        const extended = new Set(matched);
        extended.add(base);
        nextMatched = extended;
        if (nextMatched.size === needed.size) return;
      }
      const children = node.groupedShapes;
      if (!children?.length) return;
      for (let index = 0; index < children.length; index += 1) {
        walk(root, children[index], [...path, index], nextMatched);
      }
    };
    const none = new Set<string>();
    for (const root of shapes) {
      if (!root.lidFor) walk(root, root, [], none);
    }
    for (const lid of unresolved) {
      const target = lid.lidFor!.body;
      const matches = (candidates.get(localIdBase(target)) ?? []).filter((entry) => entry.owner.id !== lid.id && isSameBodyRegrouped(entry.node.id, target));
      if (matches.length === 1) record(lid, matches[0].owner, matches[0].path);
    }
  }
  const index: LidOwnerIndex = { byLid, byOwner };
  ownerIndexCache.set(shapes, index);
  return index;
}

/** Ensures `body` stands in `shapes` under its id (needed when `body` is unwrapped under a surface texture or before replacement). */
function shapesWithBody(shapes: readonly WorkplaneShape[], body: WorkplaneShape): readonly WorkplaneShape[] {
  const existing = shapes.find((shape) => shape.id === body.id);
  return existing && existing !== body ? shapes.map((shape) => (shape.id === body.id ? body : shape)) : shapes;
}

/** The resolved top-level owner and child path of `lid` in `shapes`, or null when missing or ambiguous. */
export function lidOwnerMatch(shapes: readonly WorkplaneShape[], lid: WorkplaneShape): ResolvedLidOwner | null {
  return lid.lidFor ? lidOwnerIndex(shapes).byLid.get(lid.id) ?? null : null;
}

/** The resolved top-level owner of `lid` in `shapes`, or null when missing or ambiguous. */
export function lidOwner(shapes: readonly WorkplaneShape[], lid: WorkplaneShape): WorkplaneShape | null {
  return lidOwnerMatch(shapes, lid)?.owner ?? null;
}

/** The part at `path` inside `owner`, restored to its standing pose in the design through any enclosing groups. */
export function lidStandingAtPath(owner: WorkplaneShape, path: readonly number[]): WorkplaneShape {
  let current = owner;
  for (const index of path) {
    const restored = restoreGroupedChildren(current.hidden ? { ...current, hidden: false } : current);
    const next = restored[index];
    if (!next) return current;
    current = next;
  }
  return current;
}

const isPathPrefix = (a: readonly number[], b: readonly number[]) => a.length <= b.length && a.every((value, index) => value === b[index]);

/** Whether `entries` name two distinct sibling subtrees (two separate boxes in one group that each have a lid). */
function hasMultipleLidBoxes(entries: readonly LidOwnerEntry[]): boolean {
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      if (!isPathPrefix(entries[i].path, entries[j].path) && !isPathPrefix(entries[j].path, entries[i].path)) return true;
    }
  }
  return false;
}

function lidOwnerEntries(shapes: readonly WorkplaneShape[], body: WorkplaneShape): readonly LidOwnerEntry[] {
  return lidOwnerIndex(shapesWithBody(shapes, body)).byOwner.get(body.id) ?? [];
}

/** The lids made for `body`, resolved by exact id or unambiguous renamed/nested owner (Discussion #3205). */
export function lidsOf(shapes: readonly WorkplaneShape[], body: WorkplaneShape): WorkplaneShape[] {
  return lidOwnerEntries(shapes, body).map((entry) => entry.lid);
}

/** The lid of `body` that sits on the end that is up now: the one the Lid tool changes. Undefined where that end has none or is ambiguous. */
export function lidOnTop(shapes: readonly WorkplaneShape[], body: WorkplaneShape): WorkplaneShape | undefined {
  const entries = lidOwnerEntries(shapes, body);
  if (!entries.length || hasMultipleLidBoxes(entries)) return undefined;
  return entries.find((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)))?.lid;
}

const isPlainSolidGroup = (shape: WorkplaneShape) =>
  Boolean(shape.groupedShapes?.length) && !shape.hole && (!shape.groupOperation || shape.groupOperation === "group");

const boundsOverlap = (
  a: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
) => a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY && a.minZ < b.maxZ && a.maxZ > b.minZ;

/**
 * Flattens a nested outer group around a lid's box into a single plain group under `owner`'s id, look and metadata,
 * with box + lid parts + own parts side by side. Refuses special groups (bundle, intersection, hull, blend, loft)
 * and any inner non-lid hole that would start cutting a solid from outside its group.
 */
function flattenNestedLidOwner(
  owner: WorkplaneShape,
  path: readonly number[],
  isBox: (child: WorkplaneShape) => boolean,
): { ok: true; group: WorkplaneShape; isBox: (child: WorkplaneShape) => boolean } | { ok: false; reason: "specialGroup" | "innerHole" } {
  let current = owner;
  const outerParts: WorkplaneShape[] = [];
  const outerSolidBounds: ReturnType<typeof boundsForShapes>[] = [];
  const innerHolesClearOuterSolids = (parts: readonly WorkplaneShape[]) => {
    if (!outerSolidBounds.length) return true;
    for (const part of parts) {
      if (!part.hole || lidGroupPart(part)) continue;
      const holeBox = boundsForShapes([part]);
      if (outerSolidBounds.some((solidBox) => boundsOverlap(holeBox, solidBox))) return false;
    }
    return true;
  };
  for (let level = 0; level < path.length; level += 1) {
    if (!isPlainSolidGroup(current)) return { ok: false, reason: "specialGroup" };
    const restored = restoreGroupedChildren(current.hidden ? { ...current, hidden: false } : current);
    const index = path[level];
    if (index < 0 || index >= restored.length) return { ok: false, reason: "specialGroup" };
    const siblings = restored.filter((_, i) => i !== index);
    if (level > 0 && !innerHolesClearOuterSolids(siblings)) return { ok: false, reason: "innerHole" };
    for (const part of siblings) {
      outerParts.push(part);
      if (!part.hole) outerSolidBounds.push(boundsForShapes([part]));
    }
    current = restored[index];
  }
  if (current.hole) return { ok: false, reason: "specialGroup" };
  const wrap = (flatParts: WorkplaneShape[], boxIndex: number) => {
    const raw = groupedShape(flatParts.map((part) => (part.locked ? { ...part, locked: false } : part)));
    if (!raw) return null;
    const flat = canonicalizeShape({
      ...lidGroupWithBoxMetadata(owner, { ...raw, groupOperation: "group", id: owner.id, name: owner.name }),
      pinnedSelections: owner.pinnedSelections,
      ...lidGroupColours(owner),
    });
    const boxChild = flat.groupedShapes?.[boxIndex];
    return boxChild ? { ok: true as const, group: flat, isBox: (child: WorkplaneShape) => child === boxChild } : null;
  };
  if (current.groupedShapes?.length) {
    if (!isPlainSolidGroup(current)) return { ok: false, reason: "specialGroup" };
    const innerParts = restoreGroupedChildren(current.hidden ? { ...current, hidden: false } : current);
    const innerHasLidParts = innerParts.some(lidGroupPart);
    const innerBoxIndex = innerParts.findIndex(isBox);
    const onlyBoxIndex = innerBoxIndex < 0 && innerHasLidParts
      ? (() => {
          const nonLid = innerParts.flatMap((part, i) => (lidGroupPart(part) ? [] : [i]));
          return nonLid.length === 1 && !innerParts[nonLid[0]].hole ? nonLid[0] : -1;
        })()
      : -1;
    if (innerBoxIndex >= 0 || onlyBoxIndex >= 0) {
      if (!innerHolesClearOuterSolids(innerParts)) return { ok: false, reason: "innerHole" };
      const wrapped = wrap([...innerParts, ...outerParts], innerBoxIndex >= 0 ? innerBoxIndex : onlyBoxIndex);
      return wrapped ?? { ok: false, reason: "specialGroup" };
    }
    if (innerHasLidParts) return { ok: false, reason: "specialGroup" };
  }
  const wrapped = wrap([current, ...outerParts], 0);
  return wrapped ?? { ok: false, reason: "specialGroup" };
}

export type LidChangePlan =
  | { lid: WorkplaneShape; bare: WorkplaneShape; from?: WorkplaneShape; isBox?: (child: WorkplaneShape) => boolean }
  | { refused: true; errorKey: "lid.error.nestedGroup" };

/**
 * Full plan for changing an existing lid on `body`: returns the lid, the bare box to remake it for, and (when `body`
 * is a group) the flat group `from` and box predicate `isBox` to preserve own parts. Returns `{ refused: true }` when
 * `body` owns a lid inside a group that cannot be flattened safely (special group, inner hole cutting an outer solid,
 * or two boxes with lids in one group) so callers refuse clearly instead of making a second lid.
 */
export function lidChangePlan(shapes: readonly WorkplaneShape[], body: WorkplaneShape, isBox: (child: WorkplaneShape) => boolean = isLidBox): LidChangePlan | null {
  if (body.hole) return null;
  const entries = lidOwnerEntries(shapes, body);
  if (!entries.length) return null;
  if (hasMultipleLidBoxes(entries)) return { refused: true, errorKey: "lid.error.nestedGroup" };
  const top = entries.find((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)));
  if (!top) return null;
  const allOnTop = entries.every((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)));
  if (top.path.length === 0) {
    if (!body.groupedShapes?.length) return { lid: top.lid, bare: body };
    if (!allOnTop || !isPlainSolidGroup(body)) return null;
    const bare = lidGroupBody(body, isBox);
    return bare ? { lid: top.lid, bare, from: body, isBox } : null;
  }
  if (!allOnTop) return null;
  const flattened = flattenNestedLidOwner(body, top.path, isBox);
  if (!flattened.ok) return { refused: true, errorKey: "lid.error.nestedGroup" };
  const bare = lidGroupBody(flattened.group, flattened.isBox);
  if (!bare) return { refused: true, errorKey: "lid.error.nestedGroup" };
  return { lid: top.lid, bare, from: flattened.group, isBox: flattened.isBox };
}

/**
 * The hollowed box inside a lid's group (flat or safely flattenable nested group) for Hollow to work on, together with
 * the flat group `from` and box predicate `isBox` needed to put the person's own parts back after re-hollowing.
 */
export function lidGroupForHollow(shapes: readonly WorkplaneShape[], body: WorkplaneShape): { box: WorkplaneShape; from: WorkplaneShape; isBox: (child: WorkplaneShape) => boolean } | null {
  if (!body.groupedShapes?.length || body.hole) return null;
  const entries = lidOwnerEntries(shapes, body);
  if (!entries.length || hasMultipleLidBoxes(entries)) return null;
  if (!entries.every((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)))) return null;
  const deepest = entries.reduce((best, entry) => (entry.path.length > best.path.length ? entry : best), entries[0]);
  if (deepest.path.length === 0) {
    if (!isPlainSolidGroup(body)) return null;
    const box = lidGroupBody(body);
    return box ? { box, from: body, isBox: isHollowedBox } : null;
  }
  const flattened = flattenNestedLidOwner(body, deepest.path, isHollowedBox);
  if (!flattened.ok) return null;
  const box = lidGroupBody(flattened.group, flattened.isBox);
  return box && isHollowedBox(box) ? { box, from: flattened.group, isBox: flattened.isBox } : null;
}

/**
 * What the Lid tool changes on `body` instead of making another lid: the lid on the end that is up, and the body to make
 * it again for - the body itself, or the box inside it where a lid's parts were grouped with it. That box is taken out of
 * its group and gets all its lids made again, which goes only where none of them sits on the other end. Null where the
 * tool makes a new lid: no lid on this end, or a group that cannot be taken apart so.
 */
export function lidToChange(shapes: readonly WorkplaneShape[], body: WorkplaneShape, isBox: (child: WorkplaneShape) => boolean = isLidBox): { lid: WorkplaneShape; bare: WorkplaneShape } | null {
  const plan = lidChangePlan(shapes, body, isBox);
  return plan && !("refused" in plan) ? { lid: plan.lid, bare: plan.bare } : null;
}

/**
 * The body a lid is made for or changed on: a textured body whose texture can be changed is taken as the body under the
 * texture, under its own id (Discussion #2281), so its lid is found and its hinge's knuckles are not taken for a wall.
 */
export function lidBodyUnderTexture(body: WorkplaneShape): WorkplaneShape {
  const under = body.surfaceTexture && canChangeSurfaceTexture(body) ? shapeUnderSurfaceTexture(body) : null;
  return under ? { ...under, id: body.id } : body;
}

/** Whether `body` has a lid on an end that is not up now, and none on the end that is: the Lid tool makes a second lid, for this end. */
export function lidOnOtherEndOnly(shapes: readonly WorkplaneShape[], body: WorkplaneShape): boolean {
  const entries = lidOwnerEntries(shapes, body);
  if (!entries.length || hasMultipleLidBoxes(entries)) return false;
  return !entries.some((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)));
}

/**
 * Whether `body` has lids and each of them sits on the end that is up now: only then do they follow the body as it is
 * hollowed again or resized. A lid on the other end was made for the body turned over, and would come out for the wrong
 * end if it were made again for the body as it stands.
 */
export function lidsAllOnTop(shapes: readonly WorkplaneShape[], body: WorkplaneShape): boolean {
  const entries = lidOwnerEntries(shapes, body);
  if (!entries.length || hasMultipleLidBoxes(entries)) return false;
  return entries.every((entry) => lidSitsOnTop(entry.lid, lidStandingAtPath(body, entry.path)));
}

/** Whether a group has been resized since it was made: its parts are stretched to fit, by more than a hundredth of a millimetre. */
export function lidGroupStretched(group: WorkplaneShape): boolean {
  const children = group.groupedShapes ?? [];
  if (!children.length) return false;
  const [sx, sy, sz] = groupedContentScale(group, localGroupBounds(children));
  return Math.abs(sx - 1) * shapeWidth(group) > 0.01 || Math.abs(sy - 1) * group.height > 0.01 || Math.abs(sz - 1) * shapeDepth(group) > 0.01;
}

/** A box smaller than this along any side, in mm, is none to hollow. */
const MIN_BOX = 2;

/**
 * The box inside a lid's group that was resized, at the size the group now asks of it (under the group's id and name):
 * what stood out of the box on each side - the hinge's knuckles behind it, a latch's cheeks in front - stands out as far
 * as before, and the box takes the rest, where stretching the group stretched the knuckles and the walls with it. So a
 * group made 30 mm wider gets a box 30 mm wider. A box that stands turned inside its group is given the group's stretch
 * as it is. Null where there is no box in the group, or none would be left.
 */
export function lidGroupBodyResized(group: WorkplaneShape, isBox: (child: WorkplaneShape) => boolean = isHollowedBox): WorkplaneShape | null {
  const children = group.groupedShapes ?? [];
  const at = children.findIndex(isBox);
  if (at < 0 || group.hole) return null;
  const named = (shape: WorkplaneShape): WorkplaneShape => carryShapePivot(group, carryPreservedShapeMetadata(group, {
    ...shape,
    id: group.id,
    name: group.name,
    size: resizedShapeSize(shapeWidth(shape), shapeDepth(shape)),
    pinnedSizes: group.pinnedSizes,
    pinnedSelections: group.pinnedSelections,
    listFolder: group.listFolder,
    ...(group.finish !== undefined ? { finish: group.finish } : {}),
    ...(group.transparent !== undefined ? { transparent: group.transparent } : {}),
    ...(group.formulas ? { formulas: group.formulas } : {}),
    ...(group.shapeLocked ? { shapeLocked: group.shapeLocked } : {}),
  }));
  const layout = resizedLidGroupLayout(group, at);
  if (layout === "stretched") return named(restoreGroupedChildren(group)[at]);
  if (!layout) return null;
  const { scale, size, past } = layout;
  const placements = children.map((part, index) => index === at
    ? {
      center: [-shapeWidth(group) / 2 + past.left + size.width / 2, past.below + size.height / 2, -shapeDepth(group) / 2 + past.back + size.depth / 2] as [number, number, number],
      stretch: [size.width / shapeWidth(part), size.height / part.height, size.depth / shapeDepth(part)] as [number, number, number],
    }
    : stretchedPlacement(part, scale));
  return named(restoreGroupedChildren(group, placements)[at]);
}

const stretchedPlacement = (part: WorkplaneShape, scale: [number, number, number]) => ({
  center: [part.x * scale[0], ((part.elevation ?? 0) + part.height / 2) * scale[1], part.z * scale[2]] as [number, number, number], stretch: scale,
});

/**
 * How a resized lid's group is laid out anew: the box at `at` as it was in the group (`made`, standing square), how far the
 * group reaches past it on each side, and the box's new size. "stretched" where the box stands turned in the group or the
 * group is mirrored, and all of it just takes the group's stretch; null where no box would be left.
 */
function resizedLidGroupLayout(group: WorkplaneShape, at: number) {
  const children = group.groupedShapes!;
  const child = children[at];
  const scale = groupedContentScale(group, localGroupBounds(children)) as [number, number, number];
  const [sx, sy, sz] = scale;
  const turned = Math.abs(child.rotation ?? 0) > 1e-6 || Math.abs(child.rotationX ?? 0) > 1e-6 || Math.abs(child.rotationZ ?? 0) > 1e-6;
  if (turned || group.mirrorX || group.mirrorY || group.mirrorZ) return "stretched" as const;
  // The group as it was made, standing square where it stands now: the box in it, and how far the group reaches past it.
  const width = shapeWidth(group);
  const depth = shapeDepth(group);
  const made: WorkplaneShape = { ...group, rotation: 0, rotationX: 0, rotationZ: 0, width: width / sx, depth: depth / sz, height: group.height / sy, size: resizedShapeSize(width / sx, depth / sz) };
  const box = boundsForShapes([restoreGroupedChildren(made)[at]]);
  const foot = group.elevation ?? 0;
  const past = {
    left: box.minX - (group.x - width / sx / 2), right: group.x + width / sx / 2 - box.maxX,
    back: box.minZ - (group.z - depth / sz / 2), front: group.z + depth / sz / 2 - box.maxZ,
    below: box.minY - foot, above: foot + group.height / sy - box.maxY,
  };
  const size = { width: width - past.left - past.right, depth: depth - past.back - past.front, height: group.height - past.below - past.above };
  if (size.width < MIN_BOX || size.depth < MIN_BOX || size.height < MIN_BOX) return null;
  return { scale, made, box, past, size };
}

/**
 * How a group that is built again with the person's own parts in it shows its colours: in the colour it had, whichever part
 * comes first in it now, and with Multicolor as it was switched, by hand or by paint.
 */
export function lidGroupColours(group: WorkplaneShape): Partial<WorkplaneShape> {
  return { color: group.color, ...(group.multicolor !== undefined ? multicolorChoiceOf(group) : {}) };
}

/**
 * Unwraps the temporary group of the box and the person's own parts inside `parts` after a lid added its own parts,
 * unless multicolor grouping already flattened it (otherwise unwrapping a plain box would drop the box).
 */
export function lidGroupFlattened(parts: readonly WorkplaneShape[]): WorkplaneShape[] {
  const nonLid = parts.filter((part) => !lidGroupPart(part));
  return nonLid.length === 1 && nonLid[0].groupedShapes?.length
    ? parts.flatMap((part) => (part === nonLid[0] ? restoreGroupedChildren(part.hidden ? { ...part, hidden: false } : part) : [part]))
    : [...parts];
}

/** A part of the person's own no thinner than this, in mm, where a smaller box would squeeze it between two walls. */
const MIN_OWN = 0.5;

/**
 * What of the person's own stands in a lid's group beside its box and the lid's parts - a handle, a foot, a hole for a
 * cable - as it stands in the design, to be put back into the group once the lid was made again for the box alone.
 * In a resized group each keeps its size and its distance to the wall, the floor or the rim it stands at, as the lid's own
 * parts do: stretched with the group, a handle would reach through the wall. What reaches from one wall to the other
 * still does, and what stands at none keeps its share of the way. `lidParts` says whether a lid's parts are in the group:
 * without them the lid was made for the box and the person's parts as one.
 */
export function lidGroupOwnParts(group: WorkplaneShape, isBox: (child: WorkplaneShape) => boolean = isHollowedBox): { parts: WorkplaneShape[]; lidParts: boolean } {
  const children = group.groupedShapes ?? [];
  const at = group.hole ? -1 : children.findIndex(isBox);
  const own = children.flatMap((child, index) => (index === at || lidGroupPart(child) ? [] : [index]));
  const lidParts = children.some(lidGroupPart);
  if (at < 0 || !own.length) return { parts: [], lidParts };
  // A hidden group hides each part it gives back; put into the group again they would be left out of it.
  const shown = group.hidden ? { ...group, hidden: false } : group;
  const layout = lidGroupStretched(group) ? resizedLidGroupLayout(shown, at) : "stretched";
  if (!layout || layout === "stretched") {
    const standing = restoreGroupedChildren(shown);
    return { parts: own.map((index) => standing[index]), lidParts };
  }
  const { scale, made, box, past, size } = layout;
  const feature = shellRebuildEntry(children[at])?.feature;
  // What ends in the wall, at its inside or outside is at it.
  const wall = (feature?.amount ?? 0) + 1;
  const floor = Math.max(feature?.amount ?? 0, feature?.shellFloor ?? 0) + 1;
  const foot = group.elevation ?? 0;
  // The box before and after, from the group's middle and its foot, as the placements count.
  const before = { x: [box.minX - group.x, box.maxX - group.x], y: [box.minY - foot, box.maxY - foot], z: [box.minZ - group.z, box.maxZ - group.z] };
  const left = -shapeWidth(group) / 2 + past.left;
  const back = -shapeDepth(group) / 2 + past.back;
  const after = { x: [left, left + size.width], y: [past.below, past.below + size.height], z: [back, back + size.depth] };
  const along = (axis: "x" | "y" | "z", low: number, high: number, below: number) => {
    const [oldLow, oldHigh] = before[axis];
    const [newLow, newHigh] = after[axis];
    const atLow = low <= oldLow + below;
    const atHigh = high >= oldHigh - wall;
    const between = high + newHigh - oldHigh - (low + newLow - oldLow);
    if (atLow && atHigh && between >= MIN_OWN) return { center: (low + newLow - oldLow + high + newHigh - oldHigh) / 2, stretch: between / (high - low) };
    if (atLow && !atHigh) return { center: (low + high) / 2 + newLow - oldLow, stretch: 1 };
    if (atHigh && !atLow) return { center: (low + high) / 2 + newHigh - oldHigh, stretch: 1 };
    return { center: newLow + (((low + high) / 2 - oldLow) * (newHigh - newLow)) / (oldHigh - oldLow), stretch: 1 };
  };
  const was = restoreGroupedChildren(made);
  const placements = children.map((part, index) => {
    if (!own.includes(index)) return stretchedPlacement(part, scale);
    const bounds = boundsForShapes([was[index]]);
    const x = along("x", bounds.minX - group.x, bounds.maxX - group.x, wall);
    const y = along("y", bounds.minY - foot, bounds.maxY - foot, floor);
    const z = along("z", bounds.minZ - group.z, bounds.maxZ - group.z, wall);
    return { center: [x.center, y.center, z.center] as [number, number, number], stretch: [x.stretch, y.stretch, z.stretch] as [number, number, number] };
  });
  const standing = restoreGroupedChildren(shown, placements);
  return { parts: own.map((index) => standing[index]), lidParts };
}

/**
 * Where a lid made again lies: where the old one lay (`old`: moved beside the printer's other parts, or set on the box),
 * or, after a resize (`clear`), beside the box again (`fresh`, where Make lid lays it) when the old place is on the plate
 * and the box now stands there - a lid lying flat at the box's foot whose outline meets the box's from above.
 */
export function lidPlaceAgain(
  old: Pick<WorkplaneShape, "x" | "z" | "elevation" | "rotationX" | "rotationZ">,
  fresh: Pick<WorkplaneShape, "x" | "z" | "elevation"> & { width: number; depth: number },
  box: { minX: number; maxX: number; minZ: number; maxZ: number } | null,
  clear: boolean,
): { x: number; z: number; elevation: number | undefined } {
  const there = { x: old.x, z: old.z, elevation: old.elevation };
  if (!clear || !box) return there;
  const lying = Math.abs((old.elevation ?? 0) - (fresh.elevation ?? 0)) < 0.01 && !(old.rotationX ?? 0) && !(old.rotationZ ?? 0);
  const meets = old.x - fresh.width / 2 < box.maxX && old.x + fresh.width / 2 > box.minX && old.z - fresh.depth / 2 < box.maxZ && old.z + fresh.depth / 2 > box.minZ;
  return lying && meets ? { x: fresh.x, z: fresh.z, elevation: fresh.elevation } : there;
}

/**
 * Whether Make lid turns a hinged lid half round as it lays it beside the box (Discussion #2308). The lid is turned
 * over about the left-right axis to lie on its plate, which puts a hinge at the back of the box at the front of the lid.
 * Turned half round on the plate as well, its hinge lies on the same side as the box's, the two in line; a hinge on
 * the left or the right already does. A stacking top prints upright, not turned over, so its hinge is already on the
 * box's side and it is not turned (PR #2340).
 */
export function lidTurnsWithHinge(hinge: boolean, side: string, stackTop = false): boolean {
  return hinge && !stackTop && (side === "back" || side === "front");
}

/**
 * Whether a latch's loose parts are printed on the box rather than beside the lid (PR #2340): bolts stay in their
 * tubes, turn latches' bars on their pins, draw latches' levers and hook clasps' hooks on the box. They stay where they are when the lid
 * is turned with its hinge. Clips and sliders lie beside the lid and turn with it.
 */
export function lidLatchOnBox(style: string | undefined): boolean {
  return style === "bolt" || style === "turn" || style === "draw" || style === "hook";
}

/**
 * The lid and its loose parts turned half round about the lid's centre with its hinge (`lidTurnsWithHinge`), as Make
 * lid lays them out and its grey preview shows them; the parts for which `onBox` is true are printed on the box and
 * stay where they are (PR #2340).
 */
export function lidTurnedWithHinge(lid: WorkplaneShape, loose: readonly WorkplaneShape[], onBox: (part: WorkplaneShape) => boolean): { lid: WorkplaneShape; loose: WorkplaneShape[] } {
  const [turned, ...parts] = lidPartsTurned([lid, ...loose], { x: lid.x, z: lid.z }, 180);
  return { lid: turned, loose: loose.map((part, index) => (onBox(part) ? part : parts[index])) };
}

/**
 * `parts` turned about the vertical through `centre` by `degrees`, as one piece: each moves round the centre and turns
 * by as much, so a lid and the parts printed on it or beside it keep their places to one another.
 */
export function lidPartsTurned(parts: readonly WorkplaneShape[], centre: { x: number; z: number }, degrees: number): WorkplaneShape[] {
  if (Math.abs(degrees % 360) < 1e-9) return [...parts];
  const turn = quaternionForShape({ rotation: degrees });
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return parts.map((part) => {
    const offset = new THREE.Vector3(part.x - centre.x, 0, part.z - centre.z).applyQuaternion(turn);
    return { ...part, ...composedShapeRotation({ rotation: degrees }, part), x: clean(centre.x + offset.x), z: clean(centre.z + offset.z) };
  });
}

/**
 * `shape` moved from where Make lid lays it to print to its place on the box as it closes it (`closed`, Discussion
 * #3069). It is turned as a body, not made anew, so with its turn set to 0 it is as it prints.
 */
export function lidClosedOnBox(shape: WorkplaneShape, closed: readonly number[]): WorkplaneShape {
  const move = new THREE.Matrix4().fromArray([...closed]);
  const centre = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z).applyMatrix4(move);
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  const turn = new THREE.Quaternion().setFromRotationMatrix(move).multiply(quaternionForShape(shape));
  return { ...shape, ...rotationPatchFromQuaternion(turn), x: clean(centre.x), z: clean(centre.z), elevation: clean(centre.y - shape.height / 2) };
}

/**
 * Whether Make lid sets this lid on the box: asked for, and the lid closes it. A standard's cap made alone (`capOnly`)
 * does not fit the body, so there is no fit to see and it lies beside it as ever.
 */
export function lidSetOnBox(options: { placeOnBox?: boolean }, made: { closed?: readonly number[]; screw?: { capOnly: unknown } }): boolean {
  return options.placeOnBox === true && Boolean(made.closed) && !made.screw?.capOnly;
}

/**
 * How far Make lid moves the box, its lid and their loose parts so that together they stand in the middle of the plate
 * the box stands on (Discussion #2308): the lid lies beside the box, and a box near the plate's edge would push it past
 * the plate. Seen from above, as the plate check sees them. Zero for nothing to move.
 */
export function lidSetToPlateMiddle(workspace: PlateWorkspace, box: readonly WorkplaneShape[], all: readonly WorkplaneShape[]): { dx: number; dz: number } {
  if (!box.length || !all.length) return { dx: 0, dz: 0 };
  const reach = (shapes: readonly WorkplaneShape[]) => shapes.map(shapeBedFootprint).reduce((sum, foot) => ({
    minX: Math.min(sum.minX, foot.minX), maxX: Math.max(sum.maxX, foot.maxX), minZ: Math.min(sum.minZ, foot.minZ), maxZ: Math.max(sum.maxZ, foot.maxZ),
  }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
  const under = reach(box);
  const plate = plateIndexAt(workspace, (under.minX + under.maxX) / 2, (under.minZ + under.maxZ) / 2);
  const set = reach(all);
  const round = (value: number) => (Math.abs(value) < 1e-6 ? 0 : Math.round(value * 1000) / 1000);
  return { dx: round(plateCenterX(workspace, plate) - (set.minX + set.maxX) / 2), dz: round(plateCenterZ(workspace, plate) - (set.minZ + set.maxZ) / 2) };
}

/** `shapes` with those in `ids` moved by `by`; the parts of a group sit relative to it and move along. */
export function lidSetMoved(shapes: readonly WorkplaneShape[], ids: ReadonlySet<string>, by: { dx: number; dz: number }): WorkplaneShape[] {
  if (!by.dx && !by.dz) return [...shapes];
  return shapes.map((shape) => (ids.has(shape.id) ? shapeMovedBy(shape, by.dx, by.dz) : shape));
}
