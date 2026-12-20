import { ARCH_PART_FIELD_KEYS, ARCH_PART_LIMITS, ARCH_PART_MAX_TEXT, ARCH_PART_MODELS, archPartCutoutBuild, archPartHasCutout, archPartModelOf, archPartOffers, archPartNaturalSize, archPartOutlines, archPartScalePatch, normalizeArchPartScale } from "@/lib/archPartShape";
import { transformMesh } from "@/lib/editorMeshCore";
import { resizedShapeSize, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import { SURFACE_TEXTURE_MAX_EXCEPT_REGIONS, simplifySurfaceTextureOutline, surfaceTextureRegionPoint, type SurfaceTextureRegion } from "@/lib/surfaceTexture";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * An architectural part with the wall or roof it is glued on (see archPartShape.ts): the texture kept away from under it,
 * and the cutout that goes through the wall behind it.
 */

/** How far a part's outline may lie off the textured body's box and still count as on it, mm. */
const REACH = 2;

/** Whether an architectural part keeps a texture away from under it (see archPartTextureRegions). */
export function keepsTextureAway(shape: WorkplaneShape) {
  return shape.kind === "archPart" && !shape.hidden && !shape.hole && !shape.archPartCutout && shape.archPartPose !== "print" && shape.archPartSmoothTexture !== false;
}

/**
 * The regions a texture on a body leaves smooth for the architectural parts glued onto it (WorkplaneShape.kind
 * "archPart"): per part the outlines of its frame, sill and jambs on the plane it is glued on, grown by its glue clearance
 * (archPartOutlines), seen along the way its back faces - so the bricks or boards end cleanly round a window and it sits
 * on a smooth bed. `positions` are the body's triangles as the texture takes them (surfaceTextureInput, nine numbers
 * each): a region's points are measured from the middle of their box. Only parts whose outlines touch that box count.
 * They go to SurfaceTextureSettings.exceptRegions of every layer, and are worked out each time the texture is made,
 * where the parts stand then (like the masks, see surfaceTextureMasksFor).
 */
export function archPartTextureRegions(target: WorkplaneShape, shapes: readonly WorkplaneShape[], positions: ArrayLike<number>, onePerPart = false): SurfaceTextureRegion[] {
  if (positions.length < 9) return [];
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], positions[i + k]);
      hi[k] = Math.max(hi[k], positions[i + k]);
    }
  }
  const middle = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  const near = ([x, y, z]: readonly number[]) =>
    x >= lo[0] - REACH && x <= hi[0] + REACH && y >= lo[1] - REACH && y <= hi[1] + REACH && z >= lo[2] - REACH && z <= hi[2] + REACH;
  const regions: SurfaceTextureRegion[] = [];
  for (const shape of shapes) {
    if (shape.id === target.id || !keepsTextureAway(shape)) continue;
    const outlines = archPartOutlines(shape);
    if (!outlines.length) continue;
    // The part's own origin and the way up from it go along with the outlines, where it stands in the design.
    const placed = transformMesh({ name: "outline", vertices: [[0, 0, 0], [0, 1, 0], ...outlines.flat()], faces: [] }, shape).vertices;
    const [origin, up] = placed;
    const nx = up[0] - origin[0], ny = up[1] - origin[1], nz = up[2] - origin[2];
    const length = Math.hypot(nx, ny, nz);
    if (!(length > 1e-9)) continue;
    const normal: [number, number, number] = [nx / length, ny / length, nz / length];
    let at = 2;
    const own: SurfaceTextureRegion[] = [];
    for (const outline of outlines) {
      const points = placed.slice(at, at + outline.length);
      at += outline.length;
      if (points.length < 3 || !points.some(near)) continue;
      own.push({ normal, points: points.map((point) => surfaceTextureRegionPoint(normal, middle, point)) });
    }
    if (onePerPart && own.length > 1) {
      const hull = simplifySurfaceTextureOutline(convexHull(own.flatMap((region) => region.points)), 0.05);
      if (hull.length >= 3) {
        regions.push({ normal, points: hull });
        continue;
      }
    }
    regions.push(...own);
  }
  return regions;
}

/** The convex hull of points in a plane, counter-clockwise (Andrew's monotone chain); fewer than three where they lie on a line. */
function convexHull(points: readonly [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const chain: [number, number][] = [];
    for (const point of list) {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], point) <= 1e-12) chain.pop();
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** A layer of a texture with the parts' regions left smooth as well (see archPartTextureRegions). */
export function withArchPartRegions<T extends { exceptRegions: SurfaceTextureRegion[] }>(layer: T, target: WorkplaneShape, shapes: readonly WorkplaneShape[], positions: ArrayLike<number>): T {
  if (!shapes.some(keepsTextureAway)) return layer;
  let regions = archPartTextureRegions(target, shapes, positions);
  // A texture keeps at most SURFACE_TEXTURE_MAX_EXCEPT_REGIONS regions and drops the rest, so on a wall with many
  // detailed parts each part goes in as one region round all of its outlines instead: the bed under a part is then a
  // little wider between its jambs and teeth, but no part on the wall loses its smooth bed.
  if (layer.exceptRegions.length + regions.length > SURFACE_TEXTURE_MAX_EXCEPT_REGIONS) regions = archPartTextureRegions(target, shapes, positions, true);
  return regions.length ? { ...layer, exceptRegions: [...layer.exceptRegions, ...regions] } : layer;
}

/**
 * The cutout of an architectural part as a hole of its own (archPartCutout), where it goes behind the part as it stands:
 * the openings behind its panes for a light, the opening under a dormer, the flue down through the roof. Turned and
 * stretched as the part is; grouped with the wall or roof it cuts through it. Null when the part has none with its
 * settings (a light hole switched off, a solid chimney) or in the print pose.
 */
export function archPartCutoutShape(part: WorkplaneShape): Omit<WorkplaneShape, "id" | "name"> | null {
  if (part.kind !== "archPart" || part.archPartCutout || part.archPartPose === "print" || !archPartHasCutout(part)) return null;
  const cutout = archPartCutoutBuild(part);
  const ratio = (value: number, own: number) => (Number.isFinite(value) && value > 0 && own > 0 ? value / own : 1);
  const sx = ratio(shapeWidth(part), cutout.partNatural.width);
  const sy = ratio(part.height, cutout.partNatural.height);
  const sz = ratio(shapeDepth(part), cutout.partNatural.depth);
  const width = cutout.natural.width * sx;
  const height = cutout.natural.height * sy;
  const depth = cutout.natural.depth * sz;
  // Its middle in the part's frame, then where that stands in the design.
  const [ox, oy, oz] = cutout.offset;
  const [middle] = transformMesh({ name: "cutout", vertices: [[ox * sx, part.height / 2 + oy * sy, oz * sz]], faces: [] }, part).vertices;
  // The cutout is a new body of its own: what only the part has (hidden, locked, formulas, a pivot, its look) stays with it.
  const {
    groupedShapes: _children, surfaceTexture: _texture, surfaceTextureLayers: _layers, paint: _paint,
    hidden: _hidden, locked: _locked, shapeLocked: _shapeLocked, rotationPivot: _pivot, formulas: _formulas, transparent: _transparent, finish: _finish,
    ...rest
  } = part;
  return {
    ...rest,
    // The cutout is a plain block where the opening goes: a taper, twist, slope or narrowing laid on the part would
    // bend it about its own, smaller box, so it goes without them.
    ...CUTOUT_UNSHAPED,
    archPartCutout: true,
    hole: true,
    width,
    depth,
    height,
    size: resizedShapeSize(width, depth),
    x: middle[0],
    z: middle[2],
    elevation: middle[1] - height / 2,
  };
}

/** The body shaping a part may carry that its cutout leaves off (see archPartCutoutShape). */
const CUTOUT_UNSHAPED: Partial<WorkplaneShape> = {
  taperTopWidth: undefined,
  taperTopDepth: undefined,
  taperBottomWidth: undefined,
  taperBottomDepth: undefined,
  extrudeTwist: undefined,
  extrudeTopOffsetX: undefined,
  extrudeTopOffsetZ: undefined,
  slopeEnd: undefined,
  slopeSide: undefined,
  slopeCurve: undefined,
  slopeFrom: undefined,
  sideDrop: undefined,
  sideCurve: undefined,
  narrowEnd: undefined,
  narrowSide: undefined,
  narrowCurve: undefined,
  narrowStart: undefined,
  narrowBoth: undefined,
};

/** Where a shape's point (in its own frame, before it is placed) stands in the design. */
function placedPoint(shape: WorkplaneShape, point: [number, number, number]) {
  return transformMesh({ name: "point", vertices: [point], faces: [] }, shape).vertices[0];
}

/**
 * A change to a building part's settings with its box made to fit: the part's new own size, stretched as much as the box
 * was (not at all for another part of the catalogue, whose settings start from its own), and moved so that the middle
 * of its underside - where it is glued on - stays where it was, also on a wall or a roof.
 */
export function archPartSettingsPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  const draft = { ...shape, ...patch };
  const before = archPartNaturalSize(shape);
  const after = archPartNaturalSize(draft);
  const ratio = (box: number, own: number) => (Number.isFinite(box) && box > 0 && own > 0 ? box / own : 1);
  const otherPart = archPartModelOf(draft.archPartModel).id !== archPartModelOf(shape.archPartModel).id;
  const width = after.width * (otherPart ? 1 : ratio(shapeWidth(shape), before.width));
  const height = after.height * (otherPart ? 1 : ratio(shape.height, before.height));
  const depth = after.depth * (otherPart ? 1 : ratio(shapeDepth(shape), before.depth));
  const sized = { ...draft, width, height, depth, size: resizedShapeSize(width, depth) };
  const was = placedPoint(shape, [0, 0, 0]);
  const now = placedPoint(sized, [0, 0, 0]);
  return {
    ...patch,
    width,
    height,
    depth,
    size: sized.size,
    x: shape.x + was[0] - now[0],
    z: shape.z + was[2] - now[2],
    elevation: (shape.elevation ?? 0) + was[1] - now[1],
  };
}

/** The patch that makes a building part another part of the catalogue: its settings back to that part's own. */
export function archPartModelPatch(shape: WorkplaneShape, model: string): Partial<WorkplaneShape> {
  return archPartSettingsPatch(shape, archPartModelReset(model));
}

/**
 * The fields that make a part another part of the catalogue: its own settings cleared so the new part starts from its
 * own, the smooth texture, the bar width (chosen for the printer's nozzle) and the model scale (Discussion #2855) kept. The print pose is kept only where the new part has one too; a window that kept a sign's
 * "print" would be built lying on its back yet count as lying to print, with no cutout and no smooth bed.
 */
function archPartModelReset(model: string): Partial<WorkplaneShape> {
  const reset: Partial<WorkplaneShape> = Object.fromEntries(ARCH_PART_FIELD_KEYS.filter((key) => key !== "archPartModel" && key !== "archPartScale" && key !== "archPartPose" && key !== "archPartSmoothTexture" && key !== "archPartBarWidth" && key !== "archPartCutout").map((key) => [key, undefined]));
  // Another part is built anew, so it takes the chimney pot the right way out (only designs left as saved keep the old one).
  return { ...reset, ...(archPartOffers(archPartModelOf(model)).printPose ? {} : { archPartPose: undefined }), archPartModel: model, archPartPotUpright: true };
}

/**
 * The change an assistant asked for on a building part (create_shape, update_object), its box made to fit as
 * archPartSettingsPatch does. Another part of the catalogue starts from that part's own settings, as in the editor's
 * card, and the settings given with it go on top. "print" is refused for a part that has no print pose.
 */
export function mcpArchPartPatch(shape: WorkplaneShape, params: Record<string, unknown>): Partial<WorkplaneShape> {
  const fields = mcpArchPartFields(params);
  const model = archPartModelOf(fields.archPartModel ?? shape.archPartModel);
  if (fields.archPartPose === "print" && !archPartOffers(model).printPose) {
    throw new Error(`archPartPose print is only for the parts that print lying otherwise (hanging signs, roof chimneys); ${model.id} prints as it is mounted`);
  }
  const otherPart = fields.archPartModel !== undefined && model.id !== archPartModelOf(shape.archPartModel).id;
  // Another scale takes the sizes set by hand along (archPartScalePatch); a size given in the same call wins.
  const scaled = params.archPartScale !== undefined ? { ...archPartScalePatch(shape, fields.archPartScale), ...fields } : fields;
  return archPartSettingsPatch(shape, otherPart ? { ...archPartModelReset(model.id), ...fields } : scaled);
}

const MCP_ARCH_PART_NUMBERS = {
  archPartWidth: ARCH_PART_LIMITS.width,
  archPartHeight: ARCH_PART_LIMITS.height,
  archPartRelief: ARCH_PART_LIMITS.relief,
  archPartPanes: ARCH_PART_LIMITS.panes,
  archPartArch: ARCH_PART_LIMITS.arch,
  archPartSmokeDia: ARCH_PART_LIMITS.smokeDia,
  archPartRoofAngle: ARCH_PART_LIMITS.roofAngle,
  archPartWall: ARCH_PART_LIMITS.wall,
  archPartClearance: ARCH_PART_LIMITS.clearance,
} as const;
const MCP_ARCH_PART_SWITCHES = ["archPartOpenPanes", "archPartLightHole", "archPartHollow", "archPartBevel", "archPartSmoothTexture", "archPartTextBothSides"] as const;

/** The building part's settings an assistant asked for (create_shape, update_object), checked; an Error says what is wrong. */
export function mcpArchPartFields(params: Record<string, unknown>): Partial<WorkplaneShape> {
  const fields: Partial<WorkplaneShape> = {};
  if (params.archPartModel !== undefined) {
    if (typeof params.archPartModel !== "string" || !ARCH_PART_MODELS.some((model) => model.id === params.archPartModel)) {
      throw new Error(`archPartModel must be one of ${ARCH_PART_MODELS.map((model) => model.id).join(", ")}`);
    }
    fields.archPartModel = params.archPartModel;
  }
  for (const [key, [min, max]] of Object.entries(MCP_ARCH_PART_NUMBERS) as [keyof typeof MCP_ARCH_PART_NUMBERS, readonly [number, number]][]) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${key} must be a number from ${min} to ${max}`);
    fields[key] = key === "archPartPanes" ? Math.round(value) : value;
  }
  for (const key of MCP_ARCH_PART_SWITCHES) {
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value !== "boolean") throw new Error(`${key} must be true or false`);
    fields[key] = value;
  }
  if (params.archPartBarWidth !== undefined) {
    // 0 clears the part's own bar width: its bars are sized to the part again.
    const [min, max] = ARCH_PART_LIMITS.barWidth;
    const value = params.archPartBarWidth;
    if (typeof value !== "number" || !Number.isFinite(value) || (value !== 0 && (value < min || value > max))) throw new Error(`archPartBarWidth must be 0 or a number from ${min} to ${max}`);
    fields.archPartBarWidth = value === 0 ? undefined : value;
  }
  if (params.archPartScale !== undefined) {
    const [min, max] = ARCH_PART_LIMITS.scale;
    const value = params.archPartScale;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`archPartScale must be a number from ${min} to ${max}`);
    fields.archPartScale = normalizeArchPartScale(value);
  }
  if (params.archPartText !== undefined) {
    if (typeof params.archPartText !== "string" || params.archPartText.length > ARCH_PART_MAX_TEXT) throw new Error(`archPartText must be a text of at most ${ARCH_PART_MAX_TEXT} characters`);
    fields.archPartText = params.archPartText;
  }
  if (params.archPartPose !== undefined) {
    if (params.archPartPose !== "mount" && params.archPartPose !== "print") throw new Error("archPartPose must be mount or print");
    fields.archPartPose = params.archPartPose === "print" ? "print" : undefined;
  }
  return fields;
}

/** Whether an assistant's call names any of a building part's settings. */
export function mcpNamesArchPartFields(params: Record<string, unknown>) {
  return ARCH_PART_FIELD_KEYS.some((key) => key !== "archPartCutout" && key !== "archPartPotUpright" && params[key] !== undefined);
}
