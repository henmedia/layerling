import { meshAabb, transformMesh } from "@/lib/editorMeshCore";
import {
  LITHOPHANE_START_LAMP,
  LITHOPHANE_START_WIDTH,
  lithophaneBox,
  lithophaneIsLamp,
  lithophaneLayout,
  lithophanePhotoSize,
  lithophaneShowsWholePhoto,
  lithophaneSizedAlong,
  lithophaneStartCount,
  lithophaneWholeSize,
  lithophaneWidthForLength,
  lithophaneWidthForPhoto,
  normalizeLithophaneSettings,
  type LithophaneSettings,
  lithophaneSlant,
} from "@/lib/lithophane/settings";
import { lithophaneBaseWidth, lithophaneStandBox, lithophaneStandPlan, lithophaneStandStart, normalizeLithophaneStandSettings, type LithophaneStandSettings } from "@/lib/lithophane/stand";
import { normalizePictureFrameSettings, PICTURE_FRAME_LIMITS, pictureFrameDims } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize } from "@/lib/pictureFrameShape";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/** The corners of a shape's box where they stand in the design. */
function boxCorners(shape: WorkplaneShape, { width, depth, height }: { width: number; depth: number; height: number }) {
  return [-width / 2, width / 2].flatMap((x) => [0, height].flatMap((y) => [-depth / 2, depth / 2].map((z) => placedPoint(shape, [x, y, z]))));
}

/**
 * The box as a patch, moved so that the middle of the bottom stays where it was, also when the shape is turned. One that
 * lies on the plate stays on it: laid on its back a plate that gets thicker grows upwards.
 */
function boxPatch(shape: WorkplaneShape, fields: Partial<WorkplaneShape>, box: { width: number; depth: number; height: number }): Partial<WorkplaneShape> {
  const sized = { ...shape, ...fields, ...box, size: resizedShapeSize(box.width, box.depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  const lowest = (of: WorkplaneShape, its: typeof box) => Math.min(...boxCorners(of, its).map((corner) => corner[1]));
  const before = lowest(shape, { width: shapeWidth(shape), depth: shapeDepth(shape), height: shape.height });
  return {
    ...fields,
    ...box,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + (Math.abs(before) < 1e-3 ? before - lowest(sized, box) : was[1] - now[1]),
  };
}

/**
 * A change to a lithophane's settings with its box made to fit. As long as the whole photo is shown, it stays so: the
 * height follows another photo, border or number of photos. Another form keeps how long the picture is across; a lamp
 * starts at a size that has room for a light.
 */
export function lithophaneSettingsPatch(shape: WorkplaneShape, change: LithophaneSettings): Partial<WorkplaneShape> {
  const before = lithophaneLayout(shape);
  const asked: LithophaneSettings = { ...before.settings, ...change };
  const wasLamp = lithophaneIsLamp(before.settings.form);
  const formChanged = change.form !== undefined && change.form !== before.settings.form;
  // Four photos for the four sides of a lantern, two round a lamp, unless a number is asked for as well.
  if (formChanged && change.count === undefined && (change.form === "lantern" || (change.form === "lamp" && !wasLamp))) asked.count = lithophaneStartCount(change.form);
  const lithophane = normalizeLithophaneSettings(asked);
  const isLamp = lithophaneIsLamp(lithophane.form);
  const whole = lithophaneShowsWholePhoto(shape);
  let { width, height } = before;
  if (formChanged && wasLamp !== isLamp) {
    if (isLamp) width = LITHOPHANE_START_LAMP;
    else return boxPatch(shape, { lithophane }, lithophaneSizedAlong(lithophane, whole ? LITHOPHANE_START_WIDTH : before.panel, whole, height));
  } else if (!isLamp && (formChanged || lithophane.angle !== before.settings.angle)) width = lithophaneWidthForLength(lithophane, before.length);
  const photoBefore = lithophanePhotoSize(before.settings), photo = lithophanePhotoSize(lithophane);
  const proportions = Math.abs(photo.width / photo.height - photoBefore.width / photoBefore.height) > 1e-6;
  if (whole && !isLamp && !formChanged && proportions) {
    // Another photo, or this one turned: the plate's longer side stays as long as it was.
    return boxPatch(shape, { lithophane }, lithophaneSizedAlong(lithophane, Math.max(before.length, before.height), true));
  }
  if (whole) ({ width, height } = lithophaneWholeSize(lithophane, width));
  return boxPatch(shape, { lithophane }, lithophaneBox({ width, height, lithophane }));
}

/** The panel's sizes. As long as the whole photo is shown, the other side follows, so nothing of it is cut off. */
export function lithophaneSizePatch(shape: WorkplaneShape, change: { width?: number; height?: number }): Partial<WorkplaneShape> {
  const { settings: lithophane, width, height } = lithophaneLayout(shape);
  const whole = lithophaneShowsWholePhoto(shape);
  const next = { width: change.width ?? width, height: change.height ?? height };
  // Cropped, a size is a size as of any body: which way it grows and whether the proportions are kept is the panel's.
  if (!whole) {
    const box = lithophaneBox({ ...next, lithophane });
    return { ...box, size: resizedShapeSize(box.width, box.depth) };
  }
  if (change.width !== undefined && change.height === undefined) Object.assign(next, lithophaneWholeSize(lithophane, change.width));
  if (change.height !== undefined && change.width === undefined) next.width = lithophaneWidthForPhoto(lithophane, next.height);
  return boxPatch(shape, {}, lithophaneBox({ ...next, lithophane }));
}

/**
 * A change that sets settings and sizes at once, as the AI bridge sends it: the settings first, then the sizes asked for.
 * Of width and height the one not named follows as in the panel.
 */
export function lithophaneUpdatePatch(shape: WorkplaneShape, change: LithophaneSettings | undefined, size: { width?: number; height?: number }): Partial<WorkplaneShape> {
  const patch = change ? lithophaneSettingsPatch(shape, change) : {};
  if (size.width === undefined && size.height === undefined) return patch;
  return { ...patch, ...lithophaneSizePatch({ ...shape, ...patch }, size) };
}

/** The plate made as high as its photo asks, so that nothing of it is cut off. */
export function lithophaneWholePhotoPatch(shape: WorkplaneShape): Partial<WorkplaneShape> {
  const { settings: lithophane, width } = lithophaneLayout(shape);
  return boxPatch(shape, {}, lithophaneBox({ ...lithophaneWholeSize(lithophane, width), lithophane }));
}

/** A change to a stand's settings; another form or light starts at its own size, else the box stays (and grows where it must). */
export function lithophaneStandSettingsPatch(shape: WorkplaneShape, change: LithophaneStandSettings): Partial<WorkplaneShape> {
  const before = normalizeLithophaneStandSettings(shape.lithophaneStand);
  const lithophaneStand = normalizeLithophaneStandSettings({ ...before, ...change });
  const start = lithophaneStandStart(lithophaneStand);
  const size = { width: shapeWidth(shape), depth: shape.depth ?? shape.size, height: shape.height };
  if ((lithophaneStand.form === "bar") !== (before.form === "bar")) Object.assign(size, start);
  else if (lithophaneStand.form !== "bar" && lithophaneStandStart(before).height !== start.height) size.height = start.height;
  // The lamp keeps its size when it gets more or less room: the base grows round it.
  if (lithophaneStand.form !== "bar" && before.form !== "bar" && lithophaneStand.play !== before.play) size.width += 2 * (lithophaneStand.play - before.play);
  return boxPatch(shape, { lithophaneStand }, lithophaneStandBox({ ...size, lithophaneStand }));
}

/** What a lithophane can be given beside it: something to stand on, or a picture frame. */
export type LithophaneCompanionKind = "stand" | "frame";
type Companion = Omit<WorkplaneShape, "id" | "name">;

/** How far apart things made to go together are laid out for printing. */
const GAP = 10;

/** A new body to the right of `shape`, standing on the plate it stands on. */
function beside(shape: WorkplaneShape, box: { width: number; depth: number; height: number }, fields: Partial<WorkplaneShape> & Pick<WorkplaneShape, "kind" | "color">): Companion {
  const corners = boxCorners(shape, lithophaneBox(shape));
  const right = Math.max(...corners.map((corner) => corner[0])), bottom = Math.min(...corners.map((corner) => corner[1]));
  return {
    ...fields,
    x: right + GAP + box.width / 2,
    z: shape.z,
    elevation: bottom,
    width: box.width,
    depth: box.depth,
    height: box.height,
    size: resizedShapeSize(box.width, box.depth),
    rotation: 0,
  } as Companion;
}

/**
 * Something for this lithophane to stand on: a bar for a flat one, a base with a tea light for a lamp. A bent one stands
 * by itself, and a lamp so low and slanted that no groove takes its wall gets none.
 */
export function lithophaneStandFor(shape: WorkplaneShape): Companion | null {
  if (shape.kind !== "lithophane") return null;
  const layout = lithophaneLayout(shape);
  const { settings, thickness, width, height, radius, corner, taper } = layout;
  if (settings.form === "curved") return null;
  const color = "#8a6f55";
  if (settings.form === "flat") {
    const lithophaneStand = normalizeLithophaneStandSettings({ form: "bar", wall: thickness, grip: Math.min(12, Math.max(4, settings.border)) });
    const size = { width: Math.max(20, Math.round(width * 0.75)), depth: Math.round(Math.min(90, Math.max(30, height * 0.38))), height: lithophaneStand.grip + 7 };
    return beside(shape, lithophaneStandBox({ ...size, lithophaneStand }), { kind: "lithophaneStand", color, lithophaneStand });
  }
  // The wall of a lamp that is wider at one end leans: over the groove's depth it takes up that much more room. A
  // lantern's corners lean further than its sides and keep their own radius: it needs a little more on either side.
  const grip = 4, lean = (radius * (taper - 1)) / height, slant = lithophaneSlant(radius, taper, height, thickness), over = Math.abs(lean) * grip, spare = settings.form === "lantern" ? 0.42 * over : 0;
  const wall = thickness * slant + over + 2 * spare;
  let lithophaneStand = normalizeLithophaneStandSettings({ form: settings.form === "lantern" ? "square" : "round", wall, corner: corner ? corner + over / 2 : undefined, light: "tealight", grip });
  const size = { width: lithophaneBaseWidth(2 * (radius + (lean > 0 ? over : 0) + spare), lithophaneStand), height: 18 };
  const plan = lithophaneStandPlan({ ...size, lithophaneStand });
  if (lithophaneStand.wall < wall - 1e-6 || plan.width > size.width + 1e-6) return null;
  // A lamp too narrow for a tea light gets a plain base rather than one without its pocket and without a word.
  if (plan.kind === "base" && plan.noRoom) lithophaneStand = { ...lithophaneStand, light: "none" };
  return beside(shape, lithophaneStandBox({ ...size, lithophaneStand }), { kind: "lithophaneStand", color, lithophaneStand });
}

/** The frame a flat lithophane goes into, or null where there is none for its size and thickness. */
function frameSettingsFor(shape: WorkplaneShape) {
  if (shape.kind !== "lithophane") return null;
  const { settings, thickness, width, height, borderX } = lithophaneLayout(shape);
  const { artWidth, artHeight, artThickness, backerThickness: backing } = PICTURE_FRAME_LIMITS;
  // The frame counts photo and backing; here the plate is the backing the buttons press on, as thick as that may be.
  const backerThickness = Math.min(backing[1], Math.max(backing[0], thickness));
  const fits = settings.form === "flat" && width >= artWidth[0] && width <= artWidth[1] && height >= artHeight[0] && height <= artHeight[1] && thickness - backerThickness <= artThickness[1];
  if (!fits) return null;
  const frame = normalizePictureFrameSettings({
    artWidth: width,
    artHeight: height,
    overlap: settings.border > 0 ? borderX : undefined,
    glass: "none",
    mat: false,
    artThickness: Math.max(0, thickness - backerThickness),
    backerThickness,
    turnButtons: "one",
  });
  // A small plate with a wide border would leave no opening to look through.
  return pictureFrameDims(frame).tooSmall ? null : frame;
}

/** Whether a picture frame can be made for this lithophane: a flat one of a size the frame takes. */
export const lithophaneFitsFrame = (shape: WorkplaneShape): boolean => frameSettingsFor(shape) !== null;

/**
 * A picture frame for a flat lithophane (Discussion #2448's frame): its rabbet takes the plate, its lip hides the plate's
 * border, and no glass and no backing stand in the light's way. The turn buttons on the back hold the plate itself.
 */
export function lithophaneFrameFor(shape: WorkplaneShape): Companion | null {
  const pictureFrame = frameSettingsFor(shape);
  return pictureFrame && beside(shape, pictureFrameNaturalSize(pictureFrame), { kind: "pictureFrame", color: "#a0713f", pictureFrame });
}

/** The companion of a lithophane, moved on to the right past every one of the `others` that stands where it would go. */
export function lithophaneCompanion(shape: WorkplaneShape, kind: LithophaneCompanionKind, others: readonly WorkplaneShape[] = []): Companion | null {
  const made = kind === "frame" ? lithophaneFrameFor(shape) : lithophaneStandFor(shape);
  if (!made) return null;
  const halfWidth = shapeWidth(made as WorkplaneShape) / 2, halfDepth = shapeDepth(made as WorkplaneShape) / 2;
  let x = made.x;
  const inTheWay = others
    .filter((other) => other.id !== shape.id && !other.hidden)
    .map(meshAabb)
    .filter((box) => box.minZ < made.z + halfDepth && box.maxZ > made.z - halfDepth)
    .sort((a, b) => a.minX - b.minX);
  for (const box of inTheWay) {
    if (box.maxX > x - halfWidth && box.minX < x + halfWidth) x = box.maxX + GAP + halfWidth;
  }
  // The mesh a box is measured on has single precision.
  return { ...made, x: Math.round(x * 1000) / 1000 };
}
