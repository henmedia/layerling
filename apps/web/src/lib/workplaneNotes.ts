import { createLocalId } from "@/lib/localIds";
import type { WorkplaneNote, WorkplaneNoteAnchor, WorkplaneShape } from "@/types/layerling";
import type { EditorHistoryEntry } from "@/lib/editorHistory";

/**
 * So lang darf eine Notiz werden. Grosszuegig genug fuer ein paar Saetze und
 * knapp genug, dass niemand ein halbes Handbuch in ein Projekt legt, das damit
 * bei jedem Sichern durch die Leitung geht.
 */
export const NOTE_TEXT_LIMIT = 2000;

/** Mehr Notizen als das nimmt ein Entwurf nicht an. */
export const NOTE_COUNT_LIMIT = 200;

export function createNoteId() {
  return createLocalId("note");
}

function finiteNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeAnchor(value: unknown): WorkplaneNoteAnchor | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Partial<WorkplaneNoteAnchor>;
  if (typeof raw.shapeId !== "string" || !raw.shapeId) return undefined;
  const normalized = raw.normalized;
  if (!Array.isArray(normalized) || normalized.length !== 3) return undefined;
  const numbers = normalized.map((entry) => finiteNumber(entry));
  return { shapeId: raw.shapeId, normalized: [numbers[0], numbers[1], numbers[2]] };
}

/**
 * Eine Notiz auf ein Mass bringen, das in ein Projekt darf. Was nicht zu retten
 * ist - kein Text, keine Kennung - faellt weg, alles andere wird zurechtgerueckt
 * statt abgewiesen: Eine Notiz ist Beiwerk und soll nie ein Paket unlesbar
 * machen.
 */
export function normalizeNote(value: unknown): WorkplaneNote | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<WorkplaneNote>;
  const text = typeof raw.text === "string" ? raw.text.slice(0, NOTE_TEXT_LIMIT) : "";
  const id = typeof raw.id === "string" && raw.id ? raw.id : createNoteId();
  const note: WorkplaneNote = {
    id,
    text,
    x: finiteNumber(raw.x),
    y: finiteNumber(raw.y),
    z: finiteNumber(raw.z),
  };
  if (raw.kind === "point") {
    // A reference point is a bare mark: no text, no anchor; open, it shows its coordinates.
    const point: WorkplaneNote = { id, text: "", x: note.x, y: note.y, z: note.z, kind: "point" };
    if (raw.collapsed) point.collapsed = true;
    return point;
  }
  if (raw.kind === "line") {
    // A guide line is a bare segment between (x, y, z) and (x2, y2, z2): no text, no anchor.
    const x2 = finiteNumber(raw.x2, note.x);
    const y2 = finiteNumber(raw.y2, note.y);
    const z2 = finiteNumber(raw.z2, note.z);
    if (Math.hypot(x2 - note.x, y2 - note.y, z2 - note.z) < 1e-6) return null;
    const line: WorkplaneNote = { id, text: "", x: note.x, y: note.y, z: note.z, x2, y2, z2, kind: "line" };
    if (raw.collapsed) line.collapsed = true;
    return line;
  }
  const anchor = normalizeAnchor(raw.anchor);
  if (anchor) note.anchor = anchor;
  if (raw.collapsed) note.collapsed = true;
  if (raw.forAi === true) note.forAi = true;
  if (typeof raw.reply === "string" && raw.reply) note.reply = raw.reply.slice(0, NOTE_TEXT_LIMIT);
  return note;
}

export function normalizeNotes(value: unknown): WorkplaneNote[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const notes: WorkplaneNote[] = [];
  for (const entry of value) {
    const note = normalizeNote(entry);
    if (!note || seen.has(note.id)) continue;
    seen.add(note.id);
    notes.push(note);
    if (notes.length >= NOTE_COUNT_LIMIT) break;
  }
  return notes;
}

/** The notes with one of them changed, or null when there is no such note. */
export function patchNote(notes: WorkplaneNote[], id: string, patch: Partial<WorkplaneNote>): WorkplaneNote[] | null {
  if (!notes.some((note) => note.id === id)) return null;
  return notes.map((note) => {
    if (note.id !== id) return note;
    const merged: WorkplaneNote = { ...note, ...patch, id: note.id };
    if (typeof patch.text === "string") merged.text = patch.text.slice(0, NOTE_TEXT_LIMIT);
    // `anchor: undefined` heisst „loese dich" und muss das Feld wirklich los
    // werden, sonst traegt die Notiz es nach dem Sichern wieder.
    if ("anchor" in patch && !patch.anchor) delete merged.anchor;
    if (typeof patch.reply === "string") merged.reply = patch.reply.slice(0, NOTE_TEXT_LIMIT);
    if (!merged.reply) delete merged.reply;
    if (!merged.forAi) delete merged.forAi;
    return merged;
  });
}

/**
 * Der Fingerabdruck der Notizen. Er geht in den Fingerabdruck des Standes ein,
 * damit zwei Staende, die sich nur in einer Notiz unterscheiden, nicht fuer
 * denselben gehalten werden - das Paketformat legt gleiche Staende zusammen,
 * und eine Notiz waere sonst beim Sichern weg.
 */
export function notesSignature(notes: WorkplaneNote[]) {
  if (notes.length === 0) return "";
  return notes
    .map((note) => [
      note.id,
      note.text,
      note.anchor ? `${note.anchor.shapeId}@${note.anchor.normalized.map((value) => value.toFixed(4)).join(",")}` : "free",
      `${note.x.toFixed(3)},${note.y.toFixed(3)},${note.z.toFixed(3)}`,
      note.collapsed ? "c" : "",
      note.kind === "line"
        ? `line:${(note.x2 ?? 0).toFixed(3)},${(note.y2 ?? 0).toFixed(3)},${(note.z2 ?? 0).toFixed(3)}`
        : note.kind === "point" ? "point" : "",
      note.forAi ? "ai" : "",
      note.reply ?? "",
    ].join("|"))
    .join("\n");
}

/** The reference points and guide lines among the notes, and the notes proper. */
export function isReferencePoint(note: WorkplaneNote) {
  return note.kind === "point";
}

export function isGuideLine(note: WorkplaneNote) {
  return note.kind === "line";
}

export function isConstructionNote(note: WorkplaneNote) {
  return note.kind === "point" || note.kind === "line";
}

export function referencePoints(notes: readonly WorkplaneNote[]) {
  return notes.filter(isReferencePoint);
}

export function guideLines(notes: readonly WorkplaneNote[]) {
  return notes.filter(isGuideLine);
}

function collectShapeIds(shapes: readonly WorkplaneShape[], into = new Set<string>()) {
  for (const shape of shapes) {
    into.add(shape.id);
    if (shape.groupedShapes) collectShapeIds(shape.groupedShapes, into);
  }
  return into;
}

/**
 * The notes pinned to one of these bodies - what a custom shape takes along
 * (#109). Free notes and reference points belong to the design, not to a body,
 * and stay behind.
 */
export function notesAttachedToShapes(notes: readonly WorkplaneNote[], shapes: readonly WorkplaneShape[]): WorkplaneNote[] {
  const ids = collectShapeIds(shapes);
  return notes.filter((note) => !isConstructionNote(note) && note.anchor && ids.has(note.anchor.shapeId));
}

/** Moves the notes' last known spot; a pinned note follows its body anyway. */
export function translateNotes(notes: readonly WorkplaneNote[], dx: number, dy: number, dz: number): WorkplaneNote[] {
  const clean = (value: number) => (Math.abs(value) < 1e-9 ? 0 : Math.round(value * 1e6) / 1e6);
  return notes.map((note) => {
    const moved: WorkplaneNote = { ...note, x: clean(note.x + dx), y: clean(note.y + dy), z: clean(note.z + dz) };
    if (isGuideLine(note) && typeof note.x2 === "number" && typeof note.y2 === "number" && typeof note.z2 === "number") {
      moved.x2 = clean(note.x2 + dx);
      moved.y2 = clean(note.y2 + dy);
      moved.z2 = clean(note.z2 + dz);
    }
    return moved;
  });
}

/**
 * Old body id to new, for bodies copied with fresh ids: the trees are walked
 * side by side, the parts inside groups included.
 */
export function shapeIdMapping(before: readonly WorkplaneShape[], after: readonly WorkplaneShape[], into = new Map<string, string>()) {
  before.forEach((shape, index) => {
    const copy = after[index];
    if (!copy) return;
    into.set(shape.id, copy.id);
    if (shape.groupedShapes && copy.groupedShapes) shapeIdMapping(shape.groupedShapes, copy.groupedShapes, into);
  });
  return into;
}

/**
 * Notes that come into a design with bodies from somewhere else (a custom
 * shape, an inserted design), made to fit it: each gets a fresh id - the package was saved from
 * some design and its note ids may well be ones this design already uses - and
 * its pin moves over to its body's new id. A note whose body did not come
 * along is let go, as `detachNotesFromMissingShapes` would. Each comes in
 * closed. Only as many as the design still has room for; `dropped` says how
 * many did not fit.
 */
export function notesForInsertedShapes(
  incoming: readonly WorkplaneNote[],
  shapeIds: ReadonlyMap<string, string>,
  existing: readonly WorkplaneNote[],
): { notes: WorkplaneNote[]; dropped: number } {
  const room = Math.max(0, NOTE_COUNT_LIMIT - existing.length);
  const taken = new Set(existing.map((note) => note.id));
  const candidates = normalizeNotes(incoming);
  const notes: WorkplaneNote[] = [];
  for (const source of candidates.slice(0, room)) {
    let id = createNoteId();
    while (taken.has(id)) id = createNoteId();
    taken.add(id);
    const { anchor, ...rest } = source;
    const shapeId = anchor ? shapeIds.get(anchor.shapeId) : undefined;
    // Closed: an open note would sit under the pointer while the shape is
    // still being put down, and take the click that should place it.
    const note: WorkplaneNote = { ...rest, id, collapsed: true };
    if (anchor && shapeId) note.anchor = { shapeId, normalized: [...anchor.normalized] };
    notes.push(note);
  }
  return { notes, dropped: candidates.length - notes.length };
}

/**
 * Die Notizen des Standes, auf den ein Verlauf gerade zeigt. Sie sind die
 * Antwort auf „welche Notizen gehoeren zu diesen Koerpern" - ein gespeicherter
 * Verlauf traegt sie, und wer ihn wieder aufsetzt, muss sie mitgeben, sonst
 * haelt `hydrateEditorHistoryState` den Stand fuer einen anderen und wirft den
 * ganzen Verlauf weg.
 */
/**
 * Another tab's notes with what is being typed or dragged here laid over them: only what changed since `before`,
 * the last step here: words typed here on a note moved there give both. Where a note stands and what it is pinned to are one. One the other tab took away meanwhile stays, as its words would be gone otherwise.
 */
export function notesWithTyped(theirs: WorkplaneNote[], typed: WorkplaneNote[], before: WorkplaneNote[]): WorkplaneNote[] {
  const was = new Map(normalizeNotes(before).map((note) => [note.id, note]));
  const changed = new Map(normalizeNotes(typed).filter((note) => JSON.stringify(was.get(note.id)) !== JSON.stringify(note)).map((note) => [note.id, note]));
  const place: readonly string[] = ["x", "y", "z", "anchor"];
  const laidOver = (note: WorkplaneNote, own: WorkplaneNote): WorkplaneNote => {
    const old = was.get(note.id);
    if (!old) return own;
    const fields = [...new Set([...Object.keys(old), ...Object.keys(own)])] as (keyof WorkplaneNote)[];
    const differs = fields.filter((field) => JSON.stringify(old[field]) !== JSON.stringify(own[field])) as string[];
    if (differs.some((field) => place.includes(field))) differs.push(...place);
    const result = { ...note } as Record<string, unknown>;
    for (const field of differs) {
      if (own[field as keyof WorkplaneNote] === undefined) delete result[field];
      else result[field] = own[field as keyof WorkplaneNote];
    }
    return result as unknown as WorkplaneNote;
  };
  if (changed.size === 0) return theirs;
  const kept = theirs.map((note) => (changed.has(note.id) ? laidOver(note, changed.get(note.id)!) : note));
  const there = new Set(theirs.map((note) => note.id));
  return normalizeNotes([...kept, ...[...changed.values()].filter((note) => !there.has(note.id))]);
}

export function notesForHistoryIndex(entries: EditorHistoryEntry[] | undefined, index: number | undefined): WorkplaneNote[] {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const bounded = Number.isInteger(index) ? Math.min(Math.max(0, index as number), entries.length - 1) : entries.length - 1;
  return normalizeNotes(entries[bounded]?.notes);
}
