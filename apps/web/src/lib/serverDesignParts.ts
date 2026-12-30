import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { ATTACHMENT_LIMITS, attachmentCountProblem, freeAttachmentName, type AttachmentProblem } from "@/lib/projectAttachments";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { NOTE_COUNT_LIMIT, notesForHistoryIndex, notesSignature } from "@/lib/workplaneNotes";
import { normalizeSavedCornerRulers, type SavedCornerRuler } from "@/lib/cornerRulerStore";
import { normalizeDesignDrawingInfo, type DesignDrawingInfo } from "@/lib/drawingInfo";
import { normalizePresentationText, type PresentationText } from "@/lib/presentationText";
import { normalizePlacementWorkplane, placementWorkplaneFingerprint, type PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { highestTapeIdNumber, normalizeSavedTape, type SavedTape, type SavedTapePoint, type SavedTapeSegment } from "@/lib/tapeStore";
import { normalizeSnapGrid, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { EditorHistoryEntry } from "@/lib/editorHistory";
import type { GridSize, ProjectAsset, ProjectAttachment, WorkplaneNote, WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/*
 * The attached files and the notes of a design on the server, where another computer may change them while the design is
 * open here. The editor stays mounted behind the start page and kept its own lists when the card was opened again; its
 * next save then took from the server what the other computer had added.
 *
 * For each design the page keeps one of these. It knows what the server file is known to hold (`base`): what was opened
 * from it, or what an upload that went through had packed. A state opened from the server file is merged with what is
 * here, entry by entry, against that. No other state is: two tabs of one browser do as they always did.
 *
 * THE RULE. One record for each design (`Kept`), written in one go, says what the design here and its server file last had
 * in common. It names the copies in the browser's database that go back to that state, each by the revision it is stored at.
 * - Whether something here never reached the server, and whether the file was changed, is found by comparing contents with
 *   the record, never by comparing times.
 * - The record is written after what it speaks of: first a version of here that is to be kept, then what stands beside the
 *   bodies (the package stored takes it along), the bodies, the list of designs, and then the record. What fails on the way
 *   is put back; after a crash in between the stored copy is one the record does not name.
 * - Where the comparison cannot be sure (a copy the record does not name, a part it does not know, another tab that may be
 *   sending) and the bodies differ from the file's, the file opens and the version of here is kept as a design of its own.
 *   One too many may be kept, none gets lost. Without any record the file counts, as before there was one.
 * - A state refused at a limit changes nothing in it but the note that it was refused; that ends with a state taken or sent.
 * - A save goes over the revision in the record, whatever the page has come to know since: the server refuses the rest.
 */

/** What a design holds beside its bodies: the attached files and the notes. */
export type DesignParts = { attachments: ProjectAttachment[]; notes: WorkplaneNote[] };

/** The same without the bytes of the files, which may be 64 MB. */
export type DesignPartsList = { attachments: Pick<ProjectAttachment, "id" | "name" | "mediaType" | "sha256">[]; notes: WorkplaneNote[] };

/** What the two sides together would go past: the limits of the files, or the number of notes. */
export type ServerPartsLimit = AttachmentProblem | "notes";

/** `bodies` is their fingerprint (`projectShapesFingerprint`), missing where nobody has it. */
type Contents = { attachments: Map<string, string>; notes: Map<string, string>; bodies?: string; sides?: Map<string, string> };

/** No content is this: they are fingerprints. Stands for an entry the server may or may not have held. */
const UNKNOWN = "?";

const contentHash = (value: unknown) => signatureFromSerialized(JSON.stringify(value)).fingerprint;
const fileContent = (file: DesignPartsList["attachments"][number]) => contentHash([file.name, file.mediaType, file.sha256]);
// The texts beside the signature: written into it, one could look like the fields after it.
const noteContent = (note: WorkplaneNote) => contentHash([note.text, note.reply ?? "", notesSignature([{ ...note, text: "", reply: "" }])]);

const contentsById = <T extends { id: string }>(list: readonly T[], content: (entry: T) => string) => new Map(list.map((entry) => [entry.id, content(entry)]));
const contentsOf = (parts: DesignPartsList, bodies?: string, sides?: DesignSides): Contents => ({
  attachments: contentsById(parts.attachments, fileContent),
  notes: contentsById(parts.notes, noteContent),
  bodies,
  sides: sides && sidesContents(sides),
});
const holdsExactly = <T extends { id: string }>(known: Map<string, string>, list: readonly T[], content: (entry: T) => string) => (
  known.size === list.length && list.every((entry) => known.get(entry.id) === content(entry))
);

function sameEntries<T extends { id: string }>(first: readonly T[], second: readonly T[], content: (entry: T) => string) {
  if (first === second) return true;
  if (first.length !== second.length) return false;
  const other = contentsById(second, content);
  return first.every((entry) => other.get(entry.id) === content(entry));
}

/** Whether two lists hold the same, whatever their order. By content: joined into one text, two notes can look like another two. */
export const sameFiles = (first: DesignPartsList["attachments"], second: DesignPartsList["attachments"]) => sameEntries(first, second, fileContent);
export const sameNotes = (first: WorkplaneNote[], second: WorkplaneNote[]) => sameEntries(first, second, noteContent);

/**
 * One list out of two. What only one side changed since `base` comes from that side, its removal too; of an entry one
 * side removed and the other changed, the changed one stays; `clash` decides where both changed it. Without a `base`
 * nothing counts as removed. Gives back `mine` or `theirs` itself where the result is the same.
 */
function mergeEntries<T extends { id: string }>(
  base: Map<string, string> | undefined,
  mine: T[],
  theirs: T[],
  content: (entry: T) => string,
  clash: (own: T, other: T) => T[],
): T[] {
  const own = new Map(mine.map((entry) => [entry.id, entry]));
  const others = new Map(theirs.map((entry) => [entry.id, entry]));
  const merged = [...new Set([...own.keys(), ...others.keys()])].flatMap((id) => {
    const [here, there] = [own.get(id), others.get(id)];
    const [contentHere, contentThere] = [here && content(here), there && content(there)];
    const before = base ? base.get(id) : UNKNOWN;
    if (contentHere === contentThere || contentThere === before) return here ? [here] : [];
    if (contentHere === before) return there ? [there] : [];
    return here && there ? clash(here, there) : [(here ?? there) as T];
  });
  if (sameEntries(merged, mine, content)) return mine;
  return sameEntries(merged, theirs, content) ? theirs : merged;
}

/** The files: of two that were both given other bytes both stay, and none shares its name with another. */
function mergeFiles(base: Map<string, string> | undefined, mine: ProjectAttachment[], theirs: ProjectAttachment[]) {
  const merged = mergeEntries(base, mine, theirs, fileContent, (own, other) => (
    mine.some((file) => file.sha256 === other.sha256) ? [own] : [own, { ...other, id: createLocalId("attachment") }]
  ));
  if (merged === mine || merged === theirs) return merged;
  // The files of here keep their names; one from there that finds its name taken gets a free one.
  const placed = merged.filter((file) => mine.includes(file));
  return merged.map((file) => {
    if (mine.includes(file)) return file;
    const name = freeAttachmentName(placed, file.name);
    const named = name === file.name ? file : { ...file, name };
    placed.push(named);
    return named;
  });
}

function mergeParts(base: Contents | null, mine: DesignParts, theirs: DesignParts) {
  const attachments = mergeFiles(base?.attachments, mine.attachments, theirs.attachments);
  // Of a note both changed the one of here stays, as it always did.
  const notes = mergeEntries(base?.notes, mine.notes, theirs.notes, noteContent, (own) => [own]);
  const limit: ServerPartsLimit | null = attachmentCountProblem(attachments) ?? (notes.length > NOTE_COUNT_LIMIT ? "notes" : null);
  return {
    attachments,
    notes,
    limit,
    /** What is not on the server as it stands here. */
    filesDiffer: !sameFiles(attachments, theirs.attachments),
    notesDiffer: !sameNotes(notes, theirs.notes),
  };
}

/**
 * What a design holds beside its scene, all of it in the .lyl and beside the design in the browser: the tape measure's
 * measurements, the framing squares, the drawing's title block, the presentation's text, the workplane settings and the placed workplane.
 */
export type DesignSides = {
  tape: SavedTape | null;
  rulers: SavedCornerRuler[] | null;
  drawing: DesignDrawingInfo | null;
  presentation: PresentationText | null;
  workspace: WorkplaneWorkspaceSettings;
  snapGrid: GridSize;
  placementElevation: number;
  workplane: PlacementWorkplane;
};
/** Fired on the window, with the design's id, once the page wrote those of an existing design: an open view shows its own copy of them. */
export const DESIGN_SIDES_EVENT = "layerling:design-sides";

/** The same out of a file's parts or a browser's, each as it is written into a file. */
export function designSidesOf(from: {
  tapeMeasurements?: unknown; cornerRulers?: unknown; drawingInfo?: unknown; presentationText?: unknown; workspace?: unknown; snapGrid?: unknown; placementElevation?: number; placementWorkplane?: unknown;
}): DesignSides {
  const placementElevation = from.placementElevation ?? 0;
  return {
    tape: normalizeSavedTape(from.tapeMeasurements),
    rulers: normalizeSavedCornerRulers(from.cornerRulers),
    drawing: normalizeDesignDrawingInfo(from.drawingInfo),
    presentation: normalizePresentationText(from.presentationText),
    workspace: normalizeWorkspaceSettings(from.workspace),
    snapGrid: normalizeSnapGrid(from.snapGrid),
    placementElevation,
    workplane: normalizePlacementWorkplane(from.placementWorkplane, placementElevation),
  };
}

/** Settings that only make sense together are taken together; every other one stands for itself. */
const PLATE_SETTINGS = ["width", "depth", "sizePreset", "printer", "plates", "platesPerRow"] as const;
const UNIT_SETTINGS = ["units", "inchFormat", "scale", "accuracy", "gridBlockSize", "gridBlockPreset", "gridBlockOtherUnits", "gridMajorInterval", "customSnapGrids"] as const;
const JOINT_SETTINGS = new Set<string>([...PLATE_SETTINGS, ...UNIT_SETTINGS]);
/** Of this browser, whatever a design carries (lib/viewHabits.ts). */
const BROWSER_SETTINGS = new Set<string>(["flushFaces", "viewCubeSideLock", "viewCentredOnOpenArea"]);

type Measurement = { id: string; edge?: SavedTapeSegment["edge"]; start: SavedTapePoint; end: SavedTapePoint };
function measurementsOf(tape: SavedTape | null): Measurement[] {
  const points = new Map((tape?.points ?? []).map((point) => [point.id, point]));
  return (tape?.segments ?? []).map(({ id, startId, endId, edge }) => ({ id, edge, start: points.get(startId)!, end: points.get(endId)! }));
}
const pointContent = ({ x, y, z, attachment }: SavedTapePoint) => JSON.stringify([x, y, z, attachment ?? null]);
const measurementContent = ({ start, end, edge }: Measurement) => contentHash([pointContent(start), pointContent(end), edge ?? null]);
const TAPE = "tape:";
/**
 * The presentation's text (Discussion #3173). What is known of a file may be from before there was one: it held none
 * then. Left unknown, the file would count, and a text typed here would be gone with the next look at it.
 */
const PRESENTATION = "presentation";
const NO_PRESENTATION = "null";

/** Each thing that can be changed for itself, by name. */
export function sidesContents({ tape, rulers, drawing, presentation, workspace, snapGrid, workplane }: DesignSides) {
  const settings = workspace as unknown as Record<string, unknown>;
  const value = (content: unknown) => {
    const text = JSON.stringify(content ?? null);
    return text.length <= 24 ? text : contentHash(text);
  };
  return new Map<string, string>([
    ...measurementsOf(tape).map((entry): [string, string] => [TAPE + entry.id, measurementContent(entry)]),
    ["hidden", value(tape?.hidden)],
    ["rulers", value(rulers)],
    ["number", value(drawing?.number || null)],
    ["revision", value(drawing?.revision || null)],
    ["dimensions", value(drawing?.dimensions)],
    [PRESENTATION, value(presentation)],
    ["plate", value(PLATE_SETTINGS.map((name) => settings[name] ?? null))],
    ["units", value([snapGrid, ...UNIT_SETTINGS.map((name) => settings[name] ?? null)])],
    // Set for a design only in its export window, so most have none.
    ["set:filaments", value(settings.filaments)],
    ...Object.keys(settings).filter((name) => name !== "filaments" && !JOINT_SETTINGS.has(name) && !BROWSER_SETTINGS.has(name)).map((name): [string, string] => [`set:${name}`, value(settings[name])]),
    ["workplane", contentHash(placementWorkplaneFingerprint(workplane))],
  ]);
}

/**
 * The measurements of both, one by one. Each computer counts their ids for itself, so two new ones may share one: the
 * one from there gets a new one then. So does an end point that is not the same on both sides.
 */
function mergeTapes(base: Map<string, string>, mine: SavedTape | null, theirs: SavedTape | null, hidden: boolean): SavedTape | null {
  const [own, others] = [measurementsOf(mine), measurementsOf(theirs)];
  let highest = Math.max(0, ...[mine, theirs].map((tape) => (tape ? highestTapeIdNumber(tape) : 0)));
  const before = new Map([...base].filter(([name]) => name.startsWith(TAPE)).map(([name, content]) => [name.slice(TAPE.length), content]));
  // Written here already by a merge whose design could then not be stored: not a second time. Only what is new here: a
  // known one may be gone there under its old id.
  const taken = new Set(own.filter(({ id }) => !before.has(id)).map(measurementContent));
  const merged = mergeEntries(before, own, others, measurementContent, (here, there) => (
    before.has(here.id) || taken.has(measurementContent(there)) ? [here] : [here, { ...there, id: `tape-segment-${++highest}` }]
  ));
  if (merged === own && hidden === Boolean(mine?.hidden)) return mine;
  const points = new Map<string, SavedTapePoint>();
  const renamed = new Map<string, string>();
  const placed = (point: SavedTapePoint) => {
    const other = points.get(point.id);
    if (!other) points.set(point.id, point);
    if (!other || pointContent(other) === pointContent(point)) return point.id;
    const id = renamed.get(point.id) ?? `tape-point-${++highest}`;
    renamed.set(point.id, id);
    points.set(id, { ...point, id });
    return id;
  };
  // Those of here first: they keep the ids of their points.
  const segments = [...merged].sort((first, second) => Number(own.includes(second)) - Number(own.includes(first)))
    .map(({ id, edge, start, end }) => ({ id, startId: placed(start), endId: placed(end), ...(edge ? { edge } : {}) }));
  return segments.length ? { points: [...points.values()], segments, ...(hidden ? { hidden } : {}) } : null;
}

/** The two put together: what one side alone changed since `base` comes from that side, what both changed from here. */
function mergeSides(base: Map<string, string>, mine: DesignSides, theirs: DesignSides, bodies: "mine" | "theirs" | "both"): DesignSides {
  const [own, other] = [sidesContents(mine), sidesContents(theirs)];
  /** The side `name` comes from. What `base` does not name came with a newer version of the program: the file counts, as it always did. */
  const from = (name: string, clash: "mine" | "theirs" = "mine") => {
    const [here, there, before] = [own.get(name), other.get(name), base.get(name) ?? (name === PRESENTATION ? NO_PRESENTATION : undefined)];
    if (here === there || there === before) return mine;
    return before === undefined || here === before || clash === "theirs" ? theirs : mine;
  };
  // The bodies stand on the plates and the workplane they were placed on. Those of here go with the version kept of here.
  const plate = bodies === "both" ? theirs : from("plate", bodies);
  const placed = bodies === "both" ? theirs : from("workplane", bodies);
  const units = from("units");
  const settings: Record<string, unknown> = { ...theirs.workspace };
  const take = (names: Iterable<string>, side: DesignSides) => {
    for (const name of names) {
      const value = (side.workspace as unknown as Record<string, unknown>)[name];
      if (value === undefined) delete settings[name];
      else settings[name] = value;
    }
  };
  for (const name of own.keys()) if (name.startsWith("set:")) take([name.slice(4)], from(name));
  take(PLATE_SETTINGS, plate);
  take(UNIT_SETTINGS, units);
  take(BROWSER_SETTINGS, mine);
  const dimensions = from("dimensions").drawing?.dimensions;
  return {
    tape: mergeTapes(base, mine.tape, theirs.tape, Boolean(from("hidden").tape?.hidden)),
    rulers: from("rulers").rulers,
    drawing: { number: from("number").drawing?.number ?? "", revision: from("revision").drawing?.revision ?? "", ...(dimensions?.length ? { dimensions } : {}) },
    presentation: from(PRESENTATION).presentation,
    workspace: settings as unknown as WorkplaneWorkspaceSettings,
    snapGrid: units.snapGrid,
    placementElevation: placed.placementElevation,
    workplane: placed.workplane,
  };
}

/**
 * The bodies on both sides, by their fingerprints. `sameFile`: the server file is still the one this design stands on.
 * `unsure`: what is here cannot be compared with what the file held before (see the rule above).
 */
export type BothBodies = { mine: string; theirs: string; sameFile?: boolean; unsure?: boolean };

/**
 * Whose bodies count. They are not merged one by one: moved, cut or grouped here and there they would make a design
 * nobody built. Changed on one side only, that side's; on both ("both"), those of the server file, and the ones of here
 * are kept as a design of their own. Where nothing was ever known of the file, the file counts, as it always did.
 */
function whoseBodies(base: Contents | null, { mine, theirs, sameFile, unsure }: BothBodies): "mine" | "theirs" | "both" {
  if (mine === theirs) return "mine";
  if (base?.bodies !== undefined && mine === base.bodies) return "theirs";
  if (unsure) return "both";
  if (!base) return "theirs";
  return sameFile || theirs === base.bodies ? "mine" : "both";
}

/** The limit both sides together go past, for the message in front of "Automatic saving stopped". */
export function serverPartsLimitText(limit: ServerPartsLimit) {
  if (limit === "notes") return `${t("status.noteLimitReached", { count: NOTE_COUNT_LIMIT })}.`;
  return t(limit === "tooMany" ? "attachments.problem.tooMany" : "attachments.problem.tooMuch", {
    files: ATTACHMENT_LIMITS.files,
    total: ATTACHMENT_LIMITS.totalBytes / (1024 * 1024),
  });
}

/** What is here and there beside the scene, put together against what the file is known to have held (`knownSides`). `bodies`: whose were taken. */
export function joinedSides(known: { sides: Map<string, string>; bodies?: string }, mine: DesignSides, theirs: DesignSides, bodies: "mine" | "theirs" | "both") {
  return mergeSides(known.sides, mine, theirs, bodies);
}

/** Whether anything here beside the scene differs from what the file is known to have held. */
export function sidesUnsent(known: { sides: Map<string, string> }, mine: DesignSides) {
  const own = sidesContents(mine);
  if (!known.sides.has(PRESENTATION) && own.get(PRESENTATION) !== NO_PRESENTATION) return true;
  return [...known.sides].some(([name, content]) => own.get(name) !== content) || [...own.keys()].some((name) => name.startsWith(TAPE) && !known.sides.has(name));
}

/** The files and notes a design's state in the browser stands at. */
export function designPartsOf(state: { attachments?: ProjectAttachment[]; history?: EditorHistoryEntry[]; historyIndex?: number }): DesignParts {
  return { attachments: state.attachments ?? [], notes: notesForHistoryIndex(state.history, state.historyIndex) };
}

/** The designs whose server file is another one, or another revision, in the second list than in the first; also none before or after. */
export function serverFilesChanged(before: readonly TiedDesign[], after: readonly TiedDesign[]) {
  const tied = (list: readonly TiedDesign[]) => new Map(list.map(({ id, sharedProject: file }) => [id, file ? JSON.stringify([file.path ?? "", file.fileName, file.revision]) : ""]));
  const [first, second] = [tied(before), tied(after)];
  return [...new Set([...first.keys(), ...second.keys()])].filter((id) => (first.get(id) ?? "") !== (second.get(id) ?? ""));
}
type TiedDesign = { id: string; sharedProject?: { fileName: string; revision: string; path?: string } };

/** A design's state as the page hands it to the editor. */
export type ServerDesignState = Parameters<typeof designPartsOf>[0] & { shapes: WorkplaneShape[]; assets?: ProjectAsset[] };
export type ServerDesignParts = ReturnType<typeof serverDesignParts>;
/** What the open editor holds: its state as the page keeps one, and the fingerprint of its bodies. */
export type HeldDesignState = { shapes: WorkplaneShape[]; history: EditorHistoryEntry[]; historyIndex: number; assets: ProjectAsset[]; attachments: ProjectAttachment[]; bodies: string };
/** Goes along with what a save packs (`packing`). */
export type PackedDesignParts = ReturnType<ServerDesignParts["packing"]>;
/** The state from the server file an editor stands on. Compared by identity. */
export type ServerOpening = { readonly opening: true };

/** The server file whose state is opened, and what of it is in the browser's copy as it was just stored. */
export type OpenedServerFile = {
  revision: string;
  /** The fingerprint of its bodies. */
  bodies: string;
  /** What it holds beside its scene; not where that could not be stored here. */
  sides?: DesignSides;
  /** The placed workplane of here and there put together, where it is known what was changed (`joinedSides`). */
  workplane?: PlacementWorkplane;
  /** The revision the browser's copy was just stored at, and the fingerprint of its bodies. */
  storedAt: number;
  copyBodies: string;
  /** See BothBodies. */
  sameFile?: boolean;
  unsure?: boolean;
  /** The bodies of here that are kept as a design of their own already (their fingerprint), and which design that is. */
  keptBodies?: string;
  /** The undo steps the page shows from now on, where they are not those of the state itself (merged with those of here). */
  shownHistory?: ServerDesignState["history"];
};

/** The record of a design (see the rule above). Without `base` nothing is known of the file, but something was. */
type Kept = {
  tab: string;
  base?: { revision: string; bodies?: string; files: [string, string][]; notes: [string, string][]; sides?: [string, string][] };
  /** Both sides together went past a limit, and nothing was taken since. */
  refused?: boolean;
  /**
   * The copies that go back to `base`, by the revision they are or will be stored at, and whether their bodies are those
   * of `base`: packed and read again the same bodies may get another fingerprint.
   */
  copies: [at: number, sameBodies: boolean][];
};
const KEPT_PREFIX = "layerling.serverBase.";
/** This load of the page: what another one wrote may be of a tab that still has the design open. */
export const THIS_TAB = createLocalId("tab");

type KeptStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function browserStorage(): KeptStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readKept(storage: KeptStorage | null, key: string): Kept | null {
  try {
    const kept = JSON.parse(storage?.getItem(key) ?? "null") as Kept | null;
    const pairs = (list: unknown, second: string) => Array.isArray(list) && list.every((entry) => Array.isArray(entry) && entry.length === 2 && typeof entry[1] === second);
    if (!kept || typeof kept !== "object" || !pairs(kept.copies, "boolean")) return null;
    const { base } = kept;
    if (base === undefined) return kept;
    return typeof base?.revision === "string" && pairs(base.files, "string") && pairs(base.notes, "string") && (base.sides === undefined || pairs(base.sides, "string"))
      && (base.bodies === undefined || typeof base.bodies === "string") ? kept : null;
  } catch {
    return null;
  }
}

/** `projectId`: the design it is for; without one nothing is kept beyond this page. */
export function serverDesignParts(projectId?: string, storage: KeptStorage | null = projectId ? browserStorage() : null) {
  const newOpening = (): ServerOpening => ({ opening: true });
  const key = `${KEPT_PREFIX}${projectId ?? ""}`;
  // Null: not known. No state from the server file was opened and none sent, or another tab has written the file since.
  let base: Contents | null = null;
  /** The file `base` is about. Without a revision nothing is kept. */
  let revision: string | null = null;
  let refused = false;
  /** The file the design stood on when it was refused, as far as that is known: a tab still on that one lifts nothing. */
  let refusedAt: string | null = null;
  /** There is a record, and what is here is not known to go back to it. */
  let unsure = false;
  /** Counts the states packed and handed on, for their order within this page. */
  let turn = 0;
  type Copy = { turn: number; same: boolean; holds?: Contents };
  /** The browser's copies that go back to `base` (Kept), the oldest first. */
  let copies = new Map<number, Copy>();
  /**
   * What the open editor only shows, as another tab stored it: that one sends it. The newest first; the one before it as
   * well, as the editor need not have read the newest yet (a drag held, or only a note more).
   */
  let shown: Contents[] = [];
  // A state from the server file that the editor has not taken yet.
  let arrived: ServerDesignState | null = null;
  let arrivedFile: OpenedServerFile | null = null;
  let latest = newOpening();
  /** The opening the editor there now stands on, or the last one did: an older one than `latest` once it was refused at a limit. */
  let standing = latest;
  /** The storage refused what was last to be written into the record. */
  let refusedRecord = false;
  const write = (kept: Kept) => {
    if (!projectId || !storage) return;
    try {
      storage.setItem(key, JSON.stringify(kept));
      refusedRecord = false;
    } catch {
      refusedRecord = true;
      // Full, or refused. The one before stays: it does not name the copies stored since. Where there is none, a short one may fit.
      try {
        if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify({ tab: THIS_TAB, copies: [] } satisfies Kept));
      } catch { /* Then nothing can be kept at all. */ }
    }
  };
  const record = (contents: Contents, file: string, named: Kept["copies"], isRefused = false): Kept => ({
    tab: THIS_TAB,
    base: { revision: file, bodies: contents.bodies, files: [...contents.attachments], notes: [...contents.notes], sides: contents.sides && [...contents.sides] },
    ...(isRefused ? { refused: true } : {}),
    copies: named,
  });
  const sameBodies = ({ same, holds }: Copy) => (holds ? holds.bodies !== undefined && holds.bodies === base?.bodies : same);
  const keep = () => {
    if (base && revision !== null) write(record(base, revision, [...copies].map(([at, copy]) => [at, sameBodies(copy)]), refused));
    else if (refused) write({ ...(readKept(storage, key) ?? { copies: [] }), tab: THIS_TAB, refused });
  };
  /** Nothing is known of a file any more: the design counts as one from before there was a record. */
  const drop = () => {
    try {
      if (projectId) storage?.removeItem(key);
    } catch { /* Then what is here counts as unsure, no more. */ }
  };
  /**
   * What the file of a revision became, and when: renamed, or written by a save of this page. For a save packed before that
   * only; packed later on the older revision, the design was opened from it again and knows nothing of what came after.
   */
  const goesOnAs = new Map<string, { to: string; turn: number }>();
  /** What `base` was last, also once that is not known any more. */
  let inFile: Contents | null = null;
  const know = (contents: Contents | null, file: string | null, named: Map<number, Copy> = new Map()) => {
    base = contents;
    inFile = contents ?? inFile;
    revision = contents && file;
    copies = named;
    unsure = false;
    shown = [];
  };
  const alike = (first: Contents, second: Contents) => first.bodies === second.bodies
    && (["attachments", "notes"] as const).every((part) => first[part].size === second[part].size && [...first[part]].every(([id, content]) => second[part].get(id) === content));
  /** What the open editor holds, and whether that is a change of its own that never reached the file. */
  const inEditor = () => {
    const here = own.holds?.();
    if (!here) return null;
    const mine = designPartsOf(here);
    const contents = contentsOf(mine, here.bodies);
    return { contents, owes: own.unsent(mine, here.bodies) && !shown.some((one) => alike(one, contents)) };
  };
  const onTheirWay = new Set<Promise<void>>();
  let goneOwes = false;
  const own = {
    /** No save goes, and the message says so: both sides together hold too much, or it is not known what is here to the file (`start`). */
    get full() { return refused || own.stopped; },
    /** Set by `start`: what the editor opened may not go over the file before that was opened from the server again. */
    stopped: false,
    /** Both sides together went past a limit: nothing is taken, and nothing sent until a state was. */
    refuse() {
      refusedAt = revision ?? readKept(storage, key)?.base?.revision ?? (refused ? refusedAt : null);
      refused = true;
      goneOwes = false;
      keep();
      // No room for it: the refusal alone takes the record's place. What is here then counts as unsure, no more.
      if (!readKept(storage, key)?.refused) write({ tab: THIS_TAB, refused, copies: [] });
    },
    /** The bodies as they were before the drag a waiting state came into (their fingerprint): with the same ones there, the drag stays. */
    heldStart: null as string | null,
    /** Set by the open editor: sends what it owes the server file now if that can go now, and ends with that save. */
    sendOwed: null as (() => Promise<void> | undefined) | null,
    /** A save is packed and sent from now on, also of an editor taken down meanwhile; the answer ends it. */
    begin() {
      let end = () => undefined as void;
      const save = new Promise<void>((resolve) => { end = resolve; });
      onTheirWay.add(save);
      return () => {
        onTheirWay.delete(save);
        end();
      };
    },
    /** Once the saves on their way are through, and after them the one still owed. Waits for nothing that cannot go. */
    async settled() {
      // Another can begin meanwhile; a few rounds, so that steady saves cannot hold the card for ever.
      for (let round = 0; round < 8 && onTheirWay.size > 0; round += 1) await Promise.all(onTheirWay);
      await own.sendOwed?.();
    },
    /**
     * Whether the automatic save may go: "later" is asked again, "no" waits for something else, a change or a new
     * state. While a state from the server file waits nothing goes: the editor takes it first, bodies and all.
     */
    mayGo({ owed, stopped, opening, running, held, gone }: { owed: boolean; stopped: boolean; opening: ServerOpening | null; running: boolean; held: boolean; gone: boolean }) {
      const no = !owed || stopped || own.full || arrived || opening !== latest;
      // An editor taken down goes on trying by itself (`busy`). One before it, asking once more, says nothing about that.
      if (opening === latest) goneOwes = gone && !no;
      // Nobody drags in an editor that is gone; a hold left over there must not keep this asking for ever.
      return no ? "no" : running || (held && !gone) ? "later" : "now";
    },
    /** A save under way as its editor was taken down did not come through, and that editor tries again: until it asks, it owes it already. */
    triesAgain(opening: ServerOpening | null) { if (opening === latest && !own.full && !arrived) goneOwes = true; },
    /** Somebody else changed the file: what this page still has does not go any more. */
    gaveUp(opening: ServerOpening | null = latest) { if (opening === latest) goneOwes = false; },
    /** Whether this page has something of the design on its way to the server, or will send it: another tab leaves it to this one. */
    busy() {
      if (onTheirWay.size > 0 || goneOwes) return true;
      return Boolean(!own.full && inEditor()?.owes);
    },
    /** Whether a server upload (including its canvas capture and zip) is actively running right now. */
    sending: () => onTheirWay.size > 0,
    /** The editor has nothing of its own, only what another tab stored: that counts as the other tab's copy. */
    onlyShows: () => inEditor()?.owes === false,
    /**
     * The editor has read what the page has. Stopped here, but another tab opened the design from the server since: with
     * that state in the editor its saves may go again; with any other they would go over what that tab took.
     */
    shows() {
      const here = base && shown.length > 0 ? inEditor() : null;
      if (!here || !alike(shown[0]!, here.contents)) return;
      own.stopped = false;
      // Back at the one before, by Undo: that is a change made here.
      shown = [shown[0]!];
    },
    /** The state the open editor holds right now, with everything not handed on yet; null while no editor has the design. */
    holds: null as (() => HeldDesignState) | null,
    /** Whether what is here differs from what the server file is known to hold. Not known: no. */
    unsent: (mine: DesignParts, bodies: string) => base !== null && (
      (base.bodies !== undefined && bodies !== base.bodies) || !holdsExactly(base.attachments, mine.attachments, fileContent) || !holdsExactly(base.notes, mine.notes, noteContent)
    ),
    /** Whether the server file held just this when this page last knew what it holds. Not known: no. */
    wasInFile: (mine: DesignParts, bodies: string) => inFile !== null && inFile.bodies !== undefined && alike(inFile, contentsOf(mine, bodies)),
    /** The storage did not take what this page had to say in the record: another tab cannot know what is unsent here. */
    get unnoted() { return refusedRecord; },
    /** The limit the two would go past together, asked before anything is changed. */
    limitWith: (mine: DesignParts, theirs: DesignParts) => mergeParts(base, mine, theirs).limit,
    /** The two put together, as `take` does it, for a design no editor has open. Changes nothing here. */
    merged: (mine: DesignParts, theirs: DesignParts, bodies: BothBodies) => ({ ...mergeParts(base, mine, theirs), bodies: whoseBodies(base, bodies) }),
    /**
     * A state from the server file goes to the editor. From now on no save goes that was packed without it. The record is
     * about the copy just stored, which has it already; the editor goes on standing on the state before (`base`).
     */
    came(state: ServerDesignState, file?: OpenedServerFile) {
      arrivedFile = file ?? null;
      arrived = state;
      goneOwes = false;
      latest = newOpening();
      if (file) write(record(contentsOf(designPartsOf(state), file.bodies, file.sides), file.revision, [[file.storedAt, file.copyBodies === file.bodies]]));
    },
    /** The same for a design no editor has open: the copy just stored is the two put together, nothing waits. */
    opened(theirs: DesignParts, file: OpenedServerFile) {
      arrived = null;
      arrivedFile = null;
      standing = latest = newOpening();
      refused = own.stopped = goneOwes = false;
      know(contentsOf(theirs, file.bodies, file.sides), file.revision, new Map([[file.storedAt, { turn: ++turn, same: file.copyBodies === file.bodies }]]));
      keep();
    },
    waiting: () => arrived,
    /** The undo steps the page renders the waiting state with: the editor has seen it once it was given these. */
    shownWith: () => arrivedFile?.shownHistory ?? arrived?.history,
    /**
     * Whether what is here goes back to `file` as it is now. The page may be ahead: a state of it waits for the editor, or
     * was refused at a limit. Only then may a change here go over the file without a look at what it holds (`sameFile`).
     */
    standsOn: (file: string | undefined) => base !== null && !arrived && revision !== null && revision === file,
    /** The revision a save goes over: that of the file its state stood on when it was packed, `file` where that is not known. */
    savesOver(file: string, packed?: { over: string | null; turn: number }) {
      let over = packed ? packed.over : base && revision;
      if (over === null) return file;
      for (let next = packed && goesOnAs.get(over), after = packed?.turn ?? 0; next && next.turn > after; next = goesOnAs.get(over)) [over, after] = [next.to, next.turn];
      return over;
    },
    /** Whether there is a record, but what is here is not known to go back to it. */
    unsure: () => base === null && (unsure || readKept(storage, key) !== null),
    /**
     * What the file is known to have held beside the scene; null where that is not known. These are in the browser's
     * storage as soon as they are changed, so unlike the scene no copy of them can be behind.
     */
    knownSides() {
      // The page put them together with those of the state that waits already.
      if (arrived) return arrivedFile?.sides ? { sides: sidesContents(arrivedFile.sides), bodies: arrivedFile.bodies } : null;
      if (base) return base.sides ? { sides: base.sides, bodies: base.bodies } : null;
      const kept = readKept(storage, key);
      return kept?.base?.sides ? { sides: new Map(kept.base.sides), bodies: kept.base.bodies } : null;
    },
    /** Whether there is a record at all. */
    recorded: () => readKept(storage, key) !== null,
    /** Whether another page than this one wrote the record: a tab that may still have the design, or this one before it was loaded again. */
    ofAnotherTab: () => (readKept(storage, key)?.tab ?? THIS_TAB) !== THIS_TAB,
    /**
     * No editor has the design, and the copy stored at exactly `at` is what is here (`bodies` their fingerprint). True
     * where the record names it; it is then known what the file held before the changes in it.
     */
    restore(at: number, mine: DesignParts, bodies: string) {
      const kept = readKept(storage, key);
      // Refused here, and the storage did not take that: so it stays, unless another tab wrote a record of another file since.
      const wasRefused = refused;
      refused = Boolean(kept?.refused) || (refused && (!kept?.base || refusedAt === null || kept.base.revision === refusedAt));
      if (kept?.refused) refusedAt = kept.base?.revision ?? (wasRefused ? refusedAt : null);
      else if (!refused) refusedAt = null;
      const editor = own.ofAnotherTab() ? inEditor() : null;
      // With nothing known of the file so far the editor may have a change of its own, unless it has what it was opened with.
      const clean = Boolean(editor && (base ? !editor.owes : shown.some((one) => alike(one, editor.contents))));
      if (editor && wasRefused && !refused) own.stopped = true;
      know(null, null);
      const before = kept?.base && { attachments: new Map(kept.base.files), notes: new Map(kept.base.notes), bodies: kept.base.bodies, sides: kept.base.sides && new Map(kept.base.sides) };
      // Not named, but nothing else than what the file held: that is as good.
      const named = kept?.copies.find(([copy]) => copy === at) ?? (before && alike(before, contentsOf(mine, bodies)) ? [at, true] as const : undefined);
      unsure = kept !== null && !(before && named);
      if (!kept?.base || !before || !named) return false;
      know({ ...before, bodies: named[1] ? bodies : before.bodies }, kept.base.revision,
        new Map([...kept.copies, named].map(([copy, same]) => [copy, { turn: 0, same, holds: copy === at ? contentsOf(mine, bodies) : undefined }])));
      if (editor) shown = [contentsOf(mine, bodies), ...(clean ? [editor.contents] : [])];
      own.shows();
      return true;
    },
    /** Another tab may be sending what is here: this one does not, and what it opens is not known to it. */
    leaveToOtherTab() {
      know(null, null);
      own.elsewhere = true;
    },
    elsewhere: false,
    /**
     * Another tab of this browser wrote the file, `to` now, null where the design has none any more. What is here stands on it where that tab only gave the file
     * another name, or where the state of here is the copy its record names (`here`, as the page has it). Otherwise it
     * goes on standing on the file before, and the server refuses a save of it.
     */
    wroteElsewhere(to: string | null | undefined, here?: { at: number; mine: DesignParts; bodies: string } | null) {
      const kept = readKept(storage, key);
      if (to === null) {
        refused = own.stopped = goneOwes = false;
        // A left editor sends nothing any more; one that still has the design goes on, or it never saved to a file again.
        if (!own.holds) standing = latest = newOpening();
      }
      if (to === null || to === undefined || !kept?.base) return know(null, null);
      if (arrived || kept.base.revision !== to) return;
      if (base && base.bodies === kept.base.bodies && alike(base, { attachments: new Map(kept.base.files), notes: new Map(kept.base.notes), bodies: base.bodies })) {
        if (revision !== null) goesOnAs.set(revision, { to, turn: ++turn });
        if (refusedAt === revision) refusedAt = to;
        revision = to;
        base.sides = kept.base.sides && new Map(kept.base.sides);
      } else if (here && kept.copies.some(([at]) => at === here.at)) own.restore(here.at, here.mine, here.bodies);
    },
    /** The design is no longer tied to a file. */
    untied() {
      drop();
      know(null, null);
      refused = own.stopped = goneOwes = false;
      if (!own.holds) standing = latest = newOpening();
    },
    /** Another state was put in the place of the browser's copy, from a backup: the record does not name it. */
    replaced() {
      know(null, null);
      goneOwes = false;
      if (!own.holds) standing = latest = newOpening();
      const kept = readKept(storage, key);
      if (kept) write({ ...kept, copies: [] });
    },
    /** The copy stored at `from` is stored once more at `at`, with a shorter history. */
    storedAgain(at: number, from: number, mine: DesignParts, bodies: string) {
      if (!base && !(readKept(storage, key) && own.restore(from, mine, bodies))) return;
      copies.set(at, { turn: ++turn, same: false, holds: contentsOf(mine, bodies) });
      keep();
    },
    /**
     * An editor opens the design as the page has it. Where it is known what of that is unsent, sending it is this
     * editor's from now on: one taken down before would send its older state, after this one's save or in its place.
     */
    start(here?: { at: number; mine: DesignParts; bodies: string }) {
      if (here && !arrived && !base && !unsure && !own.elsewhere) own.restore(here.at, here.mine, here.bodies);
      // Sent from the start page, which does not know the bodies: they are the ones opened now.
      if (here && base && base.bodies === undefined && copies.get(here.at)?.same) base.bodies = here.bodies;
      // What it holds is known now: a save of just that leaves the copy named (`sent`).
      const copy = here && !arrived && base ? copies.get(here.at) : undefined;
      if (here && copy && !copy.holds && (!copy.same || here.bodies === base?.bodies)) copy.holds = contentsOf(here.mine, here.bodies);
      own.stopped = Boolean(here && !arrived && !base && unsure && !own.elsewhere);
      // Left to another tab that was sending it: shown only.
      shown = own.elsewhere && here ? [contentsOf(here.mine, here.bodies)] : [];
      const carried = !base && !own.elsewhere && (goneOwes || onTheirWay.size > 0);
      own.elsewhere = goneOwes = false;
      own.owes = Boolean(here && !arrived && !own.full && (own.unsent(here.mine, here.bodies) || carried));
      if (here && !arrived) latest = newOpening();
      standing = latest;
      return latest;
    },
    /** Set by `start`: what the editor opened has something that never reached the server file. */
    owes: false,
    /**
     * The editor gives this state to the browser's copy, which will be stored at `at`. While a state from the server file
     * waits it lacks that one, and the record goes back to the state before; the copy the page stored then has more.
     */
    handedOn(at: number, bodies: string, mine: DesignParts) {
      shown = [];
      if (!base) return;
      if (arrivedFile && !copies.has(arrivedFile.storedAt)) copies.set(arrivedFile.storedAt, { turn: ++turn, same: arrivedFile.copyBodies === base.bodies });
      copies.set(at, { turn: ++turn, same: false, holds: contentsOf(mine, bodies) });
      // Nothing gets stored, and every change adds one: the first is the one that is there.
      if (copies.size > 24) copies.delete([...copies.keys()][1]!);
      keep();
    },
    /** That copy is in the browser's database: those before it are gone. */
    stored(at: number) {
      const now = copies.get(at);
      if (!now || ![...copies.values()].some((copy) => copy.turn < now.turn)) return;
      for (const [other, copy] of copies) if (copy.turn < now.turn) copies.delete(other);
      // While a state waits the record may be the one written with it.
      if (!arrived) keep();
    },
    /** The file was renamed or moved, or its description written: another revision with the same design in it. */
    followed(from: string, to: string) {
      goesOnAs.set(from, { to, turn: ++turn });
      if (revision === from) revision = to;
      if (refusedAt === from) refusedAt = to;
      if (arrivedFile?.revision === from) arrivedFile = { ...arrivedFile, revision: to };
      const kept = readKept(storage, key);
      if (kept?.base?.revision === from) write({ ...kept, base: { ...kept.base, revision: to } });
    },
    /** Whose bodies count once the state that waits is taken (`take`). Changes nothing. */
    whoseWaiting: (both: BothBodies) => (
      // The same as before the drag they came into: nothing changed there, and the drag stays.
      both.theirs === own.heldStart ? "mine" : whoseBodies(base, { sameFile: arrivedFile?.sameFile, unsure: arrivedFile?.unsure, ...both })
    ),
    /**
     * What the editor holds from now on, null when no state from the server file waits. Past a limit nothing is taken:
     * the editor stays on the opening it had, and no save goes over the server file until the design is opened again.
     * `known`: what differs from the server is unsent here for sure; without a base it may as well have been removed there.
     */
    take(mine: DesignParts, both?: BothBodies) {
      if (!arrived) return null;
      const theirs = designPartsOf(arrived);
      const file = arrivedFile;
      const merged = mergeParts(base, mine, theirs);
      const known = base !== null || Boolean(file?.unsure);
      const bodies = both ? own.whoseWaiting(both) : "theirs";
      arrived = null;
      arrivedFile = null;
      own.heldStart = null;
      if (merged.limit) {
        if (file && base) copies.set(file.storedAt, { turn: ++turn, same: file.copyBodies === base.bodies });
        own.refuse();
      } else {
        refused = own.stopped = false;
        standing = latest;
        // What was handed on while it waited lacks it; the copy the page stored with it does not.
        if (known || file?.unsure || !(merged.filesDiffer || merged.notesDiffer)) know(contentsOf(theirs, both?.theirs ?? file?.bodies, file?.sides), file?.revision ?? null, file ? new Map([[file.storedAt, { turn: ++turn, same: file.copyBodies === file.bodies }]]) : undefined);
        else drop();
        if (base && file) keep();
      }
      return { ...merged, bodies, keptBodies: file?.keptBodies, workplane: file?.workplane, known, opening: latest };
    },
    /** Set by the page with a state that comes: what is to be done once an editor has taken it, bodies and all. */
    onTaken: null as (() => void) | null,
    /** The editor has the state that waited, or was refused it. */
    tookOver() {
      const done = own.onTaken;
      own.onTaken = null;
      done?.();
    },
    /** What a save packs, to be handed along with it. `bodies`: their fingerprint. */
    packing: (parts: DesignPartsList, opening: ServerOpening | null, bodies?: string, sides?: DesignSides) => ({ parts, opening, bodies, sides, turn: ++turn, over: base && revision }),
    /** Packed without the last state from the server file, or that one did not fit beside it: it lacks what is there and must not go over the file. */
    outdated: (packed: { opening: ServerOpening | null }) => own.full || arrived !== null || packed.opening !== latest,
    /**
     * An upload went through: the file holds exactly what was packed, at `file`. Of the browser's copies only those go back
     * to it that were handed on after it was packed, or hold the same, or went back to a file that held it; `copy`: it was packed from the one stored there. A
     * state that waits is of an older file, and is merged as one nothing is known of.
     */
    sent(packed: { parts: DesignPartsList; opening?: ServerOpening | null; bodies?: string; sides?: DesignSides; turn?: number; over?: string | null; copy?: number }, file?: string) {
      if (packed.opening === undefined || packed.opening === latest) goneOwes = false;
      // What it really went over: a save sent before it may have written the file since it was packed.
      const over = packed.over === undefined ? null : own.savesOver(revision ?? "", { over: packed.over, turn: packed.turn ?? 0 });
      if (over && file) goesOnAs.set(over, { to: file, turn: ++turn });
      const wasFull = own.full;
      refused = own.stopped = false;
      if (arrived) {
        arrivedFile = null;
        drop();
        return know(null, null);
      }
      const holds = contentsOf(packed.parts, packed.bodies, packed.sides);
      const asBefore = base !== null && alike(base, holds);
      const later = [...copies].filter(([, copy]) => (packed.turn !== undefined && copy.turn > packed.turn) || (copy.holds ? alike(copy.holds, holds) : copy.same && asBefore));
      know(holds, file ?? null, new Map(packed.copy === undefined ? later : [[packed.copy, { turn: ++turn, same: true }]]));
      // The editor stopped at a limit stands on the opening before that one, and goes on with the file it has now. Not one
      // taken down before: its save may come through after the design was opened again.
      if (packed.opening && wasFull) latest = standing;
      keep();
    },
    /** What the file holds is no longer known here. What is kept in the browser is of the tab that wrote the file. */
    forget() {
      know(null, null);
    },
  };
  return own;
}
