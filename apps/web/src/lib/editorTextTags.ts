import * as THREE from "three";
import { withNewName } from "@/lib/shapeCatalog";
import { t } from "@/lib/i18n";
import { quaternionForShape } from "@/lib/geometryRotation";
import { iconEarOffset, sketchOutlineBounds } from "@/lib/sketchKeyring";
import { flushLayersFor, nameTagOffsets, textLayerShapes, textLayersOf, type NameTagKeyring, type TagFlush, type TextLayer, type TextLayerStack } from "@/lib/textLayers";
import { refilledTextPatch, textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { ICON_TAG_LAYERS, iconLayerElevations, iconLayerKeyrings, iconLayerProfile, iconLayersOf, iconSourceProfile, iconTagGrid, isIconLayerBody, MAX_ICON_TAG_WIDTH, MIN_ICON_TAG_WIDTH, normalizeIconTagCount, scaledIconProfile, type IconLayerStack, type IconTagPlace } from "@/lib/iconTag";
import { shapeBedFootprint } from "@/lib/printBed";
import { freeKeyringAt, freeKeyringCenter, freeKeyringExtent, KEYRING_HOLE_EDGE_DISTANCE, keyringEarRadius, MAX_KEYRING_DIAMETER, MIN_KEYRING_DIAMETER } from "@/lib/textGeometry";
import { canonicalizeShape, cloneWorkplaneShapeTreeWithFreshIds, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import { carryShapePivot } from "@/lib/rotationPivot";
import { holdsShapeLock } from "@/lib/shapeLock";
import { createLocalId, localIdBase } from "@/lib/localIds";
import { importedShapeFromSvg } from "@/lib/svgImport";
import { sketchProfileFromSvg, svgSketchMatchesMesh, svgSketchTrimmedInMesh } from "@/lib/svgSketch";
import { sampledPath, strokedSketchProfile } from "@/lib/sketchStroke";
import { orderedCadSketchPaths } from "@/lib/sketchCadProfile";
import { DEFAULT_TEXT_LOGO_COLOR, DEFAULT_TEXT_LOGO_SIZE, normalizedLogoRings } from "@/lib/textLogo";
import { sketchBackInfo } from "@/lib/flushSketch";
import { cloneSketchProfile } from "@/lib/sketchSmoothHandles";
import { normalizeTagBack, tagBackDepthFor } from "@/lib/tagBack";
import { loadGlyphsForText } from "@/lib/textFonts";
import type { FreeKeyring, SketchProfile, TagBack, TagCable, TextLogo, WorkplaneShape } from "@/types/layerling";
import { getManifoldRuntime } from "@/lib/editorMeshCore";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import { iconFileName } from "@/lib/pictureIcon";
import { isSurfacePatternBundle } from "@/lib/surfaceTextureShape";
import type { ManifoldToplevel } from "manifold-3d";

/**
 * How far a layer's middle stands off the icon's middle: a body stands by the middle of its extent. A layer widened
 * with round corners reaches as far on every side, and only its ear moves the middle (iconEarOffset); one widened with
 * sharp or cut corners reaches further past a sharp point of the icon than past a flat side, so its middle moves by
 * that too, and the icon would sit off the middle of its border.
 */
function iconLayerMiddleOffset(runtime: ManifoldToplevel | null, area: SketchProfile, layer: TextLayer, hole: NonNullable<SketchProfile["keyring"]> | undefined): { x: number; z: number } {
  const roundOffset = () => (hole?.ear ? iconEarOffset(area, layer.grow, hole) : { x: 0, z: 0 });
  const join = layer.join ?? "round";
  if (!runtime || !(layer.grow > 0) || join === "round") return roundOffset();
  const bounds = sketchOutlineBounds(area);
  const grown = strokedSketchProfile(runtime, { points: area.points, segments: area.segments, stroke: { width: layer.grow, align: "grow", join, cap: "flat" } });
  const plate = grown ? sketchOutlineBounds(grown) : null;
  if (!bounds || !plate) return roundOffset();
  const full = { ...plate };
  if (hole?.ear) {
    const radius = keyringEarRadius(hole.diameter);
    const ear = hole.free ? freeKeyringExtent(hole.diameter, hole.free) : { minX: -radius, maxX: radius, minZ: -radius, maxZ: radius };
    full.minX = Math.min(full.minX, hole.x + ear.minX);
    full.maxX = Math.max(full.maxX, hole.x + ear.maxX);
    full.minZ = Math.min(full.minZ, hole.z + ear.minZ);
    full.maxZ = Math.max(full.maxZ, hole.z + ear.maxZ);
  }
  return { x: (full.minX + full.maxX) / 2 - (bounds.minX + bounds.maxX) / 2, z: (full.minZ + full.maxZ) / 2 - (bounds.minZ + bounds.maxZ) / 2 };
}

/**
 * The settings panel offers wrapping only where it is what people want: an
 * imported outline or model (an SVG above all), text and a sketch body. On a
 * box, a cylinder or a gear the card was only in the way; through MCP any
 * body can still be wrapped.
 */
/** A text, or a stack of text layers, that the layers card (#215) can work on. */
export function offersTextLayers(shape: WorkplaneShape | null | undefined) {
  // A tag of locked shape (#1277) keeps its words and layers: the card's change was refused only on commit.
  if (!shape || shape.locked || holdsShapeLock(shape) || shape.importedMesh || shape.cadBrep) return false;
  if (shape.kind === "text") return !shape.cylinderWrap;
  return Boolean(shape.layeredText && shape.groupOperation === "bundle" && shape.groupedShapes?.length);
}

/**
 * The text and layers a shape stands for: a plain text is one layer of itself; a layered-text
 * bundle is read from its parts as they stand in the world. Null for anything else.
 */
export function textLayerStack(shape: WorkplaneShape): TextLayerStack | null {
  if (shape.kind === "text") {
    return textLayersOf([shape.hidden ? { ...shape, hidden: false } : shape]);
  }
  if (!shape.layeredText || !shape.groupedShapes?.length) return null;
  return textLayersOf(restoreGroupedChildren(shape.hidden ? { ...shape, hidden: false } : shape).map(tagLayerUnderTexture));
}

/**
 * A layer of a name tag or an icon tag as the tag reads it (Discussion #1692). A layer opened and given a step of its
 * own - a surface texture, rounded or bevelled edges - is no longer the sketch or text the tag is read from, so it is
 * read by the body it was before that first step, which the step keeps; anything else as it is.
 */
export function tagLayerUnderTexture(shape: WorkplaneShape): WorkplaneShape {
  const first = shape.edgeTreatmentHistory?.[0];
  return first ? restoreShapeBeforeEdgeTreatment(shape, first) : shape;
}

/** How the tag it replaces was drawn and filed (a material look, see-through, its list folder): built again, it lost them. */
function keptLooks(keep: Partial<Pick<WorkplaneShape, "finish" | "transparent" | "listFolder">>): Partial<WorkplaneShape> {
  return {
    ...(keep.finish !== undefined ? { finish: keep.finish } : {}),
    ...(keep.transparent !== undefined ? { transparent: keep.transparent } : {}),
    ...(keep.listFolder !== undefined ? { listFolder: keep.listFolder } : {}),
  };
}

/**
 * A text's layers as one shape: a bundle flagged as layered text, or, with one layer only, that
 * text itself. `keepId` and `name` carry over from the shape it replaces.
 */
export function layeredTextShape(source: WorkplaneShape, layers: readonly TextLayer[], ids: (string | undefined)[], keepId: string, keep: Pick<WorkplaneShape, "locked" | "hidden" | "name" | "pinnedSizes" | "pinnedSelections"> & Partial<Pick<WorkplaneShape, "finish" | "transparent" | "listFolder">>, previousText?: string, keyring: NameTagKeyring | null = null, flush: TagFlush | null = null, back: TagBack | null = null, keyring2: NameTagKeyring | null = null): WorkplaneShape {
  const words = (source.text ?? "TEXT").trim() || "Text";
  // The stack is named after its words unless somebody gave it a name of its own.
  const theirs = (keep as WorkplaneShape).nameTyped === true;
  const name = !theirs && (!keep.name || keep.name === "Bundle" || keep.name === "Text" || keep.name === previousText) ? words : keep.name;
  const parts = textLayerShapes({ ...source, hidden: false, locked: false }, layers, ids, keyring, flush, back, keyring2);
  const preserve = (rebuilt: WorkplaneShape) => canonicalizeShape(carryShapePivot(keep as WorkplaneShape, carryPreservedShapeMetadata(keep as WorkplaneShape, rebuilt)));
  if (parts.length === 1) return preserve({ ...withNewName(parts[0], name), id: keepId, locked: keep.locked, hidden: keep.hidden, pinnedSizes: keep.pinnedSizes, pinnedSelections: keep.pinnedSelections, ...keptLooks(keep) });
  const group = groupedShape(parts);
  if (!group) throw new Error("Could not build the text layers");
  return preserve({ ...group, id: keepId, name, groupOperation: "bundle", layeredText: true, locked: keep.locked, hidden: keep.hidden, pinnedSizes: keep.pinnedSizes, pinnedSelections: keep.pinnedSelections, ...keptLooks(keep) });
}

/**
 * The name tag panel (#215): the letters of a stack with other words, another font or another
 * letter size. New words or another font keep the letter size, so a tag grows with its name.
 */
export function nameTagSource(source: WorkplaneShape, change: { text?: string; font?: string; letterSize?: number; vertical?: boolean; /** The name on two lines, broken at the first space (Discussion #2604). */ twoLines?: boolean; /** The layers under the letters as a rectangle (Discussion #2604). */ plate?: boolean; logo?: TextLogo | null; /** A cable channel on the underside (Discussion #2887), or none (null). */ cable?: TagCable | null }): WorkplaneShape {
  const next = {
    ...source,
    // A logo beside the letters (Discussion #2604), or none: the box makes room for it at the same letter size.
    ...(change.logo !== undefined ? { textLogo: change.logo ? { ...change.logo, draw: "with" as const } : undefined } : {}),
    ...(change.text !== undefined ? { text: change.text } : {}),
    ...(change.font !== undefined ? { font: change.font } : {}),
    // Vertical letters (#981): the tag turns upright and keeps its letter size.
    ...(change.vertical !== undefined ? { textVertical: change.vertical || undefined } : {}),
    // Two lines (Discussion #2604) keep the letter size too: the box grows deeper and narrower.
    ...(change.twoLines !== undefined ? { textTwoLines: change.twoLines || undefined } : {}),
    ...(change.plate !== undefined ? { textPlate: change.plate || undefined } : {}),
    ...(change.cable !== undefined ? { textCable: change.cable ?? undefined } : {}),
  };
  if (change.text === undefined && change.font === undefined && change.letterSize === undefined && change.vertical === undefined && change.twoLines === undefined && change.plate === undefined && change.logo === undefined) return next;
  // An emptied tag keeps its letter size (textLetterSizePatch), and gets it back with the next words (Discussion #2397).
  return { ...next, ...textLetterSizePatch(next, change.letterSize ?? textLetterSize(source)), ...refilledTextPatch(source, next) };
}

/**
 * A tag that gets text on its back: a cable channel kept for later goes, where upright letters do not cut it (the panel
 * hides it there). One that is cut stays, and the two are refused together.
 */
export function tagSourceForBack(source: WorkplaneShape): WorkplaneShape {
  return source.textCable && source.textVertical ? nameTagSource(source, { cable: null }) : source;
}

/**
 * The panel's name list (#215): one tag per name like the given stack, at its letter size, in
 * rows and columns from the place of the first, which takes `first`'s id and its layers' ids.
 */
export function nameTagsFor(
  stack: { source: WorkplaneShape; layers: readonly TextLayer[]; keyring: NameTagKeyring | null; keyring2?: NameTagKeyring | null; flush?: TagFlush | null; back?: TagBack | null },
  names: readonly string[],
  gap: number,
  first: { id: string; ids: string[] },
  looks: Partial<Pick<WorkplaneShape, "finish" | "transparent" | "listFolder">> = stack.source,
): WorkplaneShape[] {
  const tags = names.map((name, index) => layeredTextShape(
    nameTagSource(stack.source, { text: name }),
    stack.layers,
    index === 0 ? first.ids : [],
    index === 0 ? first.id : createLocalId("text-tag"),
    { locked: false, hidden: false, name, ...keptLooks(looks) },
    stack.source.text,
    stack.keyring,
    stack.flush ?? null,
    stack.back ?? null,
    stack.keyring2 ?? null,
  ));
  // Every tag is as wide as its name; the rows take the widest and deepest.
  const width = Math.max(...tags.map(shapeWidth));
  const depth = Math.max(...tags.map(shapeDepth));
  const columns = Math.max(1, Math.round(Math.sqrt((tags.length * (depth + gap)) / (width + gap))));
  const offsets = nameTagOffsets(tags.length, width, depth, gap, columns);
  return tags.map((tag, index) => (index === 0 ? tag : canonicalizeShape({ ...tag, x: tag.x + offsets[index].x, z: tag.z + offsets[index].z })));
}

/**
 * The icon tag: a sketch body (an imported SVG above all) or a stack of its layers that the icon
 * tag card can work on. A revolved sketch, a group or a locked body has no such card.
 */
export function offersIconLayers(shape: WorkplaneShape | null | undefined) {
  if (!shape || shape.locked || holdsShapeLock(shape) || shape.cylinderWrap) return false;
  if (isIconLayerBody(shape)) return !shape.edgeTreatments?.length;
  return Boolean(shape.layeredIcon && shape.groupOperation === "bundle" && shape.groupedShapes?.length);
}

/** The icon and layers a shape stands for: a sketch body is one layer of itself; an icon tag is read from its parts. */
export function iconLayerStack(shape: WorkplaneShape): IconLayerStack | null {
  if (isIconLayerBody(shape)) return iconLayersOf([shape.hidden ? { ...shape, hidden: false } : shape]);
  if (!shape.layeredIcon || !shape.groupedShapes?.length) return null;
  return iconLayersOf(restoreGroupedChildren(shape.hidden ? { ...shape, hidden: false } : shape).map(tagLayerUnderTexture));
}

/**
 * The icon's outline as an area at the width asked for: a drawing made of lines becomes the area
 * of its line first, so every layer can take a "Wider" line round it. `width` is the icon's,
 * `currentWidth` how wide the outline comes out as it is.
 */
export async function iconTagArea(source: SketchProfile, currentWidth: number, width: number) {
  let area: SketchProfile = { points: source.points, segments: source.segments };
  if (source.stroke) {
    const stroked = strokedSketchProfile(await getManifoldRuntime(), source);
    if (!stroked) throw new Error(t("sketch.strokeEmpty"));
    area = { points: stroked.points, segments: stroked.segments };
  }
  const wanted = Math.min(MAX_ICON_TAG_WIDTH, Math.max(MIN_ICON_TAG_WIDTH, width));
  return scaledIconProfile(area, wanted / Math.max(1e-6, currentWidth));
}

/**
 * An icon's layers as one shape, standing at `place`: each layer a sketch body built by the CAD
 * kernel, centred on the icon's middle, the bottom one on the place's elevation and each next
 * on the one below; a bundle flagged as an icon tag, or with one layer only, that body itself.
 */
export async function layeredIconShape(area: SketchProfile, layers: readonly TextLayer[], place: IconTagPlace, ids: (string | undefined)[], keepId: string, keep: Pick<WorkplaneShape, "locked" | "hidden" | "name" | "pinnedSizes" | "pinnedSelections"> & Partial<Pick<WorkplaneShape, "finish" | "transparent" | "listFolder">>, keyring: NameTagKeyring | null = null, flush: TagFlush | null = null, back: TagBack | null = null, previous: readonly WorkplaneShape[] = []): Promise<WorkplaneShape> {
  const name = keep.name || "Icon tag";
  // The place is the middle of the underside; the layers stack along the tag's own up, out of a side face too (#696).
  const turn = quaternionForShape(place);
  const mirrorXSign = place.mirrorX ? -1 : 1;
  const mirrorZSign = place.mirrorZ ? -1 : 1;
  const mirrorFlags = {
    ...(place.mirrorX ? { mirrorX: true } : {}),
    ...(place.mirrorY ? { mirrorY: true } : {}),
    ...(place.mirrorZ ? { mirrorZ: true } : {}),
  };
  const up = new THREE.Vector3(0, place.mirrorY ? -1 : 1, 0).applyQuaternion(turn);
  // Laid in flush (#215), every layer above the bottom one is as high as the depth and ends on the bottom layer's top.
  const flushes = flushLayersFor(layers, flush);
  const depth = flushes[0]?.depth;
  const below = iconLayerElevations(layers, 0, depth);
  const heightOf = (index: number) => (depth !== undefined && index < layers.length - 1 ? depth : layers[index].height);
  // The kernel measures layers widened with sharp or cut corners, for the key ring hole and the layers' middles.
  const runtime = layers.some((layer) => layer.grow > 0 && (layer.join ?? "round") !== "round") ? await getManifoldRuntime() : null;
  const holes = iconLayerKeyrings(area, layers, keyring, runtime);
  // Text on the back (tagBack.ts) on the bottom layer, as deep as that layer allows under a flush pocket.
  const bottomIndex = layers.length - 1;
  const backRead = back ? normalizeTagBack(back) : undefined;
  const backSunk = backRead ? { ...backRead, depth: tagBackDepthFor(backRead.depth, layers[bottomIndex].height, flushes[bottomIndex]?.depth ?? 0) } : undefined;
  if (backSunk) {
    delete backSunk.clipped;
    delete backSunk.fitted;
  }
  // Where the fill stands against the icon's middle, whether the text was made smaller to fit and whether letters past
  // the outline were cut off all the same (the card says so).
  // Kana or kanji on the back: the CAD body below is baked once, so its letters must be here first, or "?" stays in it for good.
  if (backSunk) await loadGlyphsForText(backSunk.text, backSunk.font);
  const backInfo = backSunk ? sketchBackInfo(await getManifoldRuntime(), iconLayerProfile(area, layers[bottomIndex], holes[bottomIndex], undefined, backSunk)) : null;
  const backText = backSunk ? { ...backSunk, ...(backInfo?.clipped ? { clipped: true } : {}), ...(backInfo?.size !== undefined ? { fitted: backInfo.size } : {}) } : undefined;
  // A layer the change leaves as it was (the same outline, height and place) is taken over as it is, not built again:
  // text typed on the back then builds the bottom layer only.
  const before = new Map(previous.filter((part) => !part.sketchProfile?.backFill).map((part) => [localIdBase(part.id), part]));
  const parts = await Promise.all(layers.map(async (layer, index) => {
    const height = heightOf(index);
    const profile = iconLayerProfile(area, layer, holes[index], flushes[index], index === bottomIndex ? backText : undefined);
    // A body stands by the middle of its extent: the layer with the ear is moved back so that the icon stays where it was.
    const hole = holes[index];
    const earOffset = iconLayerMiddleOffset(runtime, area, layer, hole);
    const middle = new THREE.Vector3(earOffset.x * mirrorXSign, 0, earOffset.z * mirrorZSign).applyQuaternion(turn)
      .add(new THREE.Vector3(place.x, place.elevation, place.z))
      .addScaledVector(up, below[index] + height / 2);
    const elevation = Math.round((middle.y - height / 2) * 1000) / 1000;
    const old = ids[index] ? before.get(localIdBase(ids[index]!)) : undefined;
    const same = (a: number, b: number | undefined) => Math.abs(a - (b ?? 0)) < 1e-6;
    if (old?.sketchProfile && !old.edgeTreatments?.length && !old.edgeTreatmentHistory?.length && !isSurfacePatternBundle(old)
      && Boolean(old.mirrorX) === Boolean(place.mirrorX) && Boolean(old.mirrorY) === Boolean(place.mirrorY) && Boolean(old.mirrorZ) === Boolean(place.mirrorZ)
      && !old.surfaceTexture && !old.paint?.length && !profile.back
      && old.height === height && same(middle.x, old.x) && same(middle.z, old.z) && same(elevation, old.elevation)
      && same(place.rotation, old.rotation) && same(place.rotationX, old.rotationX) && same(place.rotationZ, old.rotationZ)
      && JSON.stringify(cloneSketchProfile(profile)) === JSON.stringify(old.sketchProfile)) {
      return canonicalizeShape({ ...old, id: ids[index] ?? old.id, hidden: false, locked: false, name: layers.length > 1 ? `${name} ${index + 1}` : name, color: layer.color, hole: false });
    }
    const built = await cadShapeFromSketchProfile(profile, height);
    return canonicalizeShape({
      ...built,
      id: ids[index] ?? createLocalId("icon-layer"),
      name: layers.length > 1 ? `${name} ${index + 1}` : name,
      color: layer.color,
      hole: false,
      x: middle.x,
      z: middle.z,
      elevation: Math.round((middle.y - height / 2) * 1000) / 1000,
      rotation: place.rotation,
      rotationX: place.rotationX,
      rotationZ: place.rotationZ,
      ...mirrorFlags,
    });
  }));
  if (backText?.fill && backText.depth > 0 && backInfo && !backInfo.empty) {
    // The fill: the back text alone in its own colour, from the underside up as deep as the text is sunk in. Its
    // body is the letters' block, which is centred on the icon's middle, so it stands on the place itself.
    const height = backText.depth;
    // The fill has the bottom layer's outline, key ring hole and all, so its letters are cut off where the layer's are.
    const built = await cadShapeFromSketchProfile(iconLayerProfile(area, layers[bottomIndex], holes[bottomIndex], undefined, backText, true), height);
    const offset = backInfo?.offset ?? { x: 0, z: 0 };
    const middle = new THREE.Vector3(offset.x * mirrorXSign, 0, offset.z * mirrorZSign).applyQuaternion(turn)
      .add(new THREE.Vector3(place.x, place.elevation, place.z))
      .addScaledVector(up, height / 2);
    parts.push(canonicalizeShape({
      ...built,
      id: `${localIdBase(parts[bottomIndex].id)}-back`,
      name: `${name} back`,
      color: backText.fill,
      hole: false,
      x: middle.x,
      z: middle.z,
      elevation: Math.round((middle.y - height / 2) * 1000) / 1000,
      rotation: place.rotation,
      rotationX: place.rotationX,
      rotationZ: place.rotationZ,
      ...mirrorFlags,
    }));
  }
  const preserve = (rebuilt: WorkplaneShape) => canonicalizeShape(carryShapePivot(keep as WorkplaneShape, carryPreservedShapeMetadata(keep as WorkplaneShape, rebuilt)));
  if (parts.length === 1) return preserve({ ...withNewName(parts[0], name), id: keepId, locked: keep.locked, hidden: keep.hidden, pinnedSizes: keep.pinnedSizes, pinnedSelections: keep.pinnedSelections, ...keptLooks(keep) });
  const group = groupedShape(parts);
  if (!group) throw new Error("Could not build the icon layers");
  return preserve({ ...group, id: keepId, name, groupOperation: "bundle", layeredIcon: true, locked: keep.locked, hidden: keep.hidden, pinnedSizes: keep.pinnedSizes, pinnedSelections: keep.pinnedSelections, ...keptLooks(keep) });
}

/**
 * The tag with its layers in new colours and nothing else changed (Discussion #1999): `ids` are the
 * layers' ids from the top down as the stack reads them, `layers` their new settings. The stack reads
 * the parts as they stand loose, whose ids grew a suffix of their own from the one in the tag
 * (localIdBase): a part is known by the id it came from. A layer with its pattern as a part of its
 * own takes the colour on its body; the pattern keeps its own.
 */
export function recoloredTagLayers(tag: WorkplaneShape, ids: readonly string[], layers: readonly TextLayer[]): WorkplaneShape {
  const colorOf = new Map(ids.map((id, index) => [localIdBase(id), layers[index]?.color]));
  const paint = (part: WorkplaneShape): WorkplaneShape => {
    // The logo's part has the logo's colour, and back text fills have their own, not a layer's.
    if (part.textLogo?.draw === "only" || part.textBackFill || part.sketchProfile?.backFill) return part;
    const color = colorOf.get(localIdBase(part.id));
    if (!color || color === part.color) return part;
    if (isSurfacePatternBundle(part)) {
      const [body, ...rest] = part.groupedShapes!;
      return canonicalizeShape({ ...part, color, groupedShapes: [{ ...body, color }, ...rest] });
    }
    return canonicalizeShape({ ...part, color });
  };
  if (!tag.groupedShapes?.length) return paint(tag);
  return canonicalizeShape({ ...tag, groupedShapes: tag.groupedShapes.map(paint) });
}

/**
 * Copies of a tag in a grid on the plate (the icon tag's count): `count` of them centred on the
 * plate's middle, as many to a row as its width takes, the first being the tag itself. `middle` is
 * where that plate's middle lies: on plate 2 and on not at 0, 0 (Antigravity round 27).
 */
export function iconTagCopies(tag: WorkplaneShape, count: number, plate: { width: number; depth: number }, middle: { x: number; z: number } = { x: 0, z: 0 }): WorkplaneShape[] {
  const footprint = shapeBedFootprint(tag);
  const size = { width: footprint.maxX - footprint.minX, depth: footprint.maxZ - footprint.minZ };
  // The grid places footprints; the tag's own point may sit off the middle of its footprint.
  const offsetX = tag.x - (footprint.minX + footprint.maxX) / 2;
  const offsetZ = tag.z - (footprint.minZ + footprint.maxZ) / 2;
  return iconTagGrid(normalizeIconTagCount(count), size, plate).map((spot, index) => canonicalizeShape({
    ...(index === 0 ? tag : cloneWorkplaneShapeTreeWithFreshIds(tag, `copy${index}`)),
    hidden: false,
    locked: false,
    x: Math.round((middle.x + spot.x + offsetX) * 1000) / 1000,
    z: Math.round((middle.z + spot.z + offsetZ) * 1000) / 1000,
  }));
}

/**
 * An SVG file's icon as an area `width` mm wide, and the name a tag of it takes - the file's.
 * As the import does (#197), a drawing the kernel builds differently from the mesh is refused; for
 * the outline traced from a PNG or JPG (`traced`) the message speaks of the picture (Discussion #1997).
 */
export async function svgIconArea(fileName: string, text: string, width: number, traced = false) {
  const unreadable = () => new Error(t(traced ? "iconTag.pictureUnreadable" : "iconTag.unreadable"));
  const smoothed = sketchProfileFromSvg(text);
  if (!smoothed) throw unreadable();
  const mesh = { ...importedShapeFromSvg(fileName, text), mirrorZ: true };
  const read = async (profile: SketchProfile) => {
    const probe = await cadShapeFromSketchProfile(profile, 1).catch(() => null);
    if (!probe) return null;
    return svgSketchMatchesMesh(probe, mesh) || svgSketchTrimmedInMesh(await getManifoldRuntime(), profile, probe, mesh) ? { profile, width: probe.width } : null;
  };
  // Where smoothing its joins moves the outline too far, as drawn, like the import.
  let icon = await read(smoothed);
  const drawn = icon ? null : sketchProfileFromSvg(text, true);
  if (drawn && JSON.stringify(drawn) !== JSON.stringify(smoothed)) icon = await read(drawn);
  if (!icon) throw unreadable();
  const area = await iconTagArea(iconSourceProfile(icon.profile), icon.width, width);
  return { area, name: iconFileName(fileName) || "Icon tag" };
}

/**
 * A logo for a name tag (Discussion #2604) from an SVG file's text, or the outline traced from a picture: read as the
 * icon tag reads it, its outline's rings brought to its longer side 1. `keep` carries over the logo it replaces - its
 * place, size and colour - so another file only changes the outline.
 */
export async function textLogoFromSvg(fileName: string, text: string, traced: boolean, keep?: TextLogo | null): Promise<TextLogo> {
  const { area, name } = await svgIconArea(fileName, text, 100, traced);
  const rings = normalizedLogoRings(orderedCadSketchPaths(area)
    .filter((path) => path.closed)
    .map((path) => sampledPath(path).map(({ x, z }) => [x, z] as [number, number])));
  if (!rings) throw new Error(t(traced ? "iconTag.pictureUnreadable" : "iconTag.unreadable"));
  return {
    rings,
    size: keep?.size ?? DEFAULT_TEXT_LOGO_SIZE,
    place: keep?.place ?? "left",
    draw: "with",
    color: keep?.color ?? DEFAULT_TEXT_LOGO_COLOR,
    name,
  };
}

/** An SVG file's text as a new icon tag in the start layers, `width` mm wide, standing on the plate's middle. */
export async function iconTagFromSvg(fileName: string, text: string, width: number, traced = false): Promise<WorkplaneShape> {
  const { area, name } = await svgIconArea(fileName, text, width, traced);
  return layeredIconShape(area, ICON_TAG_LAYERS, { x: 0, z: 0, elevation: 0, rotation: 0, rotationX: 0, rotationZ: 0 }, [], createLocalId("icon-tag"), { locked: false, hidden: false, name });
}

/** Where a key ring tab of its own (#598) holds its hole, seen from above in the world: the hole's middle, the way the tab runs to its straight end, how far, and the hole's size. */
export type KeyringTabPlace = { hole: { x: number; z: number }; direction: { x: number; z: number }; length: number; diameter: number };

/**
 * A key ring tab of its own (#598), for "Free" on the name tag and the icon tag: a plain group -
 * a capsule with the key ring hole cut through its round end - in the bottom layer's colour and
 * height, standing on the tag's floor. It is moved and turned like any other shape and then fixed
 * to the tag where it was put. Its measures are the side tab's (#215): as wide as the hole and a
 * 1.75 mm wall either side, a round end round the hole and a straight one `length` mm from the
 * hole's middle along `direction`.
 */
export function keyringTabAt(place: KeyringTabPlace, bottom: { color: string; height: number; elevation: number }, name: string): WorkplaneShape {
  const { hole, length, diameter } = place;
  const norm = Math.hypot(place.direction.x, place.direction.z) || 1;
  const along = { x: place.direction.x / norm, z: place.direction.z / norm };
  const radius = keyringEarRadius(diameter);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const base = { locked: false, hidden: false, rotation: 0, elevation: round(bottom.elevation), height: round(bottom.height) };
  // Built lying along +x with the hole's middle at the origin, from the far side of the round end
  // to the straight end; the whole tab is then turned, so its handles and its turn show the way it runs.
  const capsuleLength = length + radius;
  const capsule = canonicalizeShape({
    ...base,
    id: createLocalId("keyring-tab"),
    name,
    kind: "slot",
    color: bottom.color,
    hole: false,
    x: round((length - radius) / 2),
    z: 0,
    width: round(capsuleLength),
    depth: round(2 * radius),
    size: round(capsuleLength),
  });
  const cut = canonicalizeShape({
    ...base,
    id: createLocalId("keyring-hole"),
    name: "Hole",
    kind: "cylinder",
    color: bottom.color,
    hole: true,
    x: 0,
    z: 0,
    width: diameter,
    depth: diameter,
    size: diameter,
  });
  const group = groupedShape([capsule, cut]);
  if (!group) throw new Error("Could not build the key ring tab");
  const rotation = round(THREE.MathUtils.radToDeg(Math.atan2(-along.z, along.x)));
  // The tab turns about its own middle; it is put where its hole comes to lie on `hole`.
  const turned = new THREE.Vector3(-group.x, 0, -group.z).applyQuaternion(quaternionForShape({ rotation, rotationX: 0, rotationZ: 0 }));
  return canonicalizeShape({ ...group, id: createLocalId("keyring-tab"), name, color: bottom.color, keyringTab: true, rotation, x: round(hole.x - turned.x), z: round(hole.z - turned.z) });
}

/**
 * The tab "Free" puts beside a tag that has no free hole yet (#598): on the left of the tag,
 * pointing left, its hole's edge 2 mm beyond the tag's box and its straight end half its width
 * on the plate, as the side tab sits.
 */
export function keyringTabShape(tag: WorkplaneShape, bottom: { color: string; height: number; elevation: number }, diameter: number, name: string): WorkplaneShape {
  const footprint = shapeBedFootprint(tag);
  const radius = keyringEarRadius(diameter);
  const holeX = footprint.minX - KEYRING_HOLE_EDGE_DISTANCE - diameter / 2;
  const hole = { x: holeX, z: (footprint.minZ + footprint.maxZ) / 2 };
  return keyringTabAt({ hole, direction: { x: 1, z: 0 }, length: footprint.minX + radius - holeX, diameter }, bottom, name);
}

/** Where a key ring tab of its own holds its hole (#598), read from its parts as they stand; null when it is not one any more. */
export function keyringTabPlace(tab: WorkplaneShape): KeyringTabPlace | null {
  if (!tab.groupedShapes?.length) return null;
  const parts = restoreGroupedChildren(tab);
  const cut = parts.find((part) => part.hole);
  const capsule = parts.find((part) => !part.hole);
  if (!cut || !capsule) return null;
  const diameter = Math.min(MAX_KEYRING_DIAMETER, Math.max(MIN_KEYRING_DIAMETER, Math.min(shapeWidth(cut), shapeDepth(cut))));
  const way = { x: capsule.x - cut.x, z: capsule.z - cut.z };
  const apart = Math.hypot(way.x, way.z);
  // The straight end lies half the capsule's length beyond its middle.
  const turn = THREE.MathUtils.degToRad(capsule.rotation ?? 0);
  const direction = apart > 1e-6 ? { x: way.x / apart, z: way.z / apart } : { x: Math.cos(turn), z: -Math.sin(turn) };
  const length = Math.max(0, apart + shapeWidth(capsule) / 2);
  return { hole: { x: cut.x, z: cut.z }, direction, length, diameter };
}

/** A world point and direction in a tag's own frame about `origin` (#598): its turn and mirror taken off, seen from above. */
function intoFrame(origin: Pick<WorkplaneShape, "x" | "z" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorZ">, place: KeyringTabPlace) {
  const back = quaternionForShape(origin).invert();
  const sx = origin.mirrorX ? -1 : 1;
  const sz = origin.mirrorZ ? -1 : 1;
  const point = new THREE.Vector3(place.hole.x - origin.x, 0, place.hole.z - origin.z).applyQuaternion(back);
  const way = new THREE.Vector3(place.direction.x, 0, place.direction.z).applyQuaternion(back);
  return { center: { x: point.x * sx, z: point.z * sz }, angle: THREE.MathUtils.radToDeg(Math.atan2(way.z * sz, way.x * sx)) };
}

/** A free hole (#598) in a tag's own frame about `origin` back in the world, as a tab would hold it. */
function outOfFrame(origin: Pick<WorkplaneShape, "x" | "z" | "rotation" | "rotationX" | "rotationZ" | "mirrorX" | "mirrorZ">, center: { x: number; z: number }, free: FreeKeyring, diameter: number): KeyringTabPlace {
  const turn = quaternionForShape(origin);
  const sx = origin.mirrorX ? -1 : 1;
  const sz = origin.mirrorZ ? -1 : 1;
  const point = new THREE.Vector3(center.x * sx, 0, center.z * sz).applyQuaternion(turn);
  const radians = THREE.MathUtils.degToRad(free.angle);
  const way = new THREE.Vector3(Math.cos(radians) * sx, 0, Math.sin(radians) * sz).applyQuaternion(turn);
  return { hole: { x: origin.x + point.x, z: origin.z + point.z }, direction: { x: way.x, z: way.z }, length: free.length, diameter };
}

/** A name tag's free hole (#598) where the tab holds it: from the middle of its letters, kept to the nearest corner of their box. */
export function textFreeKeyring(letters: WorkplaneShape, place: KeyringTabPlace): FreeKeyring {
  const { center, angle } = intoFrame(letters, place);
  return freeKeyringAt(center, { width: shapeWidth(letters), depth: shapeDepth(letters) }, angle, place.length);
}

/** Where a name tag's free hole (#598) stands in the world, as a tab would hold it again. */
export function textFreeKeyringPlace(letters: WorkplaneShape, keyring: NameTagKeyring & { free: FreeKeyring }): KeyringTabPlace {
  const center = freeKeyringCenter(keyring.free, { width: shapeWidth(letters), depth: shapeDepth(letters) });
  return outOfFrame(letters, center, keyring.free, keyring.diameter);
}

/** An icon tag's free hole (#598) where the tab holds it: from the middle of the icon's box, kept to its nearest corner. */
export function iconFreeKeyring(area: SketchProfile, place: IconTagPlace, tab: KeyringTabPlace): FreeKeyring | null {
  const bounds = sketchOutlineBounds(area);
  if (!bounds) return null;
  const { center, angle } = intoFrame(place, tab);
  return freeKeyringAt(center, { width: bounds.maxX - bounds.minX, depth: bounds.maxZ - bounds.minZ }, angle, tab.length);
}

/** Where an icon tag's free hole (#598) stands in the world, as a tab would hold it again. */
export function iconFreeKeyringPlace(area: SketchProfile, place: IconTagPlace, keyring: NameTagKeyring & { free: FreeKeyring }): KeyringTabPlace | null {
  const bounds = sketchOutlineBounds(area);
  if (!bounds) return null;
  const center = freeKeyringCenter(keyring.free, { width: bounds.maxX - bounds.minX, depth: bounds.maxZ - bounds.minZ });
  return outOfFrame(place, center, keyring.free, keyring.diameter);
}

/**
 * The tag a key ring tab (#598) is fixed to when its panel's button is pressed: the
 * nearest name tag or icon tag that is neither locked nor hidden, measured between the middles
 * of their footprints. null when there is none.
 */
export function keyringTabTag(tab: WorkplaneShape, shapes: readonly WorkplaneShape[]): WorkplaneShape | null {
  const middle = (shape: WorkplaneShape) => {
    const footprint = shapeBedFootprint(shape);
    return { x: (footprint.minX + footprint.maxX) / 2, z: (footprint.minZ + footprint.maxZ) / 2 };
  };
  const from = middle(tab);
  let best: WorkplaneShape | null = null;
  let bestDistance = Infinity;
  for (const shape of shapes) {
    if (shape.id === tab.id || shape.locked || holdsShapeLock(shape) || shape.hidden || shape.groupOperation !== "bundle" || !(shape.layeredText || shape.layeredIcon)) continue;
    const to = middle(shape);
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    if (distance < bestDistance) {
      best = shape;
      bestDistance = distance;
    }
  }
  return best;
}
