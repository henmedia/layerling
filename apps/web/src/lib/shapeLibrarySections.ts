/**
 * The shape library in sections (#1170): each shape in one section, a search over the names and the words Layerling
 * knows for them in every language, and the shapes put in last. Plain functions, no React, so they can be tested on
 * their own; the panel is `ShapeLibraryList`.
 */
import { SHAPE_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands } from "@/lib/commandSearch";
import type { MessageKey } from "@/lib/messages.en";
import { mergedLibraryId } from "@/lib/favoriteTools";

export type ShapeLibrarySectionId =
  | "basic"
  | "vessels"
  | "holes"
  | "connections"
  | "enclosure"
  | "mechanics"
  | "systems"
  | "wallSystem"
  | "lettering"
  | "decorative"
  | "helpers"
  | "architecture"
  | "bricks"
  | "bricksBuild"
  | "bricksMotion"
  | "bricksHinge"
  | "bricksAdapter"
  | "other";

/** Extra top-of-library sections that can be hidden or folded alongside the library sections (Discussion #2809). */
export type ShapeLibraryExtraSectionId = "custom" | "recent" | "favorites";
/** Any section that can be hidden in the section chooser (Discussion #2743, #2809). */
export type ShapeLibraryPanelSectionId = ShapeLibraryExtraSectionId | ShapeLibrarySectionId;
/** Sections whose folded state is kept in CLOSED_SECTIONS_STORAGE_KEY (Custom shapes keeps its own key). */
export type ShapeLibraryFoldableSectionId = "recent" | "favorites" | ShapeLibrarySectionId;

/** Library entries that open a tool on the selected body instead of adding a shape, so they cannot be favourites. */
export const LIBRARY_TOOL_IDS: ReadonlySet<string> = new Set(["threadInsert", "magnetPocket"]);

/**
 * The sections and their shapes, in the order they are listed. A shape belongs to one section only; words that would
 * put it into another one too (a tube is also a washer) are search words, not a second place. A shape of the library
 * that no section names lands in "other", at the end, so a new shape is never missing from the library.
 */
export const SHAPE_LIBRARY_SECTIONS: readonly { id: Exclude<ShapeLibrarySectionId, "other">; shapes: readonly string[] }[] = [
  { id: "basic", shapes: ["box", "roundedBox", "cylinder", "shapedCylinder", "slot", "ellipse", "polygon", "wedge", "cove", "profileBar", "sphere", "cone", "curvedCone", "pyramid", "trapezohedron", "gemstone", "roof", "round-roof", "half-sphere", "paraboloid", "head", "egg", "torus", "sector", "arrow"] },
  { id: "vessels", shapes: ["loft", "tube", "bentTube", "vase", "planter", "lampshade"] },
  { id: "holes", shapes: ["counterbore", "countersink", "teardrop", "port", "keyhole", "threadInsert", "magnetPocket"] },
  { id: "connections", shapes: ["thread", "washer", "finishingWasher", "turningKnob", "hinge", "foldingHandle", "dovetail", "pipeClamp"] },
  { id: "enclosure", shapes: ["screwBoss", "snapFit", "latch", "rib"] },
  { id: "mechanics", shapes: ["spring", "gear", "wormGearSet", "hirth", "pulley", "ropePulley", "bearing", "stepperMotor"] },
  { id: "systems", shapes: ["gridfinity", "toolInsert", "sbcBoard", "fan", "vesaPlate75", "energyChain", "marbleTrack"] },
  // The hook, the box, the cup and the board for pegboards with 5 × 15 mm slots, the slot back with its peg for walls
  // on a 25 mm grid, openGrid's board, snap and connector, and the T-Clip with its seat: one kind (`skadis`), one section.
  { id: "wallSystem", shapes: ["skadis", "skadisBin", "skadisCup", "skadisBoard", "skadisRail", "skadisRailPeg", "skadisOpenGrid", "skadisOpenGridSnap", "skadisOpenGridConnector", "skadisTClip", "skadisTClipSeat", "skadisJoiner", "skadisEdgeJoiner", "skadisSnapPeg", "frenchCleat", "shelfConnector"] },
  { id: "lettering", shapes: ["text", "braille", "nameTag", "iconTag", "qrCode"] },
  { id: "decorative", shapes: ["star", "heart", "crescent", "knurl", "patties", "pictureFrame"] },
  { id: "helpers", shapes: ["ruler"] },
  { id: "architecture", shapes: ["archPart-cottage", "archPart-brick", "archPart-victorian", "archPart-industrial", "archPart-western", "archPart-gothic", "archPart-signs", "archPart", "archPart-roof", "houseRoof", "corrugatedSheet", "windowFrame", "cagedLadder", "entryStairs", "gratingPlatform"] },
  // Building bricks (brick.ts): one kind, an entry per type in a common size; flat ones first, then bricks, slopes, round ones and the rest.
  { id: "bricks", shapes: ["brick-plate", "brick-tile", "brick-jumper", "brick-corner", "brick-baseplate", "brick", "brick-slope", "brick-slopeFlat", "brick-slopeSteep", "brick-slopeInverted", "brick-ridge", "brick-round", "brick-roundPlate", "brick-cone", "brick-arch", "brick-steps", "brick-gutter", "brick-figure", "brick-movingFigure", "brick-pinHole", "brick-large", "brick-mini"] },
  // The parts that go with them: windows, doors and fences, and gears and wheels that turn on an axle of one's own, with
  // the plate with an axle hole straight down.
  { id: "bricksBuild", shapes: ["brick-window", "brick-windowWide", "brick-door", "brick-fence"] },
  { id: "bricksMotion", shapes: ["brick-gear", "brick-gearMedium", "brick-gearLarge", "brick-wheel", "brick-axleHole"] },
  { id: "bricksHinge", shapes: ["brick-hinge", "brick-hingeWide"] },
  // What makes a shape of one's own fit on bricks, or take bricks on top (Discussion #1865).
  { id: "bricksAdapter", shapes: ["brick-studHoles", "brick-undersideHole", "brick-looseStuds"] },
];

export const SHAPE_LIBRARY_SECTION_LABELS: Record<ShapeLibrarySectionId, MessageKey> = {
  basic: "library.section.basic",
  vessels: "library.section.vessels",
  holes: "library.section.holes",
  connections: "library.section.connections",
  enclosure: "library.section.enclosure",
  mechanics: "library.section.mechanics",
  systems: "library.section.systems",
  wallSystem: "library.section.wallSystem",
  lettering: "library.section.lettering",
  decorative: "library.section.decorative",
  helpers: "library.section.helpers",
  architecture: "library.section.architecture",
  bricks: "library.section.bricks",
  bricksBuild: "library.section.bricksBuild",
  bricksMotion: "library.section.bricksMotion",
  bricksHinge: "library.section.bricksHinge",
  bricksAdapter: "library.section.bricksAdapter",
  other: "library.section.other",
};

export type LibraryShape = { id: string; name: string };
export type ShapeLibrarySection<T extends LibraryShape> = { id: ShapeLibrarySectionId; shapes: T[] };

/** The shapes in their sections, in the sections' order; sections without a shape are left out. */
export function shapeLibrarySections<T extends LibraryShape>(shapes: readonly T[]): ShapeLibrarySection<T>[] {
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const placed = new Set<string>();
  const sections: ShapeLibrarySection<T>[] = [];
  for (const section of SHAPE_LIBRARY_SECTIONS) {
    const found = section.shapes.flatMap((id) => {
      const shape = byId.get(id);
      if (!shape || placed.has(id)) return [];
      placed.add(id);
      return [shape];
    });
    if (found.length > 0) sections.push({ id: section.id, shapes: found });
  }
  const rest = shapes.filter((shape) => !placed.has(shape.id));
  if (rest.length > 0) sections.push({ id: "other", shapes: rest });
  return sections;
}

/** A section while searching: the shapes that match, and how many it holds in all. */
export type ShapeLibraryMatch<T extends LibraryShape> = ShapeLibrarySection<T> & { total: number };

/**
 * The sections with the shapes that match the search, in the library's order; sections without a match are left out.
 * A shape is found by its name in the current language (`label`), its English name, its id and the words of the command
 * search (Ctrl+K: "USB" finds the port opening, "pipe" the cylinder and the tube). Not by the name of its section: "Rohr"
 * would bring the vase along with the tubes, only because its German section is called "Gefäße, Rohre & Übergänge".
 */
export function searchShapeLibrary<T extends LibraryShape>(
  sections: readonly ShapeLibrarySection<T>[],
  query: string,
  label: (shape: T) => string,
): ShapeLibraryMatch<T>[] {
  const entries = sections.flatMap((section) => section.shapes.map((shape) => ({
    shape,
    label: label(shape),
    group: "",
    keywords: [shape.id, shape.name, ...(SHAPE_KEYWORDS[shape.id] ?? [])],
  })));
  const found = new Set(searchCommands(entries, query).map((entry) => entry.shape.id));
  return sections
    .map((section) => ({ id: section.id, shapes: section.shapes.filter((shape) => found.has(shape.id)), total: section.shapes.length }))
    .filter((section) => section.shapes.length > 0);
}

/** How many shapes "Recently used" shows: one row of the library. */
export const RECENT_SHAPE_LIMIT = 4;
export const RECENT_SHAPES_STORAGE_KEY = "layerling.editor.recentShapes";
/** Sent on the window when a shape was put in, so an open (pinned) library shows it at once. */
export const RECENT_SHAPES_EVENT = "layerling:recent-shapes";
/** Prefix for custom shapes in "Recently used" (Discussion #2664), so their ids cannot clash with library ids. */
export const RECENT_CUSTOM_SHAPE_PREFIX = "custom:";

export function customRecentShapeKey(id: string): string {
  return `${RECENT_CUSTOM_SHAPE_PREFIX}${id}`;
}

/** Returns the custom shape id if `entry` is a custom recent-shape key, or null for a library shape id. */
export function customRecentShapeId(entry: string): string | null {
  if (!entry.startsWith(RECENT_CUSTOM_SHAPE_PREFIX)) return null;
  const id = entry.slice(RECENT_CUSTOM_SHAPE_PREFIX.length);
  return id.length > 0 ? id : null;
}

/** Normalises a stored list of recent shape keys: keeps custom keys as-is, maps old library ids, dedupes and trims. */
export function normalizeRecentShapes(stored: unknown, limit = RECENT_SHAPE_LIMIT): string[] {
  if (!Array.isArray(stored)) return [];
  const normalized: string[] = [];
  for (const entry of stored) {
    if (typeof entry !== "string" || entry.length === 0) continue;
    let key: string;
    if (entry.startsWith(RECENT_CUSTOM_SHAPE_PREFIX)) {
      if (customRecentShapeId(entry) === null) continue;
      key = entry;
    } else {
      key = mergedLibraryId(entry);
    }
    if (!normalized.includes(key)) normalized.push(key);
    if (normalized.length >= limit) break;
  }
  return normalized;
}

export type ResolvedRecentShape<T extends LibraryShape, C extends { id: string }> =
  | { kind: "library"; key: string; shape: T }
  | { kind: "custom"; key: string; shape: C };

/** Resolves stored recent entries against the library and available custom shapes, silently dropping unknown or deleted ones. */
export function resolveRecentShapes<T extends LibraryShape, C extends { id: string }>(
  recentIds: readonly string[],
  libraryShapes: readonly T[],
  customShapes: readonly C[] = [],
): ResolvedRecentShape<T, C>[] {
  const libraryById = new Map(libraryShapes.map((shape) => [shape.id, shape]));
  const customById = new Map(customShapes.map((shape) => [shape.id, shape]));
  const result: ResolvedRecentShape<T, C>[] = [];
  for (const entry of recentIds) {
    const customId = customRecentShapeId(entry);
    if (customId !== null) {
      const shape = customById.get(customId);
      if (shape) result.push({ kind: "custom", key: entry, shape });
    } else {
      const shape = libraryById.get(entry);
      if (shape) result.push({ kind: "library", key: entry, shape });
    }
  }
  return result;
}

/** The recently used shapes after `id` was put in: newest first, each once, at most RECENT_SHAPE_LIMIT. */
export function rememberRecentShape(recent: readonly string[], id: string, limit = RECENT_SHAPE_LIMIT): string[] {
  return [id, ...recent.filter((entry) => entry !== id)].slice(0, limit);
}

/** The recently used shapes kept in the browser; none when there are none or the storage is blocked. */
export function readRecentShapes(): string[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(RECENT_SHAPES_STORAGE_KEY) ?? "[]") as unknown;
    return normalizeRecentShapes(stored, RECENT_SHAPE_LIMIT);
  } catch {
    return [];
  }
}

/** Keeps a shape put in from the library as the most recent one, and tells an open library. */
export function storeRecentShape(id: string) {
  if (typeof window === "undefined") return;
  const next = rememberRecentShape(readRecentShapes(), id);
  try {
    window.localStorage.setItem(RECENT_SHAPES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Blocked storage: the open library still shows it until it closes.
  }
  window.dispatchEvent(new CustomEvent<string[]>(RECENT_SHAPES_EVENT, { detail: next }));
}

export const FAVORITE_SHAPE_PREFIX = "shape-";

/**
 * Resolves the library shapes among `favoriteIds` (`shape-<id>`), keeping the favorites bar's order,
 * mapping merged library ids, deduplicating and silently dropping non-shape tools and unknown ids (Discussion #2809).
 */
export function resolveFavoriteShapes<T extends LibraryShape>(
  favoriteIds: readonly string[],
  libraryShapes: readonly T[],
): T[] {
  const byId = new Map(libraryShapes.map((shape) => [shape.id, shape]));
  const seen = new Set<string>();
  const result: T[] = [];
  for (const entry of favoriteIds) {
    if (!entry.startsWith(FAVORITE_SHAPE_PREFIX)) continue;
    const bare = mergedLibraryId(entry.slice(FAVORITE_SHAPE_PREFIX.length));
    if (LIBRARY_TOOL_IDS.has(bare) || seen.has(bare)) continue;
    const shape = byId.get(bare);
    if (!shape) continue;
    seen.add(bare);
    result.push(shape);
  }
  return result;
}

const EXTRA_PANEL_SECTION_IDS: ReadonlySet<string> = new Set<ShapeLibraryExtraSectionId>(["custom", "recent", "favorites"]);
const EXTRA_FOLDABLE_SECTION_IDS: ReadonlySet<string> = new Set<"recent" | "favorites">(["recent", "favorites"]);

function isPanelSectionId(id: unknown): id is ShapeLibraryPanelSectionId {
  return typeof id === "string" && (id in SHAPE_LIBRARY_SECTION_LABELS || EXTRA_PANEL_SECTION_IDS.has(id));
}

function isFoldableSectionId(id: unknown): id is ShapeLibraryFoldableSectionId {
  return typeof id === "string" && (id in SHAPE_LIBRARY_SECTION_LABELS || EXTRA_FOLDABLE_SECTION_IDS.has(id));
}

export const MY_SHAPES_COLLAPSED_STORAGE_KEY = "layerling.myShapesCollapsed";
/** Sent on the window when Custom shapes is folded or opened, so ShapeLibraryList and MyShapesSection stay in sync (Discussion #2809). */
export const MY_SHAPES_COLLAPSED_EVENT = "layerling:my-shapes-collapsed";

/** Whether the user folded Custom shapes by hand: true/false once toggled, null if never toggled. */
export function readMyShapesCollapsed(): boolean | null {
  try {
    const stored = window.localStorage.getItem(MY_SHAPES_COLLAPSED_STORAGE_KEY);
    return stored === "true" ? true : stored === "false" ? false : null;
  } catch {
    return null;
  }
}

/** Keeps whether Custom shapes was folded by hand and notifies an open library. */
export function storeMyShapesCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(MY_SHAPES_COLLAPSED_STORAGE_KEY, String(collapsed));
  } catch {
    // Blocked storage: the choice holds until the menu closes.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<boolean>(MY_SHAPES_COLLAPSED_EVENT, { detail: collapsed }));
  }
}

export const CLOSED_SECTIONS_STORAGE_KEY = "layerling.editor.shapeSectionsClosed";

/** The sections folded by hand; all are open the first time. */
export function readClosedSections(): ShapeLibraryFoldableSectionId[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(CLOSED_SECTIONS_STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(stored) ? stored.filter(isFoldableSectionId) : [];
  } catch {
    return [];
  }
}

export function storeClosedSections(closed: readonly ShapeLibraryFoldableSectionId[]) {
  try {
    window.localStorage.setItem(CLOSED_SECTIONS_STORAGE_KEY, JSON.stringify(closed));
  } catch {
    // Blocked storage: the sections stay as they are until the library closes.
  }
}

export const HIDDEN_SECTIONS_STORAGE_KEY = "layerling.editor.shapeSectionsHidden";

/** The sections hidden by hand (Discussion #2743, #2809); all show the first time. The search still finds their shapes. */
export function readHiddenSections(): ShapeLibraryPanelSectionId[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(HIDDEN_SECTIONS_STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(stored) ? stored.filter(isPanelSectionId) : [];
  } catch {
    return [];
  }
}

export function storeHiddenSections(hidden: readonly ShapeLibraryPanelSectionId[]) {
  try {
    window.localStorage.setItem(HIDDEN_SECTIONS_STORAGE_KEY, JSON.stringify(hidden));
  } catch {
    // Blocked storage: the sections stay hidden until the library closes.
  }
}
