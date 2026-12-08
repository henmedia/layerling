/**
 * The window frame (Discussion #2490): a flat frame for model buildings, its openings all of one size in columns and
 * rows, with a border round them and dividers between them, each of an exact width in millimetres.
 *
 * The frame lies on its back as it is printed: its box is the frame itself, the width across (x), the window's height
 * along the depth (z, the window's top towards -z) and the frame's thickness up (y). The border and the dividers keep
 * their width when the box is drawn larger or smaller; the openings share what is left between them. When the numbers
 * leave no room for the openings, the frame is built as a closed plate and the panel says so.
 */

export const DEFAULT_WINDOW_FRAME_COLUMNS = 3;
export const DEFAULT_WINDOW_FRAME_ROWS = 1;
export const DEFAULT_WINDOW_FRAME_BORDER = 1;
export const DEFAULT_WINDOW_FRAME_DIVIDER = 0.8;
/** The N-scale office window of the discussion: 18 x 8 mm, 1.2 mm thick. */
export const DEFAULT_WINDOW_FRAME_SIZE = { width: 18, depth: 8, height: 1.2 } as const;

export const WINDOW_FRAME_MAX_CELLS = 30;
export const WINDOW_FRAME_MIN_BAR = 0.1;
export const WINDOW_FRAME_MAX_BAR = 100;
/** An opening narrower than this is no opening: the frame is built closed and the panel warns. */
export const WINDOW_FRAME_MIN_OPENING = 0.2;
/** A border or divider thinner than one line of a 0.4 mm nozzle does not print well: the panel warns. */
export const WINDOW_FRAME_THIN_BAR = 0.4;

export type WindowFrameFields = {
  windowFrameColumns?: number;
  windowFrameRows?: number;
  windowFrameBorder?: number;
  windowFrameDivider?: number;
};

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** How many openings side by side (or one above the other): a whole number from 1 to 30. */
export function normalizeWindowFrameCount(value: unknown, fallback: number) {
  if (!finite(value)) return fallback;
  return Math.min(WINDOW_FRAME_MAX_CELLS, Math.max(1, Math.round(value)));
}

/** The width of the border or of a divider, in mm, from 0.1 to 100. */
export function normalizeWindowFrameBar(value: unknown, fallback: number) {
  if (!finite(value)) return fallback;
  return Math.min(WINDOW_FRAME_MAX_BAR, Math.max(WINDOW_FRAME_MIN_BAR, value));
}

export function windowFrameSettings(shape: WindowFrameFields) {
  return {
    columns: normalizeWindowFrameCount(shape.windowFrameColumns, DEFAULT_WINDOW_FRAME_COLUMNS),
    rows: normalizeWindowFrameCount(shape.windowFrameRows, DEFAULT_WINDOW_FRAME_ROWS),
    border: normalizeWindowFrameBar(shape.windowFrameBorder, DEFAULT_WINDOW_FRAME_BORDER),
    divider: normalizeWindowFrameBar(shape.windowFrameDivider, DEFAULT_WINDOW_FRAME_DIVIDER),
  };
}

/** One opening in the frame's own plane: x across, z along the window's height (-z its top). */
export type WindowFrameOpening = { x0: number; x1: number; z0: number; z1: number };

export type WindowFrameLayout = ReturnType<typeof windowFrameSettings> & {
  width: number;
  depth: number;
  /** The clear size of each opening, in mm (what is left between border and dividers; at most 0 when nothing is left). */
  openingWidth: number;
  openingHeight: number;
  /** Whether the openings have room; without it the frame is a closed plate. */
  fits: boolean;
  /** The most openings that fit side by side and one above the other with these widths. */
  maxColumns: number;
  maxRows: number;
  /** A border or divider (only where there is one) thinner than a nozzle line. */
  thin: boolean;
  openings: WindowFrameOpening[];
};

/** The openings of a frame of this outside width and height, and whether they fit. */
export function windowFrameLayout(width: number, depth: number, shape: WindowFrameFields): WindowFrameLayout {
  const settings = windowFrameSettings(shape);
  const { columns, rows, border, divider } = settings;
  const safeWidth = Math.max(0.001, finite(width) ? width : 0);
  const safeDepth = Math.max(0.001, finite(depth) ? depth : 0);
  const openingWidth = (safeWidth - 2 * border - (columns - 1) * divider) / columns;
  const openingHeight = (safeDepth - 2 * border - (rows - 1) * divider) / rows;
  const fits = openingWidth >= WINDOW_FRAME_MIN_OPENING - 1e-9 && openingHeight >= WINDOW_FRAME_MIN_OPENING - 1e-9;
  const most = (outside: number) => Math.max(0, Math.min(WINDOW_FRAME_MAX_CELLS, Math.floor((outside - 2 * border + divider + 1e-9) / (WINDOW_FRAME_MIN_OPENING + divider))));
  const thin = border < WINDOW_FRAME_THIN_BAR - 1e-9 || (columns * rows > 1 && divider < WINDOW_FRAME_THIN_BAR - 1e-9);
  const openings: WindowFrameOpening[] = [];
  if (fits) {
    const left = -safeWidth / 2 + border;
    const top = -safeDepth / 2 + border;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const x0 = left + column * (openingWidth + divider);
        const z0 = top + row * (openingHeight + divider);
        openings.push({ x0, x1: x0 + openingWidth, z0, z1: z0 + openingHeight });
      }
    }
  }
  return { ...settings, width: safeWidth, depth: safeDepth, openingWidth, openingHeight, fits, maxColumns: most(safeWidth), maxRows: most(safeDepth), thin, openings };
}

/**
 * The frame's outline for the exact CAD body: the outside counter-clockwise, then each opening clockwise, as points
 * (x, z) of the frame's plane.
 */
export function windowFrameOutline(width: number, depth: number, shape: WindowFrameFields) {
  const layout = windowFrameLayout(width, depth, shape);
  const hw = layout.width / 2;
  const hd = layout.depth / 2;
  const outer = [{ x: -hw, z: -hd }, { x: hw, z: -hd }, { x: hw, z: hd }, { x: -hw, z: hd }];
  const holes = layout.openings.map(({ x0, x1, z0, z1 }) => [{ x: x0, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }]);
  return { outer, holes };
}
