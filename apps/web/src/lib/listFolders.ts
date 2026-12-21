import type { WorkplaneShape } from "@/types/layerling";

/**
 * Folders in the object list (Discussion #2311). A folder is nothing but a name its objects carry (`listFolder`): it
 * orders the list and changes no body. The objects stay what they are, selected and edited one by one as before. A
 * folder is there as long as one object carries its name. The name lies on the object, so it goes with it through
 * undo, copies, the browser's storage and a `.lyl` file.
 */
export const MAX_LIST_FOLDER_NAME = 60;

export function normalizeListFolderName(value: unknown): string {
  return typeof value === "string" ? Array.from(value.replace(/\s+/g, " ").trim()).slice(0, MAX_LIST_FOLDER_NAME).join("") : "";
}

/**
 * What a shape remembers of shapes, changed by `change`: the parts of its group, and the body each fillet or chamfer
 * keeps of how it was before (`edgeTreatmentHistory`), which comes back, parts and all, when the treatment is taken
 * off or the group is opened. Left out, a folder deleted or renamed came back with them (Antigravity round 28).
 * Null when nothing changes.
 */
function rememberedChanged(shape: WorkplaneShape, change: (part: WorkplaneShape) => WorkplaneShape): Pick<WorkplaneShape, "groupedShapes" | "edgeTreatmentHistory"> | null {
  const parts = shape.groupedShapes;
  const nextParts = parts?.map(change);
  const history = shape.edgeTreatmentHistory;
  const nextHistory = history?.map((entry) => {
    const before = change(entry.before);
    return before === entry.before ? entry : { ...entry, before };
  });
  const patch: Pick<WorkplaneShape, "groupedShapes" | "edgeTreatmentHistory"> = {};
  if (nextParts && nextParts.some((part, index) => part !== parts![index])) patch.groupedShapes = nextParts;
  if (nextHistory && nextHistory.some((entry, index) => entry !== history![index])) patch.edgeTreatmentHistory = nextHistory;
  return patch.groupedShapes || patch.edgeTreatmentHistory ? patch : null;
}

/**
 * The shape in `folder` (none: in no folder). The parts of a group carry it too, so they come out of it into the same
 * folder when it is taken apart. A shape that already says so is handed back as it is.
 */
export function withListFolder<T extends WorkplaneShape>(shape: T, folder: string | undefined): T {
  const remembered = rememberedChanged(shape, (part) => withListFolder(part, folder));
  if (shape.listFolder === folder && !remembered) return shape;
  const next = { ...shape, ...remembered };
  if (folder) next.listFolder = folder;
  else delete next.listFolder;
  return next;
}

/**
 * Bodies whose folder the tool that made them has already set, none included: where one change makes several bodies
 * from several sources (a split, a cut, ungrouping), each goes where its own source was.
 */
const filedByTool = new WeakSet<WorkplaneShape>();

export function filedAs<T extends WorkplaneShape>(shape: T, folder: string | undefined): T {
  const filed = withListFolder(shape, folder);
  filedByTool.add(filed);
  return filed;
}

/** A part taken out of a group in no folder stays as the group remembers it, what its own parts remember included. */
export function filedAsItIs<T extends WorkplaneShape>(shape: T): T {
  filedByTool.add(shape);
  return shape;
}

/** The list with each cut object replaced by its pieces, every piece in the folder of the object it came from. */
export function replaceInFolders(shapes: readonly WorkplaneShape[], replacements: ReadonlyMap<string, WorkplaneShape[]>): WorkplaneShape[] {
  return shapes.flatMap((shape) => replacements.get(shape.id)?.map((piece) => filedAs(piece, shape.listFolder)) ?? [shape]);
}

/** A folder renamed or removed also in what a group remembers of its parts, so ungrouping does not bring the old name back. */
export function renamedListFolder<T extends WorkplaneShape>(shape: T, from: string, to: string | undefined): T {
  const remembered = rememberedChanged(shape, (part) => renamedListFolder(part, from, to));
  const hit = shape.listFolder === from;
  if (!hit && !remembered) return shape;
  const next = { ...shape, ...remembered };
  if (hit && to) next.listFolder = to;
  else if (hit) delete next.listFolder;
  return next;
}

/** The folder a body made of these parts belongs in: theirs when all have the same one. */
export function commonListFolder(shapes: readonly Pick<WorkplaneShape, "listFolder">[]): string | undefined {
  const folder = shapes[0]?.listFolder;
  return folder && shapes.every((shape) => shape.listFolder === folder) ? folder : undefined;
}

/** The folders of the design, in the order their first objects stand in it. */
export function listFolderNames(shapes: readonly Pick<WorkplaneShape, "listFolder">[]): string[] {
  return [...new Set(shapes.flatMap((shape) => (shape.listFolder ? [shape.listFolder] : [])))];
}

/** "Folder 1", "Folder 2" ...: the first number no folder has yet. */
export function freeListFolderName(shapes: readonly Pick<WorkplaneShape, "listFolder">[], numbered: (number: number) => string): string {
  const taken = new Set(listFolderNames(shapes));
  let number = 1;
  while (taken.has(numbered(number))) number += 1;
  return numbered(number);
}

/**
 * What a step does to folders by itself: bodies that take the place of others - a group or a bundle, the parts of one
 * taken apart, the pieces of a split - go into the folder the ones that went had. Objects from two folders leave the
 * new body in neither; objects in no folder do not count.
 */
export function keepListFolders(before: readonly WorkplaneShape[], after: WorkplaneShape[]): WorkplaneShape[] {
  const known = new Map(before.map((shape) => [shape.id, shape]));
  const staying = new Set(after.map((shape) => shape.id));
  const folder = commonListFolder(before.filter((shape) => shape.listFolder && !staying.has(shape.id)));
  return after.map((shape) => {
    const old = known.get(shape.id);
    // One filed anew (by the AI bridge, say) takes its parts along.
    if (old) return old !== shape && old.listFolder !== shape.listFolder ? withListFolder(shape, shape.listFolder) : shape;
    return folder && !shape.listFolder && !filedByTool.has(shape) ? withListFolder(shape, folder) : shape;
  });
}

export type ListEntry<T> = { folder?: undefined; shape: T } | { folder: string; shapes: T[] };

/** The list's rows: a folder stands where its first object stands, with all of its objects in it. */
export function listEntries<T extends Pick<WorkplaneShape, "listFolder">>(shapes: readonly T[]): ListEntry<T>[] {
  const folders = new Map<string, T[]>();
  const entries: ListEntry<T>[] = [];
  for (const shape of shapes) {
    const folder = shape.listFolder;
    if (!folder) {
      entries.push({ shape });
      continue;
    }
    const members = folders.get(folder);
    if (members) members.push(shape);
    else {
      const first = [shape];
      folders.set(folder, first);
      entries.push({ folder, shapes: first });
    }
  }
  return entries;
}

/** The shapes in the order the list shows them: the objects of a folder side by side. */
export function inListOrder<T extends Pick<WorkplaneShape, "listFolder">>(shapes: readonly T[]): T[] {
  return listEntries(shapes).flatMap((entry) => (entry.folder === undefined ? [entry.shape] : entry.shapes));
}

/** The first shape behind a folder, apart from the ones moving: in front of it is the folder's end. */
export function afterListFolder(shapes: readonly WorkplaneShape[], folder: string, moving: readonly string[]): string | null {
  const movingSet = new Set(moving);
  const left = inListOrder(shapes).filter((shape) => !movingSet.has(shape.id));
  let last = -1;
  left.forEach((shape, index) => {
    if (shape.listFolder === folder) last = index;
  });
  return last < 0 ? null : (left[last + 1]?.id ?? null);
}

/**
 * Shapes put in front of another one (`beforeId` null: last) and into `folder` (none: out of any), keeping the order
 * they had among themselves. Hands back the same list when nothing changes.
 */
export function arrangeInList(shapes: readonly WorkplaneShape[], ids: readonly string[], beforeId: string | null, folder: string | undefined): readonly WorkplaneShape[] {
  const moving = new Set(ids);
  const ordered = inListOrder(shapes);
  // In front of one that moves itself is in front of the next one that stays.
  if (beforeId !== null && moving.has(beforeId)) {
    const from = ordered.findIndex((shape) => shape.id === beforeId);
    beforeId = ordered.slice(from).find((shape) => !moving.has(shape.id))?.id ?? null;
  }
  const moved = ordered.filter((shape) => moving.has(shape.id)).map((shape) => withListFolder(shape, folder));
  if (!moved.length) return shapes;
  const rest = ordered.filter((shape) => !moving.has(shape.id));
  const at = beforeId === null ? rest.length : rest.findIndex((shape) => shape.id === beforeId);
  if (at < 0) return shapes;
  const next = [...rest.slice(0, at), ...moved, ...rest.slice(at)];
  return next.every((shape, index) => shape === shapes[index]) ? shapes : next;
}
