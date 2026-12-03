/**
 * What the title block of a 2D drawing says besides the design's name (forum, Lofo): the drawing number and
 * the revision belong to the design, so they are kept per design, beside it in the browser and in a `.lyl`
 * file, like its saved views; who drew it is the person at this browser, so the name is kept once for all
 * designs. None of it is in the undo history, and the date is always the day of the export.
 */
export type DesignDrawingInfo = { number: string; revision: string; dimensions?: DrawingDimension[] };
export type DrawingInfo = DesignDrawingInfo & { drawnBy: string };

/**
 * A dimension picked by hand in the 2D tab (forum, Lofo 628562), on one view: F front, T top, R right side.
 * Points are in mm from the lower-left corner of the view's overall size, y up - the frame the bore table
 * uses. `horizontal` and `vertical` measure along the sheet's axes, `aligned` straight from a to b; `at` is
 * where the dimension line lies: its y (horizontal), its x (vertical), or its distance beside a-b, to the left
 * looking from a to b (aligned). `diameter` names the bore whose centre is a; b is where its label sits, and `at`
 * its diameter, to tell bores round one centre apart (0, as saved before, is the first of them).
 * The drawing keeps a dimension only while both points still lie on a corner, edge end or bore of the view.
 */
export type DrawingDimensionKind = "horizontal" | "vertical" | "aligned" | "diameter";
export type DrawingDimension = { view: "F" | "T" | "R"; kind: DrawingDimensionKind; a: [number, number]; b: [number, number]; at: number };
/** The most dimensions a design keeps. */
export const MAX_DRAWING_DIMENSIONS = 200;
const DIMENSION_KINDS: readonly DrawingDimensionKind[] = ["horizontal", "vertical", "aligned", "diameter"];
const DIMENSION_LIMIT = 100_000;

function dimensionPoint(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [x, y] = value;
  return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= DIMENSION_LIMIT && Math.abs(y) <= DIMENSION_LIMIT ? [x, y] : null;
}

/** The dimensions read from storage, a file or the MCP tool: well-formed ones only, at most MAX_DRAWING_DIMENSIONS. */
export function normalizeDrawingDimensions(value: unknown): DrawingDimension[] {
  if (!Array.isArray(value)) return [];
  const kept: DrawingDimension[] = [];
  for (const entry of value) {
    if (kept.length >= MAX_DRAWING_DIMENSIONS) break;
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    const view = raw.view === "F" || raw.view === "T" || raw.view === "R" ? raw.view : null;
    const kind = DIMENSION_KINDS.find((candidate) => candidate === raw.kind);
    const a = dimensionPoint(raw.a), b = dimensionPoint(raw.b);
    const at = typeof raw.at === "number" && Number.isFinite(raw.at) && Math.abs(raw.at) <= DIMENSION_LIMIT ? raw.at : kind === "diameter" ? 0 : null;
    if (!view || !kind || !a || !b || at === null) continue;
    kept.push({ view, kind, a, b, at });
  }
  return kept;
}

/** The longest text a field takes; the title block shrinks longer text to fit its cell. */
export const DRAWING_INFO_MAX_LENGTH = 40;

const DESIGN_DRAWING_INFO_STORAGE_PREFIX = "layerling.drawingInfo.";
const DRAWN_BY_STORAGE_KEY = "layerling.drawing.drawnBy";

/** One field as typed: one line, trimmed, at most DRAWING_INFO_MAX_LENGTH characters. */
export function drawingInfoText(value: unknown): string {
  if (typeof value !== "string") return "";
  return Array.from(value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()).slice(0, DRAWING_INFO_MAX_LENGTH).join("").trim();
}

/** The number, revision and dimensions read from storage or a file, or null when all are empty. */
export function normalizeDesignDrawingInfo(value: unknown): DesignDrawingInfo | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const dimensions = normalizeDrawingDimensions(raw.dimensions);
  const info: DesignDrawingInfo = { number: drawingInfoText(raw.number), revision: drawingInfoText(raw.revision), ...(dimensions.length ? { dimensions } : {}) };
  return info.number || info.revision || dimensions.length ? info : null;
}

export function readDesignDrawingInfo(projectId: string | null | undefined): DesignDrawingInfo {
  const empty = { number: "", revision: "" };
  if (!projectId) return empty;
  try {
    const stored = window.localStorage.getItem(DESIGN_DRAWING_INFO_STORAGE_PREFIX + projectId);
    return (stored ? normalizeDesignDrawingInfo(JSON.parse(stored)) : null) ?? empty;
  } catch {
    return empty;
  }
}

export function writeDesignDrawingInfo(projectId: string | null | undefined, info: DesignDrawingInfo | null) {
  if (!projectId) return;
  try {
    const kept = normalizeDesignDrawingInfo(info);
    if (kept) window.localStorage.setItem(DESIGN_DRAWING_INFO_STORAGE_PREFIX + projectId, JSON.stringify(kept));
    else window.localStorage.removeItem(DESIGN_DRAWING_INFO_STORAGE_PREFIX + projectId);
  } catch {
    // Without storage the fields last until the design is left.
  }
}

export function readDrawnBy(): string {
  if (typeof window === "undefined") return "";
  try {
    return drawingInfoText(window.localStorage.getItem(DRAWN_BY_STORAGE_KEY));
  } catch {
    return "";
  }
}

export function writeDrawnBy(name: string) {
  try {
    const kept = drawingInfoText(name);
    if (kept) window.localStorage.setItem(DRAWN_BY_STORAGE_KEY, kept);
    else window.localStorage.removeItem(DRAWN_BY_STORAGE_KEY);
  } catch {
    // Without storage the name has to be typed again next time.
  }
}

/** The number, revision, name and dimensions a drawing of this design gets now: what is kept, with any field given overriding it. */
export function drawingInfoFor(projectId: string | null | undefined, given: Partial<DrawingInfo> = {}): DrawingInfo {
  const kept = readDesignDrawingInfo(projectId);
  return {
    number: given.number !== undefined ? drawingInfoText(given.number) : kept.number,
    revision: given.revision !== undefined ? drawingInfoText(given.revision) : kept.revision,
    drawnBy: given.drawnBy !== undefined ? drawingInfoText(given.drawnBy) : readDrawnBy(),
    dimensions: given.dimensions !== undefined ? normalizeDrawingDimensions(given.dimensions) : kept.dimensions ?? [],
  };
}

/**
 * The paper the printer takes - A4 or A3, or Letter or Tabloid in the USA and Canada: the PDF
 * drawing is laid out on pages of it, still 1:1.
 */
export type DrawingPrintPaper = "A4" | "A3" | "Letter" | "Tabloid";
export const DRAWING_PRINT_PAPERS: readonly DrawingPrintPaper[] = ["A4", "A3", "Letter", "Tabloid"];

/** A paper name as the window, the MCP tool or the browser's storage hand it in; anything else is A4. */
export function drawingPrintPaper(value: unknown): DrawingPrintPaper {
  return DRAWING_PRINT_PAPERS.find((paper) => paper === value) ?? "A4";
}
const PRINT_PAPER_STORAGE_KEY = "layerling.drawingPrintPaper";

export function readDrawingPrintPaper(): DrawingPrintPaper {
  if (typeof window === "undefined") return "A4";
  try {
    return drawingPrintPaper(window.localStorage.getItem(PRINT_PAPER_STORAGE_KEY));
  } catch {
    return "A4";
  }
}

export function writeDrawingPrintPaper(paper: DrawingPrintPaper) {
  try {
    window.localStorage.setItem(PRINT_PAPER_STORAGE_KEY, paper);
  } catch {
    // Without storage the paper is chosen again next time.
  }
}
