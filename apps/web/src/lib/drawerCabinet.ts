import type { DrawerCabinetHandle, DrawerCabinetPart, DrawerCabinetSettings } from "@/types/layerling";

export type { DrawerCabinetHandle, DrawerCabinetPart, DrawerCabinetSettings };

/*
 * The drawer cabinet (Discussion #3322): a small cabinet for screws and electronic parts whose walls are printed flat
 * and slotted together, and the drawers that fit it. Seen from the front, each letter a panel of its own:
 *
 *    TTTTTTTTTTTTTT      T  top and base are the same part, S the two sides too
 *     S   d   d  S       d  dividers and h shelves cross by half laps: the divider is slotted from the front, the shelf
 *     Shhhdhhhdhh S         from the back, so the edge a drawer rests on is whole
 *     S   d   d  S       the back stands behind them in a groove round the sides and the base
 *    TTTTTTTTTTTTTT
 *
 * - The sides have a tongue along their top and bottom edge, as thick as half the wall at its root and the whole wall
 *   at its tip, which sits in an undercut groove of the base and the top: a side can neither be lifted off nor pushed out.
 * - Every groove stops before the front edge and is open behind. The sides go onto the base from behind, then the shelves
 *   and dividers, put together, between them, the back from above, and at last the top over all of it from the front.
 *   In front the end of its groove holds a shelf, behind the back does, so nothing can come out with a drawer.
 * - All panels lie flat with their grooves up, every undercut at 45 degrees, so nothing needs supports. A drawer is
 *   printed standing on its floor.
 *
 * A panel is made of boxes and wedges, its grooves are boxes and wedges as holes, so each is an exact body. In mm.
 */

export const DRAWER_CABINET_PARTS: readonly DrawerCabinetPart[] = ["all", "walls", "drawer", "assembled"];
export const DRAWER_CABINET_HANDLES: readonly DrawerCabinetHandle[] = ["pull", "notch", "none"];

export const DRAWER_CABINET_DEFAULTS: DrawerCabinetSettings = {
  part: "all",
  handle: "pull",
  width: 160,
  height: 120,
  depth: 100,
  columns: 3,
  rows: 3,
  wall: 4,
  divider: 2,
  play: 0.2,
  gap: 0.5,
  drawerWall: 1.2,
};

export type DrawerCabinetNumber = Exclude<keyof DrawerCabinetSettings, "part" | "handle">;

export const DRAWER_CABINET_LIMITS = {
  width: { min: 60, max: 600 },
  height: { min: 40, max: 600 },
  depth: { min: 40, max: 400 },
  columns: { min: 1, max: 12 },
  rows: { min: 1, max: 12 },
  wall: { min: 3, max: 8 },
  divider: { min: 1.2, max: 5 },
  play: { min: 0, max: 0.5 },
  gap: { min: 0.2, max: 2 },
  drawerWall: { min: 0.8, max: 3 },
} as const satisfies Record<DrawerCabinetNumber, { min: number; max: number }>;

/** The smallest compartment, in mm: below it no finger gets into a drawer. */
export const DRAWER_CABINET_MIN_CELL = { width: 20, height: 15 } as const;
/** How far before the front edge every groove stops, in mm. */
export const DRAWER_CABINET_STOP = 3;
/** The gap between the parts as they lie on the plate, in mm. */
export const DRAWER_CABINET_PART_GAP = 5;
/** How far a wedge reaches into the box beside it, and a groove out of its panel, so that they meet without a seam. */
const OVERLAP = 0.5;
/** The thickness of the pull above its slope, in mm. */
const PULL_LIP = 2;

const hundredth = (value: number) => Math.round(value * 100) / 100;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The room between the sides, and between the base and the top. */
function innerSize({ width, height, wall }: Pick<DrawerCabinetSettings, "width" | "height" | "wall">) {
  // The base and the top reach past each side by half a wall: that lip closes the groove for the side's tongue.
  return { width: width - 3 * wall, height: height - 2 * wall };
}

/** How many compartments of the smallest size fit side by side. */
export function drawerCabinetMaxColumns(settings: Pick<DrawerCabinetSettings, "width" | "height" | "wall" | "divider">) {
  const fit = Math.floor((innerSize(settings).width + settings.divider) / (DRAWER_CABINET_MIN_CELL.width + settings.divider) + 1e-9);
  return clamp(fit, DRAWER_CABINET_LIMITS.columns.min, DRAWER_CABINET_LIMITS.columns.max);
}

/** How many compartments of the smallest size fit above each other. */
export function drawerCabinetMaxRows(settings: Pick<DrawerCabinetSettings, "width" | "height" | "wall" | "divider">) {
  const fit = Math.floor((innerSize(settings).height + settings.divider) / (DRAWER_CABINET_MIN_CELL.height + settings.divider) + 1e-9);
  return clamp(fit, DRAWER_CABINET_LIMITS.rows.min, DRAWER_CABINET_LIMITS.rows.max);
}

/**
 * The settings with every value held within its limits, a value that is no number taking the default's, and no more
 * compartments than fit. Null for no object.
 */
export function normalizeDrawerCabinetSettings(value?: Partial<Record<keyof DrawerCabinetSettings, unknown>> | null): DrawerCabinetSettings | null {
  if (!value || typeof value !== "object") return null;
  const number = (key: DrawerCabinetNumber) => {
    const raw = value[key];
    const parsed = typeof raw === "string" && raw.trim() ? Number(raw.replace(",", ".")) : typeof raw === "number" ? raw : NaN;
    const limits = DRAWER_CABINET_LIMITS[key];
    return clamp(Number.isFinite(parsed) ? parsed : DRAWER_CABINET_DEFAULTS[key], limits.min, limits.max);
  };
  const part = DRAWER_CABINET_PARTS.includes(value.part as DrawerCabinetPart) ? (value.part as DrawerCabinetPart) : DRAWER_CABINET_DEFAULTS.part;
  const handle = DRAWER_CABINET_HANDLES.includes(value.handle as DrawerCabinetHandle) ? (value.handle as DrawerCabinetHandle) : DRAWER_CABINET_DEFAULTS.handle;
  const size = { width: number("width"), height: number("height"), depth: number("depth"), wall: number("wall"), divider: number("divider") };
  return {
    part,
    handle,
    ...size,
    columns: Math.min(Math.round(number("columns")), drawerCabinetMaxColumns(size)),
    rows: Math.min(Math.round(number("rows")), drawerCabinetMaxRows(size)),
    play: number("play"),
    gap: number("gap"),
    drawerWall: number("drawerWall"),
  };
}

/** The measures that follow from the settings. */
export function drawerCabinetMeasures(settings: DrawerCabinetSettings) {
  const { depth, columns, rows, wall, divider, play, gap, drawerWall } = settings;
  const inner = innerSize(settings);
  /** How deep a tongue or an edge sits in its groove; the groove is deeper by the play. */
  const seat = wall / 2;
  /** What stands behind the back's groove. */
  const rim = Math.max(2, wall / 2);
  /** Shelves and dividers, from the front edge to the groove for the back. */
  const shelfDepth = depth - rim - divider - 2 * play;
  const cell = { width: (inner.width - (columns - 1) * divider) / columns, height: (inner.height - (rows - 1) * divider) / rows };
  const drawer = { width: cell.width - 2 * gap, height: cell.height - 2 * gap, depth: shelfDepth - gap };
  const room = { width: drawer.width - 2 * drawerWall, height: drawer.height - drawerWall, depth: drawer.depth - 2 * drawerWall };
  return { inner, seat, rim, shelfDepth, cell, drawer, room };
}

/** A box or a wedge of a part. A wedge is a right triangle along its length, its upright side to where `faces` looks. */
export type DrawerCabinetPiece = {
  kind: "box" | "wedge";
  hole: boolean;
  /** Its middle on the plate and its bottom. */
  x: number;
  z: number;
  elevation: number;
  /** Its box as it lies in the part: along x, along z and up. */
  width: number;
  depth: number;
  height: number;
  faces?: "+x" | "-x" | "-z";
  /** A wedge with its flat side up. */
  hanging?: boolean;
};

export type DrawerCabinetPartName = "Top or base" | "Side" | "Back" | "Shelf" | "Divider" | "Drawer";

/** One printed part, lying as it is printed, its pieces about the middle of the part's own footprint. */
export type DrawerCabinetBody = {
  name: DrawerCabinetPartName;
  pieces: DrawerCabinetPiece[];
  width: number;
  depth: number;
  height: number;
};

/** Where a part stands: the middle of its box, and how it is turned about it, in degrees. */
export type DrawerCabinetPlace = { body: number; x: number; y: number; z: number; rotationX: number; rotationZ: number };

export type DrawerCabinetPlan = {
  settings: DrawerCabinetSettings;
  /** The different parts. */
  bodies: DrawerCabinetBody[];
  /** Every part that is made, one entry for each copy. */
  places: DrawerCabinetPlace[];
  width: number;
  depth: number;
  height: number;
};

type Span = [number, number];

/** A box from its spans along x, z and up. */
function box(x: Span, z: Span, y: Span, hole = false): DrawerCabinetPiece {
  return { kind: "box", hole, x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, elevation: y[0], width: x[1] - x[0], depth: z[1] - z[0], height: y[1] - y[0] };
}

/** The pieces moved so that the middle of what is solid lies at 0, with its size. */
function body(name: DrawerCabinetPartName, pieces: DrawerCabinetPiece[]): DrawerCabinetBody {
  const solid = pieces.filter((piece) => !piece.hole);
  const span = (axis: "x" | "z", size: "width" | "depth"): Span => [
    Math.min(...solid.map((piece) => piece[axis] - piece[size] / 2)),
    Math.max(...solid.map((piece) => piece[axis] + piece[size] / 2)),
  ];
  const [x, z] = [span("x", "width"), span("z", "depth")];
  return {
    name,
    pieces: pieces.map((piece) => ({ ...piece, x: piece.x - (x[0] + x[1]) / 2, z: piece.z - (z[0] + z[1]) / 2 })),
    width: x[1] - x[0],
    depth: z[1] - z[0],
    height: Math.max(...solid.map((piece) => piece.elevation + piece.height)),
  };
}

/** The middles of the dividers (or shelves), from the middle of the room they part. */
function between(count: number, cell: number, divider: number) {
  return Array.from({ length: count - 1 }, (_, index) => (index + 1 - count / 2) * (cell + divider));
}

/** The base, and turned over the top: it is the same all round, so one part serves as both. */
function deckBody(settings: DrawerCabinetSettings): DrawerCabinetBody {
  const { width, depth, columns, wall, divider, play } = settings;
  const { seat, rim, cell, inner } = drawerCabinetMeasures(settings);
  const floor = wall - seat - play;
  const above = wall + 1;
  const [back, front] = [-depth / 2, depth / 2];
  const lengthwise: Span = [back - 1, front - DRAWER_CABINET_STOP];
  const pieces = [box([-width / 2, width / 2], [back, front], [0, wall])];
  for (const side of [-1, 1] as const) {
    // The outside of the side, from there inwards the tongue's straight root and then its slope.
    const outside = side * (width / 2 - wall / 2);
    const inwards = (from: number, to: number): Span => (side < 0 ? [outside + from, outside + to] : [outside - to, outside - from]);
    pieces.push(box(inwards(-play, seat + play), lengthwise, [floor, above], true));
    const run = seat + play + OVERLAP;
    const [from, to] = inwards(seat + play - OVERLAP, seat + play - OVERLAP + run);
    pieces.push({ ...box([from, to], lengthwise, [floor, floor + run], true), kind: "wedge", faces: side < 0 ? "-x" : "+x" });
  }
  for (const middle of between(columns, cell.width, divider)) {
    pieces.push(box([middle - divider / 2 - play, middle + divider / 2 + play], lengthwise, [floor, above], true));
  }
  pieces.push(box([-inner.width / 2, inner.width / 2], [back + rim, back + rim + divider + 2 * play], [floor, above], true));
  return body("Top or base", pieces);
}

/** A side, its height along x and its inside up; the same at both ends, so one part serves left and right. */
function sideBody(settings: DrawerCabinetSettings): DrawerCabinetBody {
  const { depth, rows, wall, divider, play } = settings;
  const { seat, rim, cell, inner } = drawerCabinetMeasures(settings);
  const floor = wall - seat - play;
  const above = wall + 1;
  const [back, front] = [-depth / 2, depth / 2];
  const edge = inner.height / 2;
  const pieces = [box([-edge, edge], [back, front], [0, wall])];
  const tongue: Span = [back, front - DRAWER_CABINET_STOP - play];
  for (const end of [-1, 1] as const) {
    const outwards = (from: number, to: number): Span => (end < 0 ? [-edge - to, -edge - from] : [edge + from, edge + to]);
    pieces.push(box(outwards(-OVERLAP, seat), tongue, [0, seat]));
    // Thicker towards the tip: the slope rises outwards, so it is printed without supports.
    pieces.push({ ...box(outwards(-OVERLAP, seat), tongue, [seat - OVERLAP, wall]), kind: "wedge", faces: end < 0 ? "-x" : "+x" });
  }
  for (const middle of between(rows, cell.height, divider)) {
    pieces.push(box([middle - divider / 2 - play, middle + divider / 2 + play], [back - 1, front - DRAWER_CABINET_STOP], [floor, above], true));
  }
  // Open at both ends, through the tongues too: the back is let in from above.
  pieces.push(box([-edge - seat - 1, edge + seat + 1], [back + rim, back + rim + divider + 2 * play], [floor, above], true));
  return body("Side", pieces);
}

/** The back, lying, its foot towards +z: it stands in the grooves of both sides and of the base. */
function backBody(settings: DrawerCabinetSettings): DrawerCabinetBody {
  const { divider, play } = settings;
  const { seat, inner } = drawerCabinetMeasures(settings);
  const half = inner.width / 2;
  return body("Back", [
    box([-half - seat, half + seat], [0, inner.height - play], [0, divider]),
    box([-half + play, half - play], [inner.height / 2, inner.height - play + seat], [0, divider]),
  ]);
}

/**
 * A shelf or a divider, lying, its front edge towards +z: as wide as the room in front, behind the grooves' ends wider
 * by what sits in them, with a slot for half the depth at every crossing.
 */
function crossingBody(name: "Shelf" | "Divider", settings: DrawerCabinetSettings, room: number, crossings: number[]): DrawerCabinetBody {
  const { divider, play } = settings;
  const { seat, shelfDepth } = drawerCabinetMeasures(settings);
  const slots = crossings.map((middle) => box(
    [middle - divider / 2 - play, middle + divider / 2 + play],
    name === "Shelf" ? [-1, shelfDepth / 2 + play / 2] : [shelfDepth / 2 - play / 2, shelfDepth + 1],
    [-1, divider + 1],
    true,
  ));
  return body(name, [
    box([-room / 2 + play, room / 2 - play], [0, shelfDepth], [0, divider]),
    box([-room / 2 - seat, room / 2 + seat], [0, shelfDepth - DRAWER_CABINET_STOP - play], [0, divider]),
    ...slots,
  ]);
}

/** How far the pull reaches out of a drawer this high: a slope of 45 degrees and a lip above it. */
function pullReach(drawerHeight: number) {
  return Math.min(10, drawerHeight - PULL_LIP - 1);
}

/** A drawer standing on its floor, its front towards +z. */
function drawerBody(settings: DrawerCabinetSettings): DrawerCabinetBody {
  const { drawerWall, handle } = settings;
  const { drawer, room } = drawerCabinetMeasures(settings);
  const [halfWidth, front] = [drawer.width / 2, drawer.depth];
  const pieces = [
    box([-halfWidth, halfWidth], [0, front], [0, drawer.height]),
    box([-room.width / 2, room.width / 2], [drawerWall, front - drawerWall], [drawerWall, drawer.height + 1], true),
  ];
  if (handle === "notch") {
    const half = Math.min(25, drawer.width / 2) / 2;
    pieces.push(box([-half, half], [front - drawerWall - 1, front + 1], [drawer.height - Math.min(10, room.height / 2), drawer.height + 1], true));
  }
  if (handle === "pull") {
    const half = Math.min(40, drawer.width / 2) / 2;
    const reach = pullReach(drawer.height);
    const under = drawer.height - PULL_LIP;
    pieces.push(box([-half, half], [front - OVERLAP, front + reach], [under, drawer.height]));
    pieces.push({ ...box([-half, half], [front - OVERLAP, front + reach], [under - reach - OVERLAP, under]), kind: "wedge", faces: "-z", hanging: true });
  }
  return body("Drawer", pieces);
}

/** How many of each part the whole cabinet takes. */
export function drawerCabinetCounts({ columns, rows }: Pick<DrawerCabinetSettings, "columns" | "rows">) {
  return { deck: 2, side: 2, back: 1, shelf: rows - 1, divider: columns - 1, drawer: rows * columns };
}

/** The parts beside each other on the plate, the deepest first, in rows about as long as the whole is deep. */
function laidOut(bodies: DrawerCabinetBody[], copies: number[]): Pick<DrawerCabinetPlan, "places" | "width" | "depth" | "height"> {
  const gap = DRAWER_CABINET_PART_GAP;
  const order = copies.flatMap((count, index) => Array.from({ length: count }, () => index)).sort((a, b) => bodies[b].depth - bodies[a].depth);
  const area = order.reduce((sum, index) => sum + (bodies[index].width + gap) * (bodies[index].depth + gap), 0);
  const widest = Math.max(Math.sqrt(area) * 1.1, ...order.map((index) => bodies[index].width));
  const rows: Array<{ parts: number[]; width: number; depth: number }> = [];
  for (const index of order) {
    const part = bodies[index];
    const row = rows[rows.length - 1];
    if (row && row.width + gap + part.width <= widest) {
      row.parts.push(index);
      row.width += gap + part.width;
    } else {
      rows.push({ parts: [index], width: part.width, depth: part.depth });
    }
  }
  const width = Math.max(...rows.map((row) => row.width));
  const depth = rows.reduce((sum, row) => sum + row.depth, 0) + (rows.length - 1) * gap;
  const places: DrawerCabinetPlace[] = [];
  let z = -depth / 2;
  for (const row of rows) {
    let x = -row.width / 2;
    for (const index of row.parts) {
      const part = bodies[index];
      places.push({ body: index, x: x + part.width / 2, y: part.height / 2, z: z + part.depth / 2, rotationX: 0, rotationZ: 0 });
      x += part.width + gap;
    }
    z += row.depth + gap;
  }
  return { places, width, depth, height: Math.max(...order.map((index) => bodies[index].height)) };
}

/** Every part where it stands in the finished cabinet, the middle of the whole at x = z = 0. */
function assembled(settings: DrawerCabinetSettings, bodies: DrawerCabinetBody[]): Pick<DrawerCabinetPlan, "places" | "width" | "depth" | "height"> {
  const { width, height, depth, columns, rows, wall, divider, play, gap } = settings;
  const { seat, rim, cell, inner, shelfDepth, drawer } = drawerCabinetMeasures(settings);
  const index = (name: DrawerCabinetPartName) => bodies.findIndex((part) => part.name === name);
  // The pull stands out before the cabinet.
  const drawerPart = bodies[index("Drawer")];
  const reach = drawerPart.depth - drawer.depth;
  const front = depth / 2 - reach / 2;
  const place = (name: DrawerCabinetPartName, x: number, y: number, z: number, rotationX = 0, rotationZ = 0): DrawerCabinetPlace => ({ body: index(name), x, y, z, rotationX, rotationZ });
  const middle = front - depth / 2;
  const sideX = inner.width / 2 + wall / 2;
  const places = [
    place("Top or base", 0, wall / 2, middle),
    place("Top or base", 0, height - wall / 2, middle, 0, 180),
    place("Side", -sideX, height / 2, middle, 0, -90),
    place("Side", sideX, height / 2, middle, 0, 90),
    // Its foot reaches into the base.
    place("Back", 0, wall + (inner.height - play - seat) / 2, front - depth + rim + play + divider / 2, 90),
    ...between(rows, cell.height, divider).map((y) => place("Shelf", 0, height / 2 + y, front - shelfDepth / 2)),
    ...between(columns, cell.width, divider).map((x) => place("Divider", x, height / 2, front - shelfDepth / 2, 0, 90)),
  ];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      places.push(place(
        "Drawer",
        (column - (columns - 1) / 2) * (cell.width + divider),
        wall + row * (cell.height + divider) + gap + drawerPart.height / 2,
        front + reach - drawerPart.depth / 2,
      ));
    }
  }
  return { places, width, depth: depth + reach, height };
}

/** The cabinet's parts and where each lies or stands, the middle of the whole at x = z = 0, its bottom on the plate. */
export function drawerCabinetPlan(input: DrawerCabinetSettings): DrawerCabinetPlan {
  const settings = normalizeDrawerCabinetSettings(input) ?? DRAWER_CABINET_DEFAULTS;
  const { part, columns, rows } = settings;
  const { inner, cell } = drawerCabinetMeasures(settings);
  const counts = drawerCabinetCounts(settings);
  const bodies: DrawerCabinetBody[] = [];
  const copies: number[] = [];
  const add = (count: number, make: () => DrawerCabinetBody) => {
    if (count < 1) return;
    bodies.push(make());
    copies.push(count);
  };
  if (part !== "drawer") {
    const [uprights, levels] = [between(columns, cell.width, settings.divider), between(rows, cell.height, settings.divider)];
    add(counts.deck, () => deckBody(settings));
    add(counts.side, () => sideBody(settings));
    add(counts.back, () => backBody(settings));
    add(counts.shelf, () => crossingBody("Shelf", settings, inner.width, uprights));
    add(counts.divider, () => crossingBody("Divider", settings, inner.height, levels));
  }
  // All drawers are the same, so one is laid down, to be printed as often as the cabinet has compartments.
  if (part !== "walls") add(1, () => drawerBody(settings));
  return { settings, bodies, ...(part === "assembled" ? assembled(settings, bodies) : laidOut(bodies, copies)) };
}

/** The whole body's size as it is put in, and the room inside each drawer, in mm. */
export function drawerCabinetSizes(settings: DrawerCabinetSettings) {
  const plan = drawerCabinetPlan(settings);
  const { room } = drawerCabinetMeasures(plan.settings);
  return {
    size: { width: hundredth(plan.width), depth: hundredth(plan.depth), height: hundredth(plan.height) },
    room: { width: hundredth(room.width), depth: hundredth(room.depth), height: hundredth(room.height) },
    drawers: drawerCabinetCounts(plan.settings).drawer,
  };
}
