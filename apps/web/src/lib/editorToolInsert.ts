import { multicolorChoiceOf } from "@/lib/groupColors";
import { clearanceMeshShape } from "@/lib/clearanceCheck";
import { getManifoldRuntime, meshAabb } from "@/lib/editorMeshCore";
import { groupedShape } from "@/lib/editorBooleans";
import { buildGroupedShapeOffThread } from "@/lib/geometryWorker";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { gridfinityShapePatch } from "@/lib/gridfinityGeometry";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { DEFAULT_PAPER_FORMAT, fallbackPaperCorners, findPaperCorners, flatPaper, MAX_FLAT_PAPER_PIXELS_PER_MM, MAX_FLAT_PAPER_SIDE, paperCornersUsable, paperSides, paperSizeInPicture, type PaperCorners, type PaperFormat } from "@/lib/paperPhoto";
import { PdfPictureError, readPdfPage, type PdfImage } from "@/lib/pdfPicture";
import type { RasterPixels } from "@/lib/rasterTrace";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { sketchProfileFromSvg } from "@/lib/svgSketch";
import { pocketBevelPositions } from "@/lib/toolInsertBevel";
import {
  MAX_TOOL_INSERT_SIZE,
  drawingExtent,
  drawingPicture,
  MAX_DRAWING_WIDTH,
  MIN_DRAWING_WIDTH,
  normalizeToolInsertSettings,
  pocketSketchProfile,
  svgUnitInMm,
  toolInsertChamfer,
  toolInsertGripDepth,
  toolInsertGripPlaces,
  toolInsertPocketDepth,
  type PocketOutline,
  normalizeToolInsertRecord,
  type ToolInsertPlan,
  type ToolInsertRecord,
  type ToolInsertSettings,
  type ToolPicture,
} from "@/lib/toolInsert";
import { currentLengthUnit, formatLengthsWithUnit, leastLengthShown } from "@/lib/measurementUnits";
import { loadToolInsertLabelFonts, numberedPockets, toolInsertLayout } from "@/lib/toolInsertLabels";
import { insetSketchProfile } from "@/lib/faceTool";
import { normalizeToolInsertInlay, type ToolInsertInlay } from "@/lib/toolInsertInlay";
import { normalizeToolInsertTest, TOOL_INSERT_TEST_GAP, toolInsertTestPlan, type ToolInsertTest } from "@/lib/toolInsertTest";
import { carryShapePivot } from "@/lib/rotationPivot";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

/** The insert's colour: a tray's grey, on which tools of any colour show. */
export const TOOL_INSERT_COLOR = "#5f6b76";
/** The inlays' colour: one that stands out from the insert's grey, to be printed in any other. */
export const TOOL_INSERT_INLAY_COLOR = "#d9482b";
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

/** A page of a PDF as a picture of tools: a scan or a drawing at the size the page states, in mm (Discussion #3249). */
export type ToolPdfPage = { picture: ToolPicture; width: number; height: number };

/** The strip along the edges of a scanned page that is left out, in mm: scanners leave a shadow there. */
const SCAN_EDGE = 3;

/** The first page of a PDF, true to scale; throws with a sentence when it cannot be read. */
export async function toolPdfPage(bytes: Uint8Array): Promise<ToolPdfPage> {
  try {
    const page = readPdfPage(bytes);
    const pixelsPerMm = Math.min(MAX_FLAT_PAPER_PIXELS_PER_MM, MAX_FLAT_PAPER_SIDE / Math.max(page.width, page.height));
    const width = Math.max(1, Math.round(page.width * pixelsPerMm));
    const height = Math.max(1, Math.round(page.height * pixelsPerMm));
    const { canvas, context } = blankCanvas(width, height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    // A pen's line in a fine scan is thinner than a pixel here: it is averaged, not skipped.
    context.imageSmoothingQuality = "high";
    const bitmaps: ImageBitmap[] = [];
    const loadImage = async (image: PdfImage) => {
      const source = await pdfImageSource(image);
      if ("close" in source) bitmaps.push(source);
      return source;
    };
    let pictures = 0;
    try {
      ({ pictures } = await page.draw(context, pixelsPerMm, loadImage));
    } finally {
      for (const bitmap of bitmaps) bitmap.close();
    }
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const outside = pictures > 0.9 ? new Uint8Array(width * height) : null;
    if (outside) {
      const edge = Math.min(Math.round(SCAN_EDGE * pixelsPerMm), Math.floor(Math.min(width, height) / 4));
      for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (x < edge || y < edge || x >= width - edge || y >= height - edge) outside[y * width + x] = 1;
    }
    return { picture: { pixels: { width, height, data }, pixelsPerMm, ...(outside ? { outside } : {}) }, width: page.width, height: page.height };
  } catch (error) {
    throw new Error(t(error instanceof PdfPictureError && error.problem === "empty" ? "toolInsert.pdfEmpty" : "toolInsert.pdfUnreadable"));
  }
}

function blankCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new PdfPictureError("broken");
  return { canvas, context };
}

/** Largest side of the temporary canvas used to lay a PDF mask over a picture: keeps huge photos within canvas limits. */
const MAX_MASK_CANVAS_SIDE = MAX_FLAT_PAPER_SIDE * 2;

function closeBitmap(source: HTMLCanvasElement | ImageBitmap | null) {
  if (source && "close" in source) source.close();
}

/** A picture of a PDF's page as something a canvas draws. */
export async function pdfImageSource({ mask, ...image }: PdfImage, maxSide = MAX_MASK_CANVAS_SIDE): Promise<HTMLCanvasElement | ImageBitmap> {
  if (mask) {
    const picture = await pdfImageSource(image, maxSide);
    let maskSource: HTMLCanvasElement | ImageBitmap | null = null;
    try {
      const scale = Math.min(1, maxSide / Math.max(1, picture.width, picture.height));
      const width = Math.max(1, Math.round(picture.width * scale));
      const height = Math.max(1, Math.round(picture.height * scale));
      const { canvas, context } = blankCanvas(width, height);
      context.drawImage(picture, 0, 0, width, height);
      const { canvas: coverCanvas, context: cover } = blankCanvas(width, height);
      try {
        cover.fillStyle = "#000000";
        cover.fillRect(0, 0, width, height);
        maskSource = await pdfImageSource(mask, maxSide);
        cover.drawImage(maskSource, 0, 0, width, height);
        const shown = context.getImageData(0, 0, width, height);
        const { data } = cover.getImageData(0, 0, width, height);
        const { decode, matte } = mask;
        for (let at = 0; at < data.length; at += 4) {
          let level = data[at] / 255;
          if (decode) level = Math.min(1, Math.max(0, decode[0] + level * (decode[1] - decode[0])));
          const alpha = Math.round(shown.data[at + 3] * level);
          shown.data[at + 3] = alpha;
          if (matte && alpha > 0) {
            for (let c = 0; c < 3; c += 1) shown.data[at + c] = Math.round(matte[c] + ((shown.data[at + c] - matte[c]) * 255) / alpha);
          }
        }
        context.putImageData(shown, 0, 0);
      } finally {
        coverCanvas.width = 0;
        coverCanvas.height = 0;
      }
      return canvas;
    } finally {
      closeBitmap(picture);
      closeBitmap(maskSource);
    }
  }
  if ("jpeg" in image) return createImageBitmap(new Blob([new Uint8Array(image.jpeg)], { type: "image/jpeg" }));
  const { canvas, context } = blankCanvas(image.width, image.height);
  context.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0);
  return canvas;
}

/** The sentence for an insert that cannot be made as it is set; `labelled` says that its pockets have labels, which need room too. */
export function toolInsertProblemText(plan: ToolInsertPlan, labelled = false) {
  if (plan.problem === "empty") return t("toolInsert.noTool");
  const unit = currentLengthUnit();
  if (plan.problem === "tooSmall") {
    const [width, depth] = formatLengthsWithUnit([plan.least.width, plan.least.depth].map((value) => leastLengthShown(value, unit)), unit);
    return t(labelled ? "toolInsert.tooSmallLabels" : "toolInsert.tooSmall", { width, depth });
  }
  if (plan.problem === "tooLarge") return plan.cells ? t("toolInsert.tooLargeGridfinity") : t("toolInsert.tooLarge", { max: formatLengthsWithUnit([MAX_TOOL_INSERT_SIZE], unit)[0] });
  return null;
}

/**
 * A tool insert as a new shape, standing on the middle of the plate: the tray - a box with rounded corners
 * or a Gridfinity bin without a lip, filled to its top - with the pockets cut into its top as one extruded
 * sketch, the bevel round their rims as a body of its own, and the grip recesses as round holes (a cylinder
 * straight down, or half an ellipsoid for a round hollow, as deep as the pockets or as set for them) and the labels as texts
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
      ...gridfinityShapePatch(bin, { type: "bin", ...plan.cells, lip: false, magnets: settings.magnets, ...(settings.halfGrid ? { halfGrid: true } : {}) }),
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
  const depth = toolInsertPocketDepth(settings, plan);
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
  // A round hollow is the lower half of an ellipsoid as wide as the recess, its middle at the top and
  // its bottom on the pockets' floor, or at the recesses' own depth (Discussion #3249).
  const round = settings.gripShape === "round";
  const gripDepth = toolInsertGripDepth(settings, plan);
  const grips = toolInsertGripPlaces(settings, plan).map((grip) => canonicalizeShape({
    ...(round
      ? makeShapeFromAsset(asset("sphere"), { x: grip.x, z: grip.z, elevation: plan.height - gripDepth }, { width: settings.gripDiameter, depth: settings.gripDiameter, height: 2 * gripDepth })
      : makeShapeFromAsset(asset("cylinder"), { x: grip.x, z: grip.z, elevation: plan.height - gripDepth }, { width: settings.gripDiameter, depth: settings.gripDiameter, height: gripDepth + POCKET_OVERSHOOT })),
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

/** A flat piece with rounded corners, its middle at `x` and the plate's middle line. */
function flatPiece(x: number, size: { width: number; depth: number; height: number }, radius: number) {
  const at = { x, z: 0, elevation: 0 };
  return radius > 0 ? makeShapeFromAsset(asset("roundedBox"), at, { ...size, cornerFillet: radius, topBottomFillet: 0 }) : makeShapeFromAsset(asset("box"), at, size);
}

/**
 * The test print of a tool insert (Discussion #2427, toolInsertTest.ts) as a new shape: a plate with the pockets and the
 * grip recesses cut right through and the labels engraved, a frame of the insert's outside edge, or a bundle of both,
 * clear of each other. Like the insert, each piece is a group that can be opened. It keeps no settings, as it is not the insert.
 * Throws with a sentence when the insert itself could not be made.
 */
export async function toolInsertTestShape(outline: PocketOutline, input: ToolInsertSettings, wanted: Partial<ToolInsertTest>, triangleLimit: number, signal?: AbortSignal): Promise<WorkplaneShape> {
  const settings = normalizeToolInsertSettings(input);
  const test = normalizeToolInsertTest(wanted);
  await loadToolInsertLabelFonts(settings.labels);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const { plate, frame, insert, labelled } = toolInsertTestPlan(outline, settings, test);
  const problem = toolInsertProblemText(insert, labelled);
  if (problem) throw new Error(problem);
  const height = test.thickness;
  // Through the piece, and a little past both its faces.
  const through = { height: height + 2 * POCKET_OVERSHOOT, elevation: -POCKET_OVERSHOOT };
  const build = async (parts: WorkplaneShape[], name: string) => {
    const result = await buildGroupedShapeOffThread(parts, triangleLimit, signal);
    if (!result.group) throw new Error(result.failureNotice || t("toolInsert.testFailed"));
    return canonicalizeShape({ ...result.group, id: createLocalId("tool-insert-test"), name, color: TOOL_INSERT_COLOR, groupOperation: "group", elevation: 0 });
  };
  const pieces: WorkplaneShape[] = [];
  if (plate) {
    const tray = canonicalizeShape({ ...flatPiece(0, { width: plate.width, depth: plate.depth, height }, plate.radius), id: createLocalId("tool-insert-tray"), name: "Insert tray", color: TOOL_INSERT_COLOR });
    const pocketBody = await cadShapeFromSketchProfile(pocketSketchProfile(plate, plate.centre, createLocalId), through.height);
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const pocket = canonicalizeShape({ ...pocketBody, id: createLocalId("tool-insert-pocket"), name: "Insert pockets", color: TOOL_INSERT_COLOR, hole: true, elevation: through.elevation });
    // A round hollow is as wide at the insert's top as a straight recess, and the plate is the insert's top.
    const grips = plate.grips.map((grip) => canonicalizeShape({
      ...makeShapeFromAsset(asset("cylinder"), { x: grip.x - plate.centre.x, z: grip.y - plate.centre.y, elevation: through.elevation }, { width: settings.gripDiameter, depth: settings.gripDiameter, height: through.height }),
      id: createLocalId("tool-insert-grip"),
      name: "Grip recess",
      hole: true,
    }));
    // No deeper than half the plate, so no letter falls out of it.
    const engraved = Math.min(settings.labelDepth, height / 2);
    const texts = plate.labels.map((place) => canonicalizeShape({
      ...place.shape,
      id: createLocalId("tool-insert-label"),
      name: place.label.text.trim(),
      color: TOOL_INSERT_COLOR,
      hole: true,
      height: engraved + POCKET_OVERSHOOT,
      x: place.x - plate.centre.x,
      z: place.y - plate.centre.y,
      elevation: height - engraved,
      rotation: place.label.turned ? 90 : 0,
    }));
    pieces.push(await build([tray, pocket, ...grips, ...texts], "Insert test print"));
  }
  if (frame) {
    const edge = canonicalizeShape({ ...flatPiece(0, { width: frame.width, depth: frame.depth, height }, frame.radius), id: createLocalId("tool-insert-tray"), name: "Insert tray", color: TOOL_INSERT_COLOR });
    const inner = { width: frame.width - 2 * frame.rail, depth: frame.depth - 2 * frame.rail, height: through.height };
    const inside = canonicalizeShape({ ...flatPiece(0, inner, Math.max(0, frame.radius - frame.rail)), id: createLocalId("tool-insert-inside"), color: TOOL_INSERT_COLOR, hole: true, elevation: through.elevation });
    pieces.push(await build([edge, inside], "Insert test frame"));
  }
  if (pieces.length === 1) return pieces[0];
  // Beside each other, or one in front of the other where that keeps the longer side shorter: so they fit a printer's bed.
  const across = plate!.width + frame!.width + TOOL_INSERT_TEST_GAP;
  const along = plate!.depth + frame!.depth + TOOL_INSERT_TEST_GAP;
  const beside = Math.max(across, plate!.depth, frame!.depth) <= Math.max(along, plate!.width, frame!.width);
  const shift = beside ? { x: pieces[1].x + across - (plate!.width + frame!.width) / 2 } : { z: pieces[1].z + along - (plate!.depth + frame!.depth) / 2 };
  const bundle = groupedShape([pieces[0], canonicalizeShape({ ...pieces[1], ...shift })]);
  if (!bundle) throw new Error(t("toolInsert.testFailed"));
  return canonicalizeShape({ ...bundle, id: createLocalId("tool-insert-test"), name: "Insert test print", color: TOOL_INSERT_COLOR, groupOperation: "bundle", x: 0, z: 0, elevation: 0 });
}

/**
 * The coloured inlays of a tool insert (Discussion #2427, toolInsertInlay.ts) as a new shape: one exact body for each
 * pocket, its outline set in by the gap, flat on the plate where the pocket lies in the insert, with the thin plate round
 * them when it is asked for. Several pieces come as a bundle, which keeps their colours. Throws with a sentence when the
 * insert itself could not be made, or when a pocket is too narrow to leave anything of its piece.
 */
export async function toolInsertInlayShape(outline: PocketOutline, input: ToolInsertSettings, wanted: Partial<ToolInsertInlay>, triangleLimit: number, signal?: AbortSignal): Promise<WorkplaneShape> {
  const settings = normalizeToolInsertSettings(input);
  const inlay = normalizeToolInsertInlay(wanted);
  // The plate has the openings alone: a grip recess beside a piece would be a hole nobody asked for.
  const test = normalizeToolInsertTest({ part: "pockets", thickness: inlay.thickness, pockets: inlay.pockets, grips: false, labels: false });
  await loadToolInsertLabelFonts(settings.labels);
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const { plate, insert, labelled } = toolInsertTestPlan(outline, settings, test);
  const problem = toolInsertProblemText(insert, labelled);
  if (problem) throw new Error(problem);
  const runtime = await getManifoldRuntime();
  const numbers = numberedPockets(outline.rings);
  const pieces: WorkplaneShape[] = [];
  for (const ring of plate!.rings) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const profile = pocketSketchProfile({ rings: [ring] }, plate!.centre, createLocalId);
    const inset = { distance: inlay.gap, radius: 0 };
    if (inlay.gap > 0 && !insetSketchProfile(runtime, profile, inset)) throw new Error(t("toolInsert.inlayNarrow", { number: numbers.indexOf(outline.rings.indexOf(ring)) + 1 }));
    const body = await cadShapeFromSketchProfile(inlay.gap > 0 ? { ...profile, inset } : profile, inlay.thickness);
    pieces.push(canonicalizeShape({ ...body, id: createLocalId("tool-insert-inlay"), name: "Insert inlay", color: TOOL_INSERT_INLAY_COLOR, elevation: 0 }));
  }
  if (inlay.plate) pieces.unshift(await toolInsertTestShape(outline, settings, test, triangleLimit, signal));
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  if (pieces.length === 1) return canonicalizeShape({ ...pieces[0], x: 0, z: 0 });
  const bundle = groupedShape(pieces);
  if (!bundle) throw new Error(t("toolInsert.inlayFailed"));
  return canonicalizeShape({ ...bundle, id: createLocalId("tool-insert-inlay"), name: "Insert inlays", color: TOOL_INSERT_INLAY_COLOR, groupOperation: "bundle", x: 0, z: 0, elevation: 0 });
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
