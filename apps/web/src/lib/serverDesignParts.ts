import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { ATTACHMENT_LIMITS, attachmentCountProblem, freeAttachmentName, type AttachmentProblem } from "@/lib/projectAttachments";
import { signatureFromSerialized } from "@/lib/resourceSignature";
import { NOTE_COUNT_LIMIT, notesForHistoryIndex, notesSignature } from "@/lib/workplaneNotes";
import type { EditorHistoryEntry } from "@/lib/editorHistory";
import type { ProjectAsset, ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";

/*
 * The attached files and the notes of a design on the server, where another computer may change them while the design is
 * open here. The editor stays mounted behind the start page and kept its own lists when the card was opened again; its
 * next save then took from the server what the other computer had added.
 *
 * For each design the page keeps one of these. It knows what the server file is known to hold (`base`): what was opened
 * from it, or what an upload that went through had packed. A state opened from the server file is merged with what is
 * here, entry by entry, against that. No other state is: two tabs of one browser do as they always did.
 *
 * It is kept in the browser too (`Kept`), so that after a reload, or once the editor is gone, a change that never reached
 * the server is still known as one.
 */

/** What a design holds beside its bodies: the attached files and the notes. */
export type DesignParts = { attachments: ProjectAttachment[]; notes: WorkplaneNote[] };

/** The same without the bytes of the files, which may be 64 MB. */
export type DesignPartsList = { attachments: Pick<ProjectAttachment, "id" | "name" | "mediaType" | "sha256">[]; notes: WorkplaneNote[] };

/** What the two sides together would go past: the limits of the files, or the number of notes. */
export type ServerPartsLimit = AttachmentProblem | "notes";

/** `bodies` is their fingerprint (`projectShapesFingerprint`), missing where nobody has it. */
type Contents = { attachments: Map<string, string>; notes: Map<string, string>; bodies?: string };

/** No content is this: they are fingerprints. Stands for an entry the server may or may not have held. */
const UNKNOWN = "?";

const contentHash = (value: unknown) => signatureFromSerialized(JSON.stringify(value)).fingerprint;
const fileContent = (file: DesignPartsList["attachments"][number]) => contentHash([file.name, file.mediaType, file.sha256]);
// The texts beside the signature: written into it, one could look like the fields after it.
const noteContent = (note: WorkplaneNote) => contentHash([note.text, note.reply ?? "", notesSignature([{ ...note, text: "", reply: "" }])]);

const contentsById = <T extends { id: string }>(list: readonly T[], content: (entry: T) => string) => new Map(list.map((entry) => [entry.id, content(entry)]));
const contentsOf = (parts: DesignPartsList, bodies?: string): Contents => ({
  attachments: contentsById(parts.attachments, fileContent),
  notes: contentsById(parts.notes, noteContent),
  bodies,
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

/** The bodies on both sides, by their fingerprints. `sameFile`: the server file is still the one this design stands on. */
export type BothBodies = { mine: string; theirs: string; sameFile?: boolean };

/**
 * Whose bodies count. They are not merged one by one: moved, cut or grouped here and there they would make a design
 * nobody built. Changed on one side only, that side's; on both ("both"), those of the server file, and the ones of here
 * are kept as a design of their own. Where it is not known what the file held before, the file counts, as it always did.
 */
function whoseBodies(base: Contents | null, { mine, theirs, sameFile }: BothBodies): "mine" | "theirs" | "both" {
  if (mine === theirs) return "mine";
  if (!base?.bodies || mine === base.bodies) return "theirs";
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
  /** The revision the browser's copy was stored at, and whether that copy holds the file's state and nothing else. */
  storedAt: number;
  alike: boolean;
  /** See BothBodies. */
  sameFile?: boolean;
  /** The bodies of here that are kept as a design of their own already (their fingerprint), and which design that is. */
  keptBodies?: string;
};

/** What is written to the browser: what the server file at `revision` holds, and which stored copies have more than that. */
type Kept = {
  revision: string;
  tab: string;
  bodies?: string;
  files: [string, string][];
  notes: [string, string][];
  /** A copy stored at this revision or an earlier one holds nothing that never reached the file. */
  sentUpTo: number;
  /** The newest state given to the browser's copy after that, and whether its bodies are still the file's. */
  last?: { at: number; sameBodies: boolean };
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
    const entries = (list: unknown) => Array.isArray(list) && list.every((entry) => Array.isArray(entry) && entry.length === 2 && entry.every((part) => typeof part === "string"));
    if (!kept || typeof kept.revision !== "string" || typeof kept.sentUpTo !== "number" || !entries(kept.files) || !entries(kept.notes)) return null;
    if (kept.bodies !== undefined && typeof kept.bodies !== "string") return null;
    return kept.last === undefined || (typeof kept.last?.at === "number" && typeof kept.last.sameBodies === "boolean") ? kept : null;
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
  // The file `base` is about, and which states of this design it has (see Kept). Without a revision nothing is kept.
  let revision: string | null = null;
  let sentUpTo = 0;
  let last: Kept["last"];
  /** The newest state the editor gave to the browser's copy, or the one it was opened with. */
  let handed: { at: number; bodies?: string } = { at: 0 };
  // A state from the server file that the editor has not taken yet.
  let arrived: ServerDesignState | null = null;
  let arrivedFile: OpenedServerFile | null = null;
  let latest = newOpening();
  const write = (kept: Kept | null) => {
    if (!projectId || !storage) return;
    try {
      if (kept) storage.setItem(key, JSON.stringify(kept));
      else storage.removeItem(key);
    } catch {
      // Full, or refused: an older one would be wrong by now.
      try { storage.removeItem(key); } catch { /* Then nothing can be kept at all. */ }
    }
  };
  const keep = () => write(base && revision !== null ? {
    revision, tab: THIS_TAB, bodies: base.bodies, files: [...base.attachments], notes: [...base.notes], sentUpTo, last,
  } : null);
  const know = (contents: Contents | null, file: string | null, upTo: number) => {
    base = contents;
    revision = contents && file;
    sentUpTo = upTo;
    last = undefined;
  };
  const onTheirWay = new Set<Promise<void>>();
  const own = {
    /** Stopped at a limit: both sides together hold too much, and the message says that nothing is saved. */
    full: false,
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
      if (!owed || stopped || own.full || arrived || opening !== latest) return "no";
      // Nobody drags in an editor that is gone; a hold left over there must not keep this asking for ever.
      return running || (held && !gone) ? "later" : "now";
    },
    /** The state the open editor holds right now, with everything not handed on yet; null while no editor has the design. */
    holds: null as (() => HeldDesignState) | null,
    /** Whether what is here differs from what the server file is known to hold. Not known: no. */
    unsent: (mine: DesignParts, bodies: string) => base !== null && (
      (base.bodies !== undefined && bodies !== base.bodies) || !holdsExactly(base.attachments, mine.attachments, fileContent) || !holdsExactly(base.notes, mine.notes, noteContent)
    ),
    /** The limit the two would go past together, asked before anything is changed. */
    limitWith: (mine: DesignParts, theirs: DesignParts) => mergeParts(base, mine, theirs).limit,
    /** The two put together, as `take` does it, for a design no editor has open. Changes nothing here. */
    merged: (mine: DesignParts, theirs: DesignParts, bodies: BothBodies) => ({ ...mergeParts(base, mine, theirs), bodies: whoseBodies(base, bodies) }),
    /**
     * A state from the server file goes to the editor. From now on no save goes that was packed without it. What is kept
     * in the browser is about the copy just stored there, which has it already.
     */
    came(state: ServerDesignState, file?: OpenedServerFile) {
      arrived = state;
      arrivedFile = file ?? null;
      latest = newOpening();
      if (!file) return;
      const theirs = contentsOf(designPartsOf(state), file.bodies);
      write({ revision: file.revision, tab: THIS_TAB, bodies: theirs.bodies, files: [...theirs.attachments], notes: [...theirs.notes], sentUpTo: file.alike ? file.storedAt : 0 });
    },
    /** The same for a design no editor has open: the copy just stored is the two put together, nothing waits. */
    opened(theirs: DesignParts, file: OpenedServerFile) {
      arrived = null;
      arrivedFile = null;
      latest = newOpening();
      know(contentsOf(theirs, file.bodies), file.revision, file.alike ? file.storedAt : 0);
      keep();
    },
    waiting: () => arrived,
    /**
     * What is kept in the browser, for the copy stored there at `at`: whether that copy may have something the server
     * file at `file` lacks. Not known counts as no.
     */
    keptFor(file: string | undefined, at: number) {
      const kept = readKept(storage, key);
      return kept && file !== undefined && kept.revision === file && Math.max(at, kept.last?.at ?? 0) > kept.sentUpTo ? { otherTab: kept.tab !== THIS_TAB } : null;
    },
    /**
     * No editor has the design, and the browser's copy stored at `at` is what is here (`bodies` their fingerprint). A copy
     * older than what the file has was not stored for some reason; what it lacks was not removed, so nothing is known then.
     */
    restore(file: string | undefined, at: number, mine: DesignParts, bodies: string) {
      const kept = readKept(storage, key);
      if (!kept || file === undefined || kept.revision !== file) return false;
      know({ attachments: new Map(kept.files), notes: new Map(kept.notes), bodies: kept.bodies }, file, kept.sentUpTo);
      last = kept.last;
      // Packed and read again the same bodies may get another fingerprint: what was known of them holds, not the old one.
      if (base && (at === sentUpTo || (last?.at === at && last.sameBodies && base.bodies !== undefined))) base.bodies = bodies;
      if (at < sentUpTo && own.unsent(mine, bodies)) know(null, null, 0);
      handed = { at, bodies };
      return base !== null;
    },
    /**
     * An editor opens the design as the page has it. Where it is known what of that is unsent, sending it is this
     * editor's from now on: one taken down before would send its older state, after this one's save or in its place.
     */
    start(here?: { at: number; mine: DesignParts; bodies: string }) {
      own.full = false;
      if (here) handed = { at: here.at, bodies: here.bodies };
      // Sent from the start page, which does not know the bodies: they are the ones opened now.
      if (here && base && base.bodies === undefined && here.at === sentUpTo) base.bodies = here.bodies;
      own.owes = Boolean(here && !arrived && own.unsent(here.mine, here.bodies));
      if (here && !arrived && base) latest = newOpening();
      return latest;
    },
    /** Set by `start`: what the editor opened has something that never reached the server file. */
    owes: false,
    /** The editor gave this state to the browser's copy. */
    handedOn(at: number, bodies: string) {
      handed = { at, bodies };
      // It lacks what waits here, and what is kept is about a copy that has it.
      if (arrived || !base) return write(null);
      last = { at, sameBodies: base.bodies === bodies };
      keep();
    },
    /** The file was renamed or moved, or its description written: another revision with the same design in it. */
    followed(from: string, to: string) {
      if (revision === from) revision = to;
      const kept = readKept(storage, key);
      if (kept?.revision === from) write({ ...kept, revision: to });
    },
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
      const known = base !== null;
      // The same as before the drag they came into: nothing changed there, and the drag stays.
      const bodies = !both ? "theirs" : both.theirs === own.heldStart ? "mine" : whoseBodies(base, { sameFile: file?.sameFile, ...both });
      arrived = null;
      arrivedFile = null;
      own.heldStart = null;
      own.full = merged.limit !== null;
      if (!merged.limit && (known || !(merged.filesDiffer || merged.notesDiffer))) know(contentsOf(theirs, both?.theirs ?? file?.bodies), file?.revision ?? null, file?.alike ? file.storedAt : 0);
      return { ...merged, bodies, keptBodies: file?.keptBodies, known, opening: latest };
    },
    /** What a save packs, to be handed along with it. `bodies`: their fingerprint. */
    packing: (parts: DesignPartsList, opening: ServerOpening | null, bodies?: string) => ({ parts, opening, bodies, handedAt: handed.at }),
    /** Packed without the last state from the server file, or that one did not fit beside it: it lacks what is there and must not go over the file. */
    outdated: (packed: { opening: ServerOpening | null }) => own.full || arrived !== null || packed.opening !== latest,
    /**
     * An upload went through: the file holds exactly what was packed, at `file`. A state that waits is of an older file,
     * and is merged as one nothing is known of.
     */
    sent(packed: { parts: DesignPartsList; opening?: ServerOpening | null; bodies?: string; handedAt?: number }, file?: string) {
      if (arrived) know(null, null, 0);
      else know(contentsOf(packed.parts, packed.bodies), file ?? null, packed.handedAt ?? 0);
      if (!arrived && handed.at > sentUpTo) last = { at: handed.at, sameBodies: packed.bodies !== undefined && handed.bodies === packed.bodies };
      // The editor stopped at a limit stands on the opening before that one, and goes on with the file it has now.
      if (!arrived && packed.opening && own.full) latest = packed.opening;
      own.full = false;
      keep();
    },
    /** What the file holds is no longer known here. What is kept in the browser is of the tab that wrote the file. */
    forget() {
      know(null, null, 0);
    },
  };
  return own;
}
