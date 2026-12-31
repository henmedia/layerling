import { historyStateAt, projectShapesFingerprint, type EditorHistoryEntry } from "@/lib/editorHistory";
import { t, tPlural } from "@/lib/i18n";
import { lidGroupBody, lidGroupBodyResized, lidGroupBox, lidGroupStretched, lidsAllOnTop, lidsOf } from "@/lib/lidGroup";
import { shellDrawerMustFit } from "@/lib/shellGridLimits";
import { shapeUnderSurfaceTexture } from "@/lib/surfaceTextureShape";
import { localizedError } from "@/lib/userErrors";
import { canonicalizeShape, shellNeedingRebuild, shellRebuildEntry } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A resized hollow box is hollowed again at its new size, and what was made for it - its lids, its loose insert - made
 * again with it. Where its drawer must fit it (rails, a front: Discussion #2953) and cannot, one rule holds everywhere:
 * a refused drawer never leaves a half rebuilt box. The resize is taken back; while something is being dragged or the
 * box changed meanwhile it waits for the next round; and where there is no sound state to go back to, the box stays as
 * the person made it, with its old rails and drawer, the reason is said and it is not tried again until it, or what was
 * made for it, is another. A worker that was stopped says nothing about the drawer: nothing is taken back for that. An
 * editor that was closed meanwhile does nothing any more.
 * The editor's two rebuilds (a box, a box grouped with its lid's parts) and the MCP's resizes all go through here.
 */

/** What became of a body's lids and of its loose insert (`withPartsRemade`). */
export type PartsRemade = { shapes: WorkplaneShape[]; remade: number; failed: string | null; insert: "made" | "remade" | "removed" | null; insertFailed: string | null; insertPlain?: boolean; insertHeld?: boolean };

/**
 * What making a body's parts again changed between `before` and `after`, laid over the design as it is `now`: a body
 * moved, added or deleted while the lid was being built stays so (Audit gp35-27), and a remade part dragged meanwhile
 * keeps its move (Audit gp35-59).
 */
export function partsLaidOver(now: readonly WorkplaneShape[], before: readonly WorkplaneShape[], after: readonly WorkplaneShape[]): WorkplaneShape[] {
  const was = new Map(before.map((shape) => [shape.id, shape]));
  const made = new Map(after.map((shape) => [shape.id, shape]));
  return [
    ...now.filter((shape) => !was.has(shape.id) || made.has(shape.id)).map((shape) => {
      const prev = was.get(shape.id);
      const next = made.get(shape.id);
      if (!next || next === prev) return shape;
      if (!prev) return next;
      const dx = shape.x - prev.x;
      const dz = shape.z - prev.z;
      const de = (shape.elevation ?? 0) - (prev.elevation ?? 0);
      return dx || dz || de
        ? { ...next, x: next.x + dx, z: next.z + dz, elevation: (next.elevation ?? 0) + de }
        : next;
    }),
    ...after.filter((shape) => !was.has(shape.id)),
  ];
}

/** A status line with what became of the body's lids and of its loose insert: made again, taken away, or why not. */
export function partsRemadeNote(message: string, parts: { remade: number; failed: string | null; insert?: "made" | "remade" | "removed" | null; insertFailed?: string | null; insertPlain?: boolean }) {
  const more = [
    ...(parts.insert ? [t(parts.insert === "made" ? (parts.insertPlain ? "status.trayMade" : "status.insertMade") : parts.insert === "remade" ? "status.insertRemade" : parts.insertPlain ? "status.trayRemoved" : "status.insertRemoved")] : []),
    ...(parts.insertFailed ? [t("status.insertFailed", { reason: parts.insertFailed })] : []),
    ...(parts.remade ? [tPlural(parts.remade, "status.lidRemadeOne", "status.lidRemadeMany")] : []),
    ...(parts.failed !== null ? [t("status.lidNotRemade", { reason: parts.failed })] : []),
  ];
  // The line before may end without a full stop; what follows are sentences of their own.
  const first = /[.!?。！？]\s*$/.test(message) || !more.length ? message : `${message}.`;
  return [first, ...more].join(" ");
}

const boxDrawerMustFit = (box: WorkplaneShape | null) => Boolean(box && shellDrawerMustFit(shellRebuildEntry(box)?.feature.shellDividers));

/** Why a drawer that must fit its box could not be made, as a sentence; null where there is nothing to refuse. A locked one only stays as it is. */
export function drawerRefusal(body: WorkplaneShape, parts: { insertFailed: string | null; insertHeld?: boolean }) {
  return parts.insertFailed && !parts.insertHeld && boxDrawerMustFit(body) ? t("status.insertFailed", { reason: parts.insertFailed }) : null;
}

/**
 * The hollow box in `shape` that has been resized and waits to be hollowed again: the body itself, or the box inside a
 * group a lid's parts were put in with it (`group`), which need not be hollowed: a cube with a hole in it stretches and a
 * Gridfinity bin takes its units, and the lid is made again for either (Discussion #3087). `box` is null where none is
 * left at the group's new size. With `changed` the box in the group is another though the group was not stretched.
 */
export function resizedBox(shape: WorkplaneShape, shapes: readonly WorkplaneShape[], changed = false): { box: WorkplaneShape | null; group: boolean; mustFit: boolean } | null {
  if (!shape.groupedShapes?.length) return shellNeedingRebuild(shape) ? { box: shape, group: false, mustFit: boxDrawerMustFit(shape) } : null;
  if (!(changed || lidGroupStretched(shape)) || !lidsAllOnTop(shapes, shape)) return null;
  const isBox = lidGroupBox(shape);
  const inner = lidGroupBody(shape, isBox);
  if (!inner) return null;
  const box = lidGroupBodyResized(shape, isBox);
  return { box, group: true, mustFit: boxDrawerMustFit(box ?? inner) };
}

/** Whether a body is still as a resize stretched it: a hollow one, one in a lid's group, or one under a surface texture. */
function waitsForRebuild(shape: WorkplaneShape) {
  if (shape.groupedShapes?.length) return lidGroupStretched(shape);
  return Boolean(shellNeedingRebuild(shape.surfaceTexture ? shapeUnderSurfaceTexture(shape) ?? shape : shape));
}

/** What the editor does for a rebuild; the tests put one of their own in its place. */
export type DrawerRebuildEditor = {
  shapes: () => WorkplaneShape[];
  /** The editor was taken down: its design is closed, and nothing may be written into it. */
  closed: () => boolean;
  /** The history is being looked through, or something is being dragged. */
  busy: () => boolean;
  /** Writes what is still to become a step of the history, such as a key run or a note being typed. */
  flush: () => void;
  history: () => { entries: EditorHistoryEntry[]; index: number };
  /** The fingerprint of the design as it stands, as the history's entries have it. */
  sceneFingerprint: () => string;
  /** Goes back to the step at `index` as Undo does and says `reason` and which step that was; false where it cannot. */
  takeBack: (index: number, reason: string) => boolean;
  rehollow: (box: WorkplaneShape, watched?: WorkplaneShape) => Promise<WorkplaneShape | null>;
  /** `from` is the resized group the box was taken out of: what else stands in it goes back into the group. */
  remakeParts: (shapes: WorkplaneShape[], body: WorkplaneShape, from?: WorkplaneShape) => Promise<PartsRemade>;
  /** Lays the rebuilt body in for the one with that fingerprint, in the resize's own step; false where that is gone. */
  layIn: (id: string, fingerprint: string, body: WorkplaneShape, parts?: { before: WorkplaneShape[]; after: WorkplaneShape[] }) => boolean;
  notice: (message: string, lasting?: boolean) => void;
  /** "Walls recalculated", with their thickness. */
  rebuiltNote: (body: WorkplaneShape) => string;
  /** Bodies not to be tried again, by `leftKey`, and why where a drawer was refused. */
  left: Map<string, string | null>;
};

/** A body left as it is, by its own state and that of what was made for it: its lids and its insert, there or gone, locked or not. */
function leftKey(shape: WorkplaneShape, shapes: readonly WorkplaneShape[]) {
  const lidIds = new Set(lidsOf(shapes, shape).map((lid) => lid.id));
  const made = shapes.filter((one) => one.id !== shape.id && (lidIds.has(one.id) || one.insertFor?.body === shape.id))
    .map((one) => `${one.id} ${one.locked === true} ${one.shapeLocked === true} ${one.lidFor ? JSON.stringify(one.lidFor.options) : ""}`).sort();
  return [projectShapesFingerprint([shape]), ...made].join("\n");
}

export const leaveBody = (left: Map<string, string | null>, shape: WorkplaneShape, shapes: readonly WorkplaneShape[], reason: string | null) => void left.set(leftKey(shape, shapes), reason);
export const bodyIsLeft = (left: ReadonlyMap<string, string | null>, shape: WorkplaneShape, shapes: readonly WorkplaneShape[]) => left.size > 0 && left.has(leftKey(shape, shapes));

/** Forgets the bodies that no longer stand in the design as they were left (undone, resized, their lid deleted): the same state made again is tried again. */
export function forgetLeft(left: Map<string, string | null>, shapes: readonly WorkplaneShape[]) {
  if (!left.size) return;
  const standing = new Set(shapes.map((shape) => leftKey(shape, shapes)));
  for (const key of [...left.keys()]) if (!standing.has(key)) left.delete(key);
}

export type DrawerDecision = { act: "takeBack"; index: number } | { act: "wait" } | { act: "leave" };

/** What becomes of a resized box whose drawer was refused; `fingerprint` is the box as it was when its rebuild began. */
export function refusedDrawerDecision(editor: Pick<DrawerRebuildEditor, "shapes" | "closed" | "busy" | "history" | "sceneFingerprint">, id: string, fingerprint: string): DrawerDecision {
  if (editor.closed() || editor.busy()) return { act: "wait" };
  const live = editor.shapes().find((shape) => shape.id === id);
  if (!live || projectShapesFingerprint([live]) !== fingerprint) return { act: "wait" };
  const { entries, index } = editor.history();
  if (index <= 0 || entries[index]?.fingerprint !== editor.sceneFingerprint()) return { act: "leave" };
  // Only the resize itself is taken back: one step, and the box was sound before it. After two quick edits, or with
  // another step on top of the resize, going back would lose what nobody refused.
  const before = historyStateAt(entries, index - 1)?.shapes.find((shape) => shape.id === id);
  if (!before || waitsForRebuild(before)) return { act: "leave" };
  return { act: "takeBack", index: index - 1 };
}

export type RebuildOutcome = "laid" | "undone" | "waits" | "left";

/**
 * Acts on that decision. Nothing of the rebuilt box is ever laid into the design here. With `keep` the resize is not taken
 * back: the drawer was not refused, the kernel only gave no answer.
 */
export function settleRefusedDrawer(editor: DrawerRebuildEditor, id: string, fingerprint: string, reason: string, keep = false): RebuildOutcome {
  if (editor.closed()) return "waits";
  if (!editor.busy()) editor.flush();
  const decision = refusedDrawerDecision(editor, id, fingerprint);
  if (decision.act === "wait") return "waits";
  if (!keep && decision.act === "takeBack" && editor.takeBack(decision.index, reason)) return "undone";
  const live = editor.shapes().find((shape) => shape.id === id);
  if (live) leaveBody(editor.left, live, editor.shapes(), reason);
  editor.notice(reason, true);
  return "left";
}

const messageOf = (error: unknown) => (error instanceof Error ? localizedError(error.message) : String(error));
/** The body or the design is another by now: the next round picks up the newer state. */
export const changedMeanwhile = (error: unknown) => /changed while/.test(error instanceof Error ? error.message : String(error));
/** The CAD worker was stopped, by another tool or its time limit, before it answered: that says nothing about the drawer. */
export const workerStopped = (error: unknown) => /CAD worker (was closed|was restarted|could not start)|Timed out waiting for the CAD worker/.test(error instanceof Error ? error.message : String(error));

/**
 * Hollows the resized `stale` again and lays it in with its parts, in the resize's own step; or settles why not. A box in
 * a lid's group that is not hollowed, or whose walls are right as they are, only gets its lid and parts made again.
 * `closed` is for a group whose box was changed while it was open: what to say of its closing, before what became of the lid.
 */
export async function rebuildResizedBox(editor: DrawerRebuildEditor, stale: WorkplaneShape, closed?: string): Promise<RebuildOutcome> {
  const found = resizedBox(stale, editor.shapes(), closed !== undefined);
  if (!found) return "waits";
  const { box, group, mustFit } = found;
  const fingerprint = projectShapesFingerprint([stale]);
  const leave = (said: string | null, reason = said, keep = false) => {
    if (editor.closed()) return "waits" as const;
    if (mustFit) return settleRefusedDrawer(editor, stale.id, fingerprint, reason ?? t("status.shellRebuildFailed"), keep);
    // Undone, or another design by now: what is said of the old body would stand under the new one.
    const live = editor.shapes().find((shape) => shape.id === stale.id);
    if (!live || projectShapesFingerprint([live]) !== fingerprint) return "waits" as const;
    leaveBody(editor.left, stale, editor.shapes(), null);
    if (said !== null) editor.notice(said, true);
    return "left" as const;
  };
  if (!box) return leave(null);
  const hollows = Boolean(shellNeedingRebuild(box));
  if (!hollows && !group) return leave(null);
  const lidFailed = (reason: string) => t("status.lidNotRemade", { reason });
  let body: WorkplaneShape;
  try {
    const rebuilt = hollows ? await editor.rehollow(box) : box;
    if (!rebuilt) return leave(group ? lidFailed(t("status.shellRebuildFailed")) : t("status.shellRebuildFailed"), t("status.shellRebuildFailed"));
    body = canonicalizeShape(rebuilt);
  } catch (error) {
    if (changedMeanwhile(error)) return "waits";
    // What the walls or the rails say is about the box, not about its lid.
    return leave(group ? lidFailed(messageOf(error)) : t("status.shellRebuildFailed"), messageOf(error), workerStopped(error));
  }
  if (editor.closed()) return "waits";
  // A lid made for this body follows its new size, in the same step as the resize.
  const live = editor.shapes();
  const before = live.map((shape) => (shape.id === stale.id ? body : shape));
  const follows = group || lidsOf(live, stale).length > 0 || before.some((shape) => shape.insertFor?.body === body.id) || shellRebuildEntry(body)?.feature.shellDividers?.insert === true;
  let parts: PartsRemade | null;
  try {
    parts = follows ? await editor.remakeParts(before, body, group ? stale : undefined) : null;
  } catch (error) {
    if (changedMeanwhile(error)) return "waits";
    return leave(group ? lidFailed(messageOf(error)) : t("status.shellRebuildFailed"), group ? lidFailed(messageOf(error)) : messageOf(error), workerStopped(error));
  }
  if (editor.closed()) return "waits";
  // Without its lid made again the box would stand there without its knuckles: it stays as it is.
  if (group && parts && (!parts.remade || parts.failed !== null)) return leave(lidFailed(parts.failed ?? ""));
  const refusal = parts ? drawerRefusal(body, parts) : null;
  if (refusal) return settleRefusedDrawer(editor, stale.id, fingerprint, refusal);
  if (!editor.layIn(stale.id, fingerprint, body, parts && (group || parts.remade || parts.insert) ? { before, after: parts.shapes } : undefined)) return "waits";
  const said = group && !hollows ? (closed ? partsRemadeNote(closed, parts!) : tPlural(parts!.remade, "status.lidRemadeOne", "status.lidRemadeMany")) : group ? t("status.lidGroupResized") : parts ? partsRemadeNote(editor.rebuiltNote(body), parts) : editor.rebuiltNote(body);
  // Several boxes resized at once: one that was left as it is keeps its reason in sight.
  const open = editor.left.size ? editor.shapes().map((shape) => (shape.id === stale.id ? null : editor.left.get(leftKey(shape, editor.shapes())))).find(Boolean) : null;
  if (open) editor.notice(partsRemadeNote(said, { remade: 0, failed: null }).replace(/([^.!?。！？\s])\s*$/, "$1.") + ` ${open}`, true);
  else editor.notice(said);
  return "laid";
}

/**
 * `next`, the design with bodies resized, with every resized box whose drawer must fit it already hollowed again and its
 * parts made again: what the MCP's resizes lay in, in one step. Throws the reason where a drawer or its rails cannot
 * follow; nothing was changed then.
 */
export async function withResizedDrawersRebuilt(editor: Pick<DrawerRebuildEditor, "shapes" | "closed" | "rehollow" | "remakeParts">, next: WorkplaneShape[]): Promise<WorkplaneShape[]> {
  const live = editor.shapes();
  const asked = projectShapesFingerprint(live);
  const were = new Map(live.map((shape) => [shape.id, shape]));
  let shapes = next;
  let checked = false;
  for (const resized of next) {
    const was = were.get(resized.id);
    if (!was || was === resized || projectShapesFingerprint([was]) === projectShapesFingerprint([resized])) continue;
    // Under a surface texture the box is only looked at: the editor lays the texture on it again a moment later.
    const under = resized.surfaceTexture ? shapeUnderSurfaceTexture(resized) : null;
    const found = resizedBox(under ?? resized, shapes);
    if (!found?.mustFit) continue;
    checked = true;
    // Locked in the same call: hollowed unlocked, the lock goes on with the new size. The texture of a locked box is not
    // laid again later, so that one takes two calls.
    const { locked, shapeLocked } = resized;
    const lock = Boolean(locked || shapeLocked);
    if (lock && under) throw new Error("A textured box with a fitted drawer is resized first and locked in a call of its own.");
    const box = found.box && lock ? { ...found.box, locked: false, shapeLocked: undefined } : found.box;
    const rebuilt = box && shellNeedingRebuild(box) ? await editor.rehollow(box, was).catch((error: unknown) => {
      throw new Error(messageOf(error));
    }) : null;
    if (!rebuilt) throw new Error(t("status.shellRebuildFailed"));
    const body = canonicalizeShape(rebuilt);
    const parts = await editor.remakeParts(shapes.map((shape) => (shape.id === body.id ? body : shape)), body, found.group ? under ?? resized : undefined);
    if (found.group && (!parts.remade || parts.failed !== null)) throw new Error(t("status.lidNotRemade", { reason: parts.failed ?? "" }));
    const refusal = drawerRefusal(body, parts);
    if (refusal) throw new Error(refusal);
    if (!under) shapes = lock ? parts.shapes.map((shape) => (shape.id === body.id ? { ...shape, locked, shapeLocked } : shape)) : parts.shapes;
  }
  if (editor.closed()) throw new Error("The design was closed while updating.");
  if (checked && projectShapesFingerprint(editor.shapes()) !== asked) throw new Error("The object changed while updating");
  return shapes;
}
