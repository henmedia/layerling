import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { ATTACHMENT_LIMITS, attachmentCountProblem, freeAttachmentName, type AttachmentProblem } from "@/lib/projectAttachments";
import { NOTE_COUNT_LIMIT, notesForHistoryIndex, notesSignature } from "@/lib/workplaneNotes";
import type { EditorHistoryEntry } from "@/lib/editorHistory";
import type { ProjectAttachment, WorkplaneNote } from "@/types/layerling";

/*
 * The attached files and the notes of a design on the server, where another computer may change them while the design is
 * open here. The editor stays mounted behind the start page and kept its own lists when the card was opened again; its
 * next save then took from the server what the other computer had added.
 *
 * For each design the page keeps one of these. It knows what the server file is known to hold (`base`): what was opened
 * from it, or what an upload that went through had packed. A state opened from the server file is merged with what the
 * editor holds, entry by entry, against that. No other state is: two tabs of one browser do as they always did.
 */

/** What a design holds beside its bodies: the attached files and the notes. */
export type DesignParts = { attachments: ProjectAttachment[]; notes: WorkplaneNote[] };

/** The same without the bytes of the files, which may be 64 MB. */
export type DesignPartsList = { attachments: Pick<ProjectAttachment, "id" | "name" | "mediaType" | "sha256">[]; notes: WorkplaneNote[] };

/** What the two sides together would go past: the limits of the files, or the number of notes. */
export type ServerPartsLimit = AttachmentProblem | "notes";

type Contents = { attachments: Map<string, string>; notes: Map<string, string> };

/** No content is this: they are lists written as JSON. Stands for an entry the server may or may not have held. */
const UNKNOWN = "?";

const fileContent = (file: DesignPartsList["attachments"][number]) => JSON.stringify([file.name, file.mediaType, file.sha256]);
// The texts beside the signature: written into it, one could look like the fields after it.
const noteContent = (note: WorkplaneNote) => JSON.stringify([note.text, note.reply ?? "", notesSignature([{ ...note, text: "", reply: "" }])]);

const contentsById = <T extends { id: string }>(list: readonly T[], content: (entry: T) => string) => new Map(list.map((entry) => [entry.id, content(entry)]));
const contentsOf = (parts: DesignPartsList): Contents => ({
  attachments: contentsById(parts.attachments, fileContent),
  notes: contentsById(parts.notes, noteContent),
});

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

export type ServerDesignParts = ReturnType<typeof serverDesignParts>;
/** Goes along with what a save packs (`packing`). */
export type PackedDesignParts = ReturnType<ServerDesignParts["packing"]>;

export function serverDesignParts() {
  // Null: not known. The editor opened the browser's copy after a reload, or another tab has written the file since.
  let base: Contents | null = null;
  // A state from the server file that the editor has not taken yet, with the history it came with to know it by.
  let arrived: { history: unknown; parts: DesignParts } | null = null;
  let openings = 0;
  const own = {
    /** Set by the open editor: whether it has a change that is still to go into the server file. */
    saveDue: () => false,
    /** Saves being packed or sent, also of an editor taken down meanwhile. */
    saving: 0,
    /** Once there is neither, or after `limitMs`: a view in the background may never give the picture a save waits for. */
    async savesDone(limitMs = 30_000) {
      const until = Date.now() + limitMs;
      while ((own.saving > 0 || own.saveDue()) && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 40));
    },
    /** The limit the two would go past together, asked before anything is changed. */
    limitWith: (mine: DesignParts, theirs: DesignParts) => mergeParts(base, mine, theirs).limit,
    /** A state from the server file goes to the editor. */
    came(history: unknown, parts: DesignParts) {
      arrived = { history, parts };
      openings += 1;
    },
    waiting: () => arrived !== null,
    cameWith: (history: unknown) => arrived !== null && arrived.history === history,
    /**
     * What the editor holds from now on, null when no state from the server file waits. Past a limit the state goes on
     * waiting, and no save goes over the server file.
     * `known`: what differs from the server is unsent here for sure; without a base it may as well have been removed there.
     */
    take(mine: DesignParts) {
      if (!arrived) return null;
      const merged = mergeParts(base, mine, arrived.parts);
      const known = base !== null;
      if (merged.limit) return { ...merged, known };
      if (known || !(merged.filesDiffer || merged.notesDiffer)) base = contentsOf(arrived.parts);
      arrived = null;
      return { ...merged, known };
    },
    /** What a save packs, to be handed along with it. */
    packing: (parts: DesignPartsList) => ({ parts, opening: arrived ? -1 : openings }),
    /** Packed before the last state from the server file was taken: it lacks what that one brought and must not go over the file. */
    outdated: (packed: { opening: number }) => packed.opening !== openings,
    /** An upload went through: the file holds exactly what was packed. */
    sent(packed: { parts: DesignPartsList }) {
      base = contentsOf(packed.parts);
      arrived = null;
    },
    /** What the file holds is no longer known here. */
    forget() {
      base = null;
    },
  };
  return own;
}
