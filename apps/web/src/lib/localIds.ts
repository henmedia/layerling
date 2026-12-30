let fallbackIdCounter = 0;

export function createLocalId(prefix: string) {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) {
    return `${prefix}-${uuid}`;
  }

  fallbackIdCounter = (fallbackIdCounter + 1) % Number.MAX_SAFE_INTEGER;
  const timestamp = Date.now().toString(36);
  const counter = fallbackIdCounter.toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${timestamp}-${counter}-${random}`;
}

/**
 * A fresh id for a part taken into or out of a group, kept readable: the
 * suffix a previous grouping or ungrouping added is dropped first, so opening
 * and closing a group again and again does not grow the id each time.
 */
export function derivedLocalId(sourceId: string, role: "group-child" | "ungroup" | "bore") {
  return createLocalId(`${localIdBase(sourceId)}-${role}`);
}

/**
 * What copying, pasting, inserting and restoring hang onto an id, once or several times, as the source of a pattern. No
 * part of the unique end may be one of the words: read in two ways, a long id would take the pattern for ever.
 */
export const CLONED_ID_END = "(?:-(?:copy|paste|insert|restore)(?:-(?!(?:copy|paste|insert|restore)(?:-|$))[0-9a-z]+){3,5})*";

/** The id an object had before any grouping or ungrouping gave it a derived one. */
export function localIdBase(id: string) {
  return id.split(/-(?:group-child|ungroup|bore)-/)[0] || id;
}

/**
 * Whether an object can be the one that `ownerId` named before a grouping gave it a derived id. A lid and its loose parts
 * made up to 1.217.0 for a box taken out of a group have the box's base as well, with what they are behind it.
 */
export function isRenamedOwner(id: string, ownerId: string) {
  const base = localIdBase(ownerId);
  return localIdBase(id) === base && !/-(?:bore|lid|gasket|hinge-pin|hinge-plugs|latch-[a-z]+(?:-[a-z]+)*|tether|insert|mold)-/.test(id.slice(base.length));
}

/**
 * Whether `id` is `ownerId` itself under a new name: its base, or that base with one grouping's or ungrouping's end and
 * nothing behind it. A piece split off, a link, a magnet or a part cut from an ungrouped body has more behind it.
 */
export function isSameBodyRegrouped(id: string, ownerId: string) {
  const base = localIdBase(ownerId);
  return id === base || (id.startsWith(base) && /^-(?:group-child|ungroup)(?:-[0-9a-z]+){3,5}$/.test(id.slice(base.length)));
}
