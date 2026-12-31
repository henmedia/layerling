import { multicolorChoiceOf } from "@/lib/groupColors";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { buildGroupedShapeOffThread } from "@/lib/geometryWorker";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { gridfinityShapePatch } from "@/lib/gridfinityGeometry";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { DEFAULT_PAPER_FORMAT, fallbackPaperCorners, findPaperCorners, flatPaper, paperCornersUsable, paperSides, paperSizeInPicture, type PaperCorners, type PaperFormat } from "@/lib/paperPhoto";
import type { RasterPixels } from "@/lib/rasterTrace";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { sketchProfileFromSvg } from "@/lib/svgSketch";
import { pocketBevelPositions } from "@/lib/toolInsertBevel";
import {
  drawingExtent,
  drawingPicture,
  MAX_DRAWING_WIDTH,
  MIN_DRAWING_WIDTH,
  normalizeToolInsertSettings,
  pocketSketchProfile,
  svgUnitInMm,
  toolInsertChamfer,
  toolInsertGripPlaces,
  type PocketOutline,
  normalizeToolInsertRecord,
  type ToolInsertPlan,
  type ToolInsertRecord,
  type ToolInsertSettings,
  type ToolPicture,
} from "@/lib/toolInsert";
import { loadToolInsertLabelFonts, toolInsertLayout } from "@/lib/toolInsertLabels";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** The insert's colour: a tray's grey, on which tools of any colour show. */
export const TOOL_INSERT_COLOR = "#5f6b76";
/** How far a pocket and a grip recess reach above the insert's top, so the cut leaves no skin there. */
const POCKET_OVERSHOOT = 0.2;
/** The longer side of a photo as it is read, in pixels: enough for a sheet's edge to a fifth of a millimetre. */
export const TOOL_PHOTO_SIDE = 1600;

function asset(kind: ShapeKind) {
  const found = toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!found) throw new Error(`No shape asset for ${kind}`);
  return found;
}

/** A photo's sheet: where its corners are, whether they were found in the picture, and the sheet's picture seen from above (null when the corners make no sheet). */
export type ToolPhotoSheet = { corners: PaperCorners; found: boolean; picture: ToolPicture | null; size: { width: number; height: number } };

/**
 * A photo of tools on a sheet of paper, made a picture true to scale: the sheet is found in it, or lies at
 * the corners given, and is read out as seen from above. `paper` says which sheet it is.
 */
export function toolPhotoSheet(photo: RasterPixels, paper: { format?: PaperFormat; width?: number; height?: number }, corners?: PaperCorners | null): ToolPhotoSheet {
  const found = corners ? null : findPaperCorners(photo);
  const used = corners ?? found ?? fallbackPaperCorners(photo);
  const size = paperSizeInPicture(used, paperSides(paper.format ?? DEFAULT_PAPER_FORMAT, paper));
  const flat = paperCornersUsable(used) ? flatPaper(photo, used, size) : null;
  return { corners: used, found: Boolean(corners ?? found), picture: flat ? { pixels: flat.pixels, pixelsPerMm: flat.pixelsPerMm, ...(flat.outside ? { outside: flat.outside } : {}) } : null, size };
}

/** A drawing read from an SVG file: its outlines as a sketch, and how wide they are as the file states its units, in mm. */
export type ToolDrawing = { profile: NonNullable<ReturnType<typeof sketchProfileFromSvg>>; width: number };

/** The outlines of an SVG file as tools seen from above; throws with a sentence when the file has no closed outline. */
export function toolDrawingFromSvg(source: string): ToolDrawing {
  let profile: ReturnType<typeof sketchProfileFromSvg> = null;
  try {
    // As drawn: a pocket is to have the tool's outline, and no edge of the drawing itself is filleted.
    profile = sketchProfileFromSvg(source, true);
  } catch {
    profile = null;
  }
  const extent = profile ? drawingExtent(profile) : null;
  if (!profile || !extent || extent.width <= 0 || extent.height <= 0) throw new Error(t("toolInsert.drawingUnreadable"));
  const width = Math.min(MAX_DRAWING_WIDTH, Math.max(MIN_DRAWING_WIDTH, Math.round(extent.width * svgUnitInMm(source) * 100) / 100));
  return { profile, width };
}

/** A drawing as a picture of tools, `width` mm wide. */
export function toolDrawingPicture(drawing: ToolDrawing, width = drawing.width): ToolPicture {
  const picture = drawingPicture(drawing.profile, width);
  if (!picture) throw new Error(t("toolInsert.drawingUnreadable"));
  return picture;
}

/** The sentence for an insert that cannot be made as it is set; `labelled` says that its pockets have labels, which need room too. */
export function toolInsertProblemText(plan: ToolInsertPlan, labelled = false) {
  if (plan.problem === "empty") return t("toolInsert.noTool");
  if (plan.problem === "tooSmall") return t(labelled ? "toolInsert.tooSmallLabels" : "toolInsert.tooSmall", { width: plan.least.width, depth: plan.least.depth });
  if (plan.problem === "tooLarge") return t(plan.cells ? "toolInsert.tooLargeGridfinity" : "toolInsert.tooLarge");
  return null;
}

/**
 * A tool insert as a new shape, standing on the middle of the plate: the tray - a box with rounded corners
 * or a Gridfinity bin without a lip, filled to its top - with the pockets cut into its top as one extruded
 * sketch, the bevel round their rims as a body of its own, and the grip recesses as round holes (a cylinder
 * straight down, or half an ellipsoid down to the pockets' floor for a round hollow) and the labels as texts
 * (Discussion #3084), all in one group. Opened, the group shows the tray, the pockets' sketch, the bevel, the
 * recesses and the labels, each to be changed on its own. A Gridfinity bin with magnets has the usual magnet holes under its feet. The group keeps the settings and the
 * pockets (`toolInsert`), so its properties panel can open the window again and make it anew (Discussion #2427).
 * Throws with a sentence when the pockets do not fit the tray.
 */
export async function toolInsertShape(outline: PocketOutline, input: ToolInsertSettings, triangleLimit: number, signal?: AbortSignal): Promise<WorkplaneShape> {
  const settings = normalizeToolInsertSettings(input);
  await loadToolInsertLabelFonts(settings.labels);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const { labels, plan } = toolInsertLayout(outline, settings);
  const problem = toolInsertProblemText(plan, labels.length > 0);
  if (problem) throw new Error(problem);
  const at = { x: 0, z: 0, elevation: 0 };
  let tray: WorkplaneShape;
  if (plan.cells) {
    const bin = makeShapeFromAsset(asset("gridfinity"), at);
    tray = canonicalizeShape({
      ...bin,
      // With magnets the bin gets the usual holes under its feet, as a Gridfinity bin made on its own does (Discussion #2427).
      ...gridfinityShapePatch(bin, { type: "bin", ...plan.cells, lip: false, magnets: settings.magnets }),
      // Filled to the top: the pockets are cut into a solid block.
      gridfinityFloorHeight: plan.height,
      ...at,
    });
  } else {
    const radius = Math.min(settings.cornerRadius, plan.width / 2, plan.depth / 2);
    const size = { width: plan.width, depth: plan.depth, height: plan.height };
    tray = radius > 0 ? makeShapeFromAsset(asset("roundedBox"), at, { ...size, cornerFillet: radius, topBottomFillet: 0 }) : makeShapeFromAsset(asset("box"), at, size);
  }
  tray = canonicalizeShape({ ...tray, id: createLocalId("tool-insert-tray"), name: "Insert tray", color: TOOL_INSERT_COLOR });
  const depth = Math.min(settings.pocketDepth, plan.height - 0.2);
  const pocketBody = await cadShapeFromSketchProfile(pocketSketchProfile(outline, plan.centre, createLocalId), depth + POCKET_OVERSHOOT);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  // The sketch is measured from the insert's middle, so the body stands where the kernel built it.
  const pocket = canonicalizeShape({ ...pocketBody, id: createLocalId("tool-insert-pocket"), name: "Insert pockets", color: TOOL_INSERT_COLOR, hole: true, elevation: plan.height - depth });
  const chamfer = toolInsertChamfer(settings, plan, depth);
  let bevelPositions: Float32Array | null = null;
  if (chamfer > 0) {
    const runtime = await getManifoldRuntime();
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    bevelPositions = pocketBevelPositions(runtime, outline, plan.centre, chamfer, POCKET_OVERSHOOT);
  }
  const bevelBody = bevelPositions ? clearanceMeshShape(createLocalId("tool-insert-bevel"), "Insert pocket bevel", TOOL_INSERT_COLOR, bevelPositions) : null;
  const bevel = bevelBody ? [canonicalizeShape({ ...bevelBody, hole: true, elevation: plan.height - chamfer })] : [];
  // A round hollow is the lower half of an ellipsoid as wide as the recess, its middle at the top and its bottom on the pockets' floor.
  const round = settings.gripShape === "round";
  const grips = toolInsertGripPlaces(settings, plan).map((grip) => canonicalizeShape({
    ...(round
      ? makeShapeFromAsset(asset("sphere"), { x: grip.x, z: grip.z, elevation: plan.height - depth }, { width: settings.gripDiameter, depth: settings.gripDiameter, height: 2 * depth })
      : makeShapeFromAsset(asset("cylinder"), { x: grip.x, z: grip.z, elevation: plan.height - depth }, { width: settings.gripDiameter, depth: settings.gripDiameter, height: depth + POCKET_OVERSHOOT })),
    id: createLocalId("tool-insert-grip"),
    name: "Grip recess",
    hole: true,
  }));
  // Engraved from the top, never deeper than the pockets, so the floor under them stays whole. Each goes by its own words
  // in the object list.
  const engraved = Math.min(settings.labelDepth, depth);
  const texts = labels.map((place) => canonicalizeShape({
    ...place.shape,
    id: createLocalId("tool-insert-label"),
    name: place.label.text.trim(),
    color: TOOL_INSERT_COLOR,
    hole: true,
    height: engraved + POCKET_OVERSHOOT,
    x: place.x - plan.centre.x,
    z: place.y - plan.centre.y,
    elevation: plan.height - engraved,
    rotation: place.label.turned ? 90 : 0,
  }));
  const result = await buildGroupedShapeOffThread([tray, pocket, ...bevel, ...grips, ...texts], triangleLimit, signal);
  if (!result.group) throw new Error(result.failureNotice || t("toolInsert.failed"));
  // Named in English as the editor names what it makes; the object list shows it translated.
  const kept: ToolInsertRecord = { settings, pockets: { rings: outline.rings.map((ring) => structuredClone(ring)), box: outline.box ? { ...outline.box } : null } };
  return canonicalizeShape({ ...result.group, id: createLocalId("tool-insert"), name: "Tool insert", color: TOOL_INSERT_COLOR, groupOperation: "group", x: 0, z: 0, elevation: 0, toolInsert: kept });
}

/** What a shape keeps of how its tool insert was made, or null for any other shape (Discussion #2427). */
export function toolInsertOf(shape: WorkplaneShape | null | undefined): ToolInsertRecord | null {
  return shape?.toolInsert ? normalizeToolInsertRecord(shape.toolInsert) : null;
}

/**
 * A tool insert made again with new settings or pockets where the old one stood (Discussion #2427): same id, name,
 * place, turn and state, its bottom where the old one's was. What was changed inside the group by hand is made anew.
 */
export async function regeneratedToolInsertShape(old: WorkplaneShape, outline: PocketOutline, settings: ToolInsertSettings, triangleLimit: number, signal?: AbortSignal): Promise<WorkplaneShape> {
  const built = await toolInsertShape(outline, settings, triangleLimit, signal);
  const base = {
    ...built,
    id: old.id,
    name: old.name,
    color: old.color,
    x: old.x,
    z: old.z,
    elevation: old.elevation ?? 0,
    rotation: old.rotation,
    rotationX: old.rotationX,
    rotationZ: old.rotationZ,
    mirrorX: old.mirrorX,
    mirrorY: old.mirrorY,
    mirrorZ: old.mirrorZ,
    hole: old.hole,
    locked: old.locked,
    hidden: old.hidden,
    ...(old.multicolor !== undefined ? multicolorChoiceOf(old) : {}),
    ...(old.formulas ? { formulas: old.formulas } : {}),
  };
  let placed = canonicalizeShape(carryPreservedShapeMetadata(old, old.hole ? withHoleMode(base, true) : base));
  if (old.rotationX || old.rotationZ) {
    const deltaY = meshAabb(old).minY - meshAabb(placed).minY;
    if (Number.isFinite(deltaY) && Math.abs(deltaY) > 1e-9) {
      placed = canonicalizeShape({ ...placed, elevation: (placed.elevation ?? 0) + deltaY });
    }
  }
  return canonicalizeShape(carryShapePivot(old, placed));
}
