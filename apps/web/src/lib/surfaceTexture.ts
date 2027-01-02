/**
 * Surface texture: a computed relief - grooves, knurling, honeycomb, bumps -
 * laid onto the surface of any closed body, as a modification of its mesh.
 *
 * How: the body's triangles are welded into a closed mesh, refined until it
 * is fine enough for the pattern, and every point is moved along its normal
 * by depth × pattern value × weight. The weight keeps faces smooth (the
 * bottom, the top, a height band, sharp edges, inner or outer walls) and
 * fades the pattern in over a few millimetres at their border.
 *
 * Refining is what makes the relief clean, so it follows the pattern:
 * - Grooves: every triangle is cut into thin strips along the grooves, at
 *   fixed places of the groove profile (its edge, M places on the flank, its
 *   middle). Then every groove is equally deep everywhere, with a quarter of
 *   the triangles an even refinement needed.
 * - Knurling: split finely across the grooves and coarsely along them.
 * - Honeycomb: cut along the cell borders, the corner lines and M levels of
 *   the joint profile, so the joints are straight instead of jagged.
 * - Bumps: cut along spokes through every bump's middle and rings at the
 *   levels of its profile (a half ball, a cone, a soft or a flat top).
 * - Cells (Voronoi): cut like honeycomb, along the borders between cells of
 *   irregular shape; another seed, another arrangement.
 * - Bricks: cut in strips along the joints between the bricks of a wall laid
 *   in a bond (running, stack, English, English cross, Flemish) and along the
 *   creases where two joints meet; the faces of the bricks stay as coarse as
 *   the body's own grid.
 * - Squares and triangles: tiles of one size with one gap in a grid, cut
 *   along the lines where their walls begin and end and along the creases
 *   at their corners, as bricks are; their size and gap stay as set.
 * - Siding (for model buildings): boards lying level or standing upright,
 *   each leaning out over the one below it; cut in strips along the boards,
 *   as grooves are, at the places where a board's face begins and ends (see
 *   sidingValue).
 * - Half-timbering (for model buildings): posts, sills, plates, rails and
 *   the braces in its fields cut along their walls as tiles are, over a
 *   coarse grid for the plaster between them (see sliceTimber).
 * - A natural stone wall: refined evenly, finer at the stones' edges, then
 *   cut along every stone's outline and the rounding of its edge (see
 *   stoneCuts); another seed, other stones.
 * - A roof (for model buildings, see surfaceTextureRoof.ts): shingles, shakes,
 *   slate, pantiles, beaver tails or a metal roof, laid in courses from the
 *   eave up the slope of every face; refined evenly, finer at the butts.
 * - Knitting, rope, basket weave, carbon (twill), grain and an image (a grey
 *   height map, see surfaceTextureImages.ts): refined evenly, finer where the
 *   value jumps; round the axis a weave and carbon are cut along their bands too.
 * - Wrinkle paint: winding ridges in space, like grain without a projection;
 *   refined evenly.
 * - Bark and wood grain (see surfaceTextureWood.ts): refined evenly too. The
 *   grain is a solid, like grain: a piece of wood with its annual rings round
 *   a pith, so the ends of a log show the rings that match its sides.
 * - Cracks (kintsugi, see surfaceTextureCracks.ts): lines that grow across the surface,
 *   with kinks, branches and a tapering width; only the band round them is
 *   refined. Their notch can be filled by a body of its own (gold, a second
 *   filament), its top a little below the surface.
 * - Text, stuck on (see surfaceTextureUnfold.ts): the surface round an anchor is rolled
 *   out like a label pressed on, and the letters' outlines are laid onto it -
 *   engraved or raised, along a vase's belly or over a box's edge. Only the
 *   window round the text is refined, and the mesh is cut along both sides of
 *   every letter's wall: the edges follow the outlines, not the grid.
 *
 * Around a cylinder the spacing is rounded so that a whole number of grooves
 * or cells goes round: the pattern closes at the seam. The axis of a round
 * body is fitted to its walls (a handle does not pull it aside).
 *
 * Millimetres. The pattern works in the frame the editor shows (z up, see
 * displayAxes.ts); positions come in and go out in the editor's inside frame.
 */

import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import {
  adjacency,
  baseMesh,
  EdgeTable,
  clampToBed,
  collapseShortEdges,
  flipSmoother,
  RANK_FIXED,
  dropFins,
  fadeWeights,
  freeBorder,
  nearBorder,
  faceCross,
  fixCaps,
  creaseMeet,
  creaseMoves,
  creaseSides,
  interpolatedNormals,
  mergeFlatPoints,
  mergeNearlyFlat,
  normalsAndCreases,
  sharpCreases,
  prepareSurfaceBase,
  hasNeedles,
  refinePlanar,
  SURFACE_MIN_EDGE,
  surfaceFaceNormals,
  sliceByField,
  subdivide,
  type Adjacency,
  type SurfaceBase,
  type SurfaceMesh,
} from "@/lib/surfaceTextureMesh";
import { crackEdgeNear, crackFillBody, crackNetwork, crackValue, surfaceFillBody, surfaceIndex, type CrackNetwork, type CrackSurfaceIndex } from "@/lib/surfaceTextureCracks";
import { SURFACE_IMAGE_OUTLINE_UNITS } from "@/lib/surfaceImageOutline";
import { nearestSurfacePoint, unfoldSurface } from "@/lib/surfaceTextureUnfold";
import { ROOF_CONE_KINDS, ROOF_KINDS, roofConeCourse, roofFit, roofValue, sTilePlaces, type RoofCone } from "@/lib/surfaceTextureRoof";
import { normalizeSurfaceTextureScale, surfaceTextureScaleSizes, surfaceTextureTakesScale } from "@/lib/surfaceTextureScale";
import { BARK_KINDS, BARK_STARTS, BARK_WOOD, barkValue, WOOD_CUTS, WOOD_KINDS, WOOD_RINGS, woodFrame, woodValue, type WoodFrame } from "@/lib/surfaceTextureWood";
import { holeInsideFaces } from "@/lib/surfaceTextureHoles";
import {
  onTuftButton,
  TUFT_BALL_STYLES,
  TUFT_BUTTON_SURFACES,
  TUFT_BUTTONS,
  TUFT_FAMILIES,
  TUFT_FRAME_WALL,
  TUFT_SEAMS,
  TUFT_STYLES,
  TUFT_SURFACES,
  tuftAsked,
  tuftBallFrames,
  tuftBallKind,
  tuftButtonAway,
  tuftButtonCreases,
  tuftButtonRings,
  tuftCreaseAway,
  tuftedHeight,
  tuftEnds,
  tuftFrame,
  tuftSeamAway,
  tuftSeamNear,
  tuftSizes,
  type TuftButton,
  type TuftButtonSurface,
  type TuftFrame,
  type TuftSeam,
  type TuftStyle,
  type TuftSurface,
} from "@/lib/surfaceTextureTufted";
import { tuftBall, type TuftBall } from "@/lib/surfaceTextureTuftedBall";
import { nearestOnOutline, outlineAngle, outlineRing, prismOutline, type SurfaceOutline } from "@/lib/surfaceTextureOutline";
import { nearestSite, SITES_FACING, SITES_NEAR, SITES_NEAR_D2, sitesNear, surfaceSites, type SurfaceSites } from "@/lib/surfaceTextureSites";
import {
  blurGreyImage,
  normalizeSurfaceTextureOwnImage,
  ownGreyImage,
  ownImageKey,
  sampleGreyImage,
  SURFACE_TEXTURE_IMAGE_PRESETS,
  SURFACE_TEXTURE_ROUND_IMAGES,
  SURFACE_TEXTURE_IMAGE_TILE,
  surfaceTexturePresetImage,
  type GreyImage,
  type SurfaceTextureOwnImage,
} from "@/lib/surfaceTextureImages";

export const SURFACE_TEXTURE_PATTERNS = ["grooves", "knurl", "honeycomb", "bumps", "cells", "hammered", "wrinkle", "topographic", "bricks", "siding", "timber", "stones", "roof", "squares", "triangles", "knit", "rope", "weave", "bark", "wood", "carbon", "grain", "image", "cracks", "text", "tufted"] as const;
export type SurfaceTexturePattern = (typeof SURFACE_TEXTURE_PATTERNS)[number];
/**
 * The patterns as the picker lists them, in groups by what they look like and what they are for (Discussion #2842):
 * the patterns for a grip, the geometric ones, cloth and rope, nature and materials, the walls and roofs of model
 * buildings, and what is one's own. Sorted by name they would stand at another place in every language. Every pattern
 * is in exactly one group. SURFACE_TEXTURE_PATTERNS keeps the order the patterns were built in: that is what the MCP
 * tool lists, and it must not change.
 */
export const SURFACE_TEXTURE_PATTERN_GROUPS = [
  { id: "grip", patterns: ["grooves", "knurl", "bumps"] },
  { id: "geometric", patterns: ["honeycomb", "squares", "triangles", "cells", "topographic"] },
  { id: "fabric", patterns: ["tufted", "knit", "rope", "weave", "carbon"] },
  { id: "material", patterns: ["bark", "wood", "grain", "hammered", "wrinkle", "cracks"] },
  { id: "building", patterns: ["bricks", "stones", "siding", "timber", "roof"] },
  { id: "own", patterns: ["image", "text"] },
] as const satisfies readonly { id: string; patterns: readonly SurfaceTexturePattern[] }[];
export type SurfaceTexturePatternGroup = (typeof SURFACE_TEXTURE_PATTERN_GROUPS)[number]["id"];
/** Cross-section of a groove or joint: round (cosine), pointed (V) or flat (a flat floor with steep flanks). */
/** round: a soft bell; pointed: a V (a cone on a bump); flat: a flat floor or top; dome: a half circle (half a ball on a bump). */
export const SURFACE_TEXTURE_PROFILES = ["round", "pointed", "flat", "dome"] as const;
export type SurfaceTextureProfile = (typeof SURFACE_TEXTURE_PROFILES)[number];
/**
 * How the pattern comes onto the body. Cylinder: around an axis, closing at the seam. All round:
 * from three sides, blended by the normal (triplanar) - for bodies that are not round. Flat: seen
 * along the axis, like a stamp.
 */
/**
 * auto: around the axis on a round body, all round on an angular one (decided per body, see isRoundBody).
 * even: on the body's surface itself, with no projection at all - points spread evenly over it, and the cells, bumps,
 * dents or hills round them (see surfaceTextureSites.ts). Around an axis a ball's pattern is squeezed towards its poles
 * (one turn there is a fraction of the turn round its middle) and meets in a star at the top; laid evenly a cell at the
 * pole is as large as one at the middle. Only for the patterns in SURFACE_TEXTURE_EVEN_PATTERNS.
 */
export const SURFACE_TEXTURE_PROJECTIONS = ["auto", "cylinder", "allRound", "flat", "even"] as const;
export type SurfaceTextureProjection = (typeof SURFACE_TEXTURE_PROJECTIONS)[number];
/**
 * The patterns that can be laid evenly (projection "even"): those made of cells, dots or hills round points, which may
 * lie anywhere. Grooves, bricks and the other patterns with a direction need one, and so a projection.
 */
export const SURFACE_TEXTURE_EVEN_PATTERNS: readonly SurfaceTexturePattern[] = ["honeycomb", "bumps", "cells", "hammered", "topographic"];
/** Whether a texture can be laid evenly: one of these patterns, or tufting whose cushions look no way (see surfaceTextureTuftedBall.ts). */
export function surfaceTextureLiesEvenly(s: Pick<SurfaceTextureSettings, "pattern" | "tuftStyle">) {
  return SURFACE_TEXTURE_EVEN_PATTERNS.includes(s.pattern) || (s.pattern === "tufted" && TUFT_BALL_STYLES.includes(s.tuftStyle));
}
export const SURFACE_TEXTURE_DIRECTIONS = ["inward", "outward", "both"] as const;
export type SurfaceTextureDirection = (typeof SURFACE_TEXTURE_DIRECTIONS)[number];
export const SURFACE_TEXTURE_DETAILS = ["coarse", "medium", "fine"] as const;
export type SurfaceTextureDetail = (typeof SURFACE_TEXTURE_DETAILS)[number];
/** Axes as the editor shows them: X right, Y back, Z up. */
/** Cracks: a crack wanders, a lightning bolt zigzags round its way. */
export const SURFACE_TEXTURE_CRACK_STYLES = ["crack", "lightning"] as const;
export type SurfaceTextureCrackStyle = (typeof SURFACE_TEXTURE_CRACK_STYLES)[number];
/** Topographic: the lines of equal height of a map, or the land itself in steps, a terrace from line to line. */
export const SURFACE_TEXTURE_TOPO_STYLES = ["lines", "terraces"] as const;
export type SurfaceTextureTopoStyle = (typeof SURFACE_TEXTURE_TOPO_STYLES)[number];
/** Where cracks begin: at the top rim (a vase, a cup), at the bottom, at the rim towards the middle (a plate), anywhere. */
export const SURFACE_TEXTURE_CRACK_STARTS = ["top", "bottom", "rim", "anywhere"] as const;
export type SurfaceTextureCrackStart = (typeof SURFACE_TEXTURE_CRACK_STARTS)[number];

/**
 * How carbon fibre is woven: twill 2/2 (a band over two crossing bands, then under two - the even diagonal of most carbon
 * parts), 2/1 and 3/1 (over two or three, under one: long floats one way, short ones the other).
 */
export const SURFACE_TEXTURE_CARBON_WEAVES = ["twill22", "twill21", "twill31"] as const;
export type SurfaceTextureCarbonWeave = (typeof SURFACE_TEXTURE_CARBON_WEAVES)[number];

/**
 * How bricks are laid: running (every course half a brick along), stack (the joints in one line), English (courses of
 * stretchers and of headers in turn), English cross (as English, every other course of stretchers half a brick along)
 * and Flemish (stretchers and headers in turn in every course). A header is half a stretcher long.
 */
export const SURFACE_TEXTURE_BRICK_BONDS = ["running", "stack", "english", "englishCross", "flemish"] as const;
export type SurfaceTextureBrickBond = (typeof SURFACE_TEXTURE_BRICK_BONDS)[number];

/** Siding: the boards lie level, one above the other, or stand upright, side by side. */
export const SURFACE_TEXTURE_SIDING_BOARDS = ["level", "upright"] as const;
export type SurfaceTextureSidingBoards = (typeof SURFACE_TEXTURE_SIDING_BOARDS)[number];

/**
 * A roof's covering: asphalt shingles, wooden shakes, slate, clay pantiles, beaver-tail tiles or a standing-seam metal
 * roof (Discussion #2333, see surfaceTextureRoof.ts).
 */
export const SURFACE_TEXTURE_ROOF_TYPES = ROOF_KINDS;
export type SurfaceTextureRoofType = (typeof SURFACE_TEXTURE_ROOF_TYPES)[number];

/**
 * Half-timbering: what the panels between the posts hold - nothing, braces (a diagonal in every field, leaning towards
 * the middle of the wall from both ends, so the frame is the same from either side), a St Andrew's cross in the field
 * under the lowest rail, knee braces in the top corners, or mixed: braces at both ends, crosses and knee braces in
 * turn towards the middle, as on many old houses (see timberStyle).
 */
export const SURFACE_TEXTURE_TIMBER_BRACINGS = ["none", "braces", "cross", "knee", "mixed"] as const;
export type SurfaceTextureTimberBracing = (typeof SURFACE_TEXTURE_TIMBER_BRACINGS)[number];

/** Bark: oak, pine, spruce, birch or beech (see surfaceTextureWood.ts). */
export const SURFACE_TEXTURE_BARK_TYPES = BARK_KINDS;
export type SurfaceTextureBarkType = (typeof SURFACE_TEXTURE_BARK_TYPES)[number];
/** Wood grain: oak, ash, beech, pine or walnut, cut as a log, a flat-sawn or a quarter-sawn board. */
export const SURFACE_TEXTURE_WOOD_TYPES = WOOD_KINDS;
export type SurfaceTextureWoodType = (typeof SURFACE_TEXTURE_WOOD_TYPES)[number];
export const SURFACE_TEXTURE_WOOD_CUTS = WOOD_CUTS;
export type SurfaceTextureWoodCut = (typeof SURFACE_TEXTURE_WOOD_CUTS)[number];

/** Image: a ready image (see surfaceTextureImages.ts) or one's own. */
export const SURFACE_TEXTURE_IMAGES = [...SURFACE_TEXTURE_IMAGE_PRESETS, "own"] as const;
export type SurfaceTextureImage = (typeof SURFACE_TEXTURE_IMAGES)[number];
/**
 * Image tiles: repeated, mirrored (no seam at their borders), as a kaleidoscope (mirrored, and folded over the tile's
 * diagonal as well, so a small piece of the image becomes an ornament; Discussion #1975), every other row half a tile
 * along - or once: a single image pressed on where it is put, like a text (see imageOnce).
 */
export const SURFACE_TEXTURE_TILINGS = ["repeat", "mirror", "kaleidoscope", "staggered", "once"] as const;
export type SurfaceTextureTiling = (typeof SURFACE_TEXTURE_TILINGS)[number];
/** Bumps: every other row half a spacing along (a hexagon grid), or in straight rows and columns (issue #1030). */
export const SURFACE_TEXTURE_BUMP_GRIDS = ["staggered", "straight"] as const;
export type SurfaceTextureBumpGrid = (typeof SURFACE_TEXTURE_BUMP_GRIDS)[number];
/** Grooves, rope and knitting on a top or bottom round the axis: in rows (turned by faceTurn) or in rings following the outline; auto: rings on a round body, rows on an angular one. */
export const SURFACE_TEXTURE_CAP_STYLES = ["auto", "rows", "rings"] as const;
export type SurfaceTextureCapStyle = (typeof SURFACE_TEXTURE_CAP_STYLES)[number];
/**
 * Where a side round the axis meets a top or bottom with the pattern: sharp (each ends at the edge), over (the side's
 * pattern bends round the edge and takes the top - grooves, rope and knitting: rows as rings all over, upright or slanted
 * grooves as rays almost to the middle), fold (the same in a band round the rim only, the top's own pattern inside),
 * bead (a border in the pattern's style runs round the edge, both end under it); auto: over with rings on top, fold
 * with rows, where it can - else sharp.
 */
export const SURFACE_TEXTURE_CAP_EDGES = ["auto", "sharp", "over", "fold", "bead"] as const;
export type SurfaceTextureCapEdge = (typeof SURFACE_TEXTURE_CAP_EDGES)[number];

export const SURFACE_TEXTURE_AXES = ["x", "y", "z"] as const;
export type SurfaceTextureAxis = (typeof SURFACE_TEXTURE_AXES)[number];
/** A mask keeps the texture away from what lies inside it, or is the only place the texture goes. */
export const SURFACE_TEXTURE_MASK_MODES = ["exclude", "only"] as const;
export type SurfaceTextureMaskMode = (typeof SURFACE_TEXTURE_MASK_MODES)[number];
export const SURFACE_TEXTURE_MAX_MASKS = 20;
/**
 * A face the texture goes on, picked on the body: where (a share of the body's box per axis, 0 to 1, in the inside frame:
 * x right, y up, z to the viewer) and which way it faces there. The face is the region round that point bounded by the
 * body's sharp edges (bending by more than `edgeAngle`): a box's side, a cylinder's mantle or its top.
 */
export type SurfaceTextureFace = { at: [number, number, number]; normal: [number, number, number] };
/** The faces of a body's box by name, as an assistant may give them: the middle of each side of the box. */
export const SURFACE_TEXTURE_FACE_NAMES = ["top", "bottom", "front", "back", "left", "right"] as const;
export type SurfaceTextureFaceName = (typeof SURFACE_TEXTURE_FACE_NAMES)[number];
const FACE_BY_NAME: Record<SurfaceTextureFaceName, SurfaceTextureFace> = {
  top: { at: [0.5, 1, 0.5], normal: [0, 1, 0] },
  bottom: { at: [0.5, 0, 0.5], normal: [0, -1, 0] },
  front: { at: [0.5, 0.5, 1], normal: [0, 0, 1] },
  back: { at: [0.5, 0.5, 0], normal: [0, 0, -1] },
  left: { at: [0, 0.5, 0.5], normal: [-1, 0, 0] },
  right: { at: [1, 0.5, 0.5], normal: [1, 0, 0] },
};
export const SURFACE_TEXTURE_MAX_FACES = 64;
export const SURFACE_TEXTURE_MAX_MASK_PLANES = 2048;
/** Triangles a mask of any shape may have: enough for a tube, a ring or a small group, few enough to keep in the design. */
export const SURFACE_TEXTURE_MAX_MASK_TRIANGLES = 20000;

/**
 * A helper body for the texture. A convex body (a box, a cylinder, a sphere, a cone) is given by the
 * planes of its faces, four numbers each - the normal and the offset d, with the inside where
 * normal · point <= d - in the editor's inside frame. Any other body (a tube, a ring, a group) is
 * given by its closed surface as `triangles`, nine numbers each (three corners), and then `planes`
 * is empty: a point is inside when a ray from it crosses the surface an odd number of times, so a
 * tube's bore stays outside it. `box` (min x, y, z, max x, y, z), when given, lets the test pass
 * over the points far from the mask quickly.
 */
export type SurfaceTextureMask = { mode: SurfaceTextureMaskMode; planes: number[]; triangles?: number[]; box?: number[] };

/**
 * A region drawn on a face (Discussion #1579): a closed outline the layer's pattern stays inside, so that one face can
 * carry several patterns side by side - the petals, the leaves and the stem on the one flat top of a keychain - and the
 * rest of it stays smooth. The outline is seen along `normal` (in the inside frame, pointing out of the face it was drawn
 * on); its points are [right, up] in mm from the middle of the body's box, as one looks at that face from outside: right
 * and up as on the screen, and on a face looking up or down (a top, a bottom) up is towards the back, as in the view from
 * above (see surfaceTextureRegionFrame). Inside by the even-odd rule. The outline goes through the body as a prism and
 * takes only the surface that faces its way (within 60 degrees of the normal): the top of a plate, not its bottom or its
 * sides. A region takes the place of picked faces: what it covers is the layer's face, also on a top kept smooth.
 */
export type SurfaceTextureRegion = { normal: [number, number, number]; points: [number, number][] };
/** At most this many points in a region's outline (one drawn by hand is simplified to fewer, see simplifySurfaceTextureOutline). */
export const SURFACE_TEXTURE_MAX_REGION_POINTS = 256;
/** A region takes the surface whose normal lies within 60 degrees of its own (the cosine). */
const REGION_FACING = 0.5;

/**
 * The directions of a region's outline in the inside frame (see SurfaceTextureRegion): `right` and `up` as one sees them
 * looking at the face from outside, both across its normal. A face looking more up or down than sideways is seen with
 * the back up, as from above; any other with the top up.
 */
export function surfaceTextureRegionFrame(normal: readonly number[]) {
  const [nx, ny, nz] = normal;
  const ref = Math.abs(ny) > Math.SQRT1_2 ? [0, 0, -1] : [0, 1, 0];
  // Right is the reference across the normal (ref x n), up the normal across right (n x right).
  let rx = ref[1] * nz - ref[2] * ny, ry = ref[2] * nx - ref[0] * nz, rz = ref[0] * ny - ref[1] * nx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  return { right: [rx, ry, rz] as [number, number, number], up: [ny * rz - nz * ry, nz * rx - nx * rz, nx * ry - ny * rx] as [number, number, number] };
}

/** A point of the inside frame as a region sees it (see SurfaceTextureRegion): [right, up] in mm from `middle`. */
export function surfaceTextureRegionPoint(normal: readonly number[], middle: readonly number[], point: readonly number[]): [number, number] {
  const { right, up } = surfaceTextureRegionFrame(normal);
  const d = [point[0] - middle[0], point[1] - middle[1], point[2] - middle[2]];
  return [d[0] * right[0] + d[1] * right[1] + d[2] * right[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2]];
}

/** How far (u, v) lies from an outline (x0, y0, x1, y1, ...), mm: positive inside it by the even-odd rule, negative outside. */
export function surfaceTextureRegionDistance(outline: ArrayLike<number>, u: number, v: number) {
  const m = Math.floor(outline.length / 2);
  let best = Infinity;
  let inside = false;
  for (let k = 0, j = m - 1; k < m; j = k, k += 1) {
    const ax = outline[j * 2], ay = outline[j * 2 + 1], bx = outline[k * 2], by = outline[k * 2 + 1];
    if (ay > v !== by > v && u < ax + ((v - ay) * (bx - ax)) / (by - ay)) inside = !inside;
    const ex = bx - ax, ey = by - ay;
    const l2 = ex * ex + ey * ey;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((u - ax) * ex + (v - ay) * ey) / l2)) : 0;
    best = Math.min(best, Math.hypot(u - ax - t * ex, v - ay - t * ey));
  }
  return inside ? best : -best;
}

/**
 * An outline drawn by hand made fit for a region: points closer than `tolerance` mm to the line between the points kept
 * round them fall away (Douglas-Peucker on the closed ring), the tolerance doubling while more than
 * SURFACE_TEXTURE_MAX_REGION_POINTS stay. A point repeated, and the end joined to the start, are dropped.
 */
export function simplifySurfaceTextureOutline(points: readonly (readonly [number, number])[], tolerance = 0.1): [number, number][] {
  const ring: [number, number][] = [];
  for (const [u, v] of points) {
    const last = ring[ring.length - 1];
    if (!last || Math.hypot(u - last[0], v - last[1]) > 1e-6) ring.push([u, v]);
  }
  while (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) <= 1e-6) ring.pop();
  if (ring.length <= 3) return ring;
  // The closed ring as two open runs: from the first point to the one furthest from it, and back.
  let far = 0;
  ring.forEach(([u, v], k) => {
    if (Math.hypot(u - ring[0][0], v - ring[0][1]) > Math.hypot(ring[far][0] - ring[0][0], ring[far][1] - ring[0][1])) far = k;
  });
  const keep = (from: number, to: number, limit: number, out: Uint8Array) => {
    const [ax, ay] = ring[from], [bx, by] = ring[to % ring.length];
    const ex = bx - ax, ey = by - ay, el = Math.hypot(ex, ey);
    let worst = -1, at = -1;
    for (let k = from + 1; k < to; k += 1) {
      const [px, py] = ring[k];
      const d = el > 1e-12 ? Math.abs((px - ax) * ey - (py - ay) * ex) / el : Math.hypot(px - ax, py - ay);
      if (d > worst) {
        worst = d;
        at = k;
      }
    }
    if (at < 0 || worst <= limit) return;
    out[at] = 1;
    keep(from, at, limit, out);
    keep(at, to, limit, out);
  };
  const startTolerance = Number.isFinite(tolerance) && tolerance > 0 ? tolerance : 0.1;
  for (let limit = startTolerance; ; limit *= 2) {
    const out = new Uint8Array(ring.length);
    out[0] = 1;
    out[far] = 1;
    keep(0, far, limit, out);
    keep(far, ring.length, limit, out);
    const kept = ring.filter((_, k) => out[k]);
    if (kept.length <= SURFACE_TEXTURE_MAX_REGION_POINTS) return kept;
  }
}

/**
 * A region kept to what can be used: a normal and an outline of 3 to SURFACE_TEXTURE_MAX_REGION_POINTS points with an
 * area; else null. An assistant may name the face instead of the normal (`face`, see SURFACE_TEXTURE_FACE_NAMES; with
 * neither, the top).
 */
export function normalizeSurfaceTextureRegion(input: unknown): SurfaceTextureRegion | null {
  if (!input || typeof input !== "object") return null;
  const { face, points } = input as { face?: unknown; normal?: unknown; points?: unknown };
  const named = typeof face === "string" && (SURFACE_TEXTURE_FACE_NAMES as readonly string[]).includes(face) ? FACE_BY_NAME[face as SurfaceTextureFaceName].normal : undefined;
  if (face !== undefined && !named) return null;
  const normal = named ?? (input as { normal?: unknown }).normal ?? FACE_BY_NAME.top.normal;
  if (!Array.isArray(normal) || normal.length !== 3 || !normal.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  const length = Math.hypot(normal[0], normal[1], normal[2]);
  if (length < 1e-9 || !Array.isArray(points) || points.length > SURFACE_TEXTURE_MAX_REGION_POINTS + 1) return null;
  const ring: [number, number][] = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e5)) return null;
    const last = ring[ring.length - 1];
    if (!last || Math.hypot(point[0] - last[0], point[1] - last[1]) > 1e-6) ring.push([point[0], point[1]]);
  }
  // A ring closed by its first point again at the end is the same ring.
  if (ring.length > 1 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) <= 1e-6) ring.pop();
  if (ring.length < 3 || ring.length > SURFACE_TEXTURE_MAX_REGION_POINTS) return null;
  let area = 0;
  ring.forEach(([u, v], k) => {
    const [nu, nv] = ring[(k + 1) % ring.length];
    area += u * nv - nu * v;
  });
  if (Math.abs(area) / 2 < 1e-4) return null;
  return { normal: [normal[0] / length, normal[1] / length, normal[2] / length], points: ring };
}

/**
 * At most this many regions left smooth (SurfaceTextureSettings.exceptRegions): the later layers' and the outlines of
 * the architectural parts on a wall (archPartWall.ts), several per door or window.
 */
export const SURFACE_TEXTURE_MAX_EXCEPT_REGIONS = 512;

/** Regions others take (see SurfaceTextureSettings.exceptRegions): each one usable, at most SURFACE_TEXTURE_MAX_EXCEPT_REGIONS. */
function normalizeSurfaceTextureRegions(input: unknown): SurfaceTextureRegion[] {
  if (!Array.isArray(input)) return [];
  return input.slice(0, SURFACE_TEXTURE_MAX_EXCEPT_REGIONS).map(normalizeSurfaceTextureRegion).filter((region): region is SurfaceTextureRegion => region !== null);
}

export type SurfaceTextureSettings = {
  pattern: SurfaceTexturePattern;
  /**
   * Bricks, siding, half-timbering, stones and roofs: the model scale their sizes were set in, the number behind "1:"
   * (0: none, sizes set by hand). It fills in the sizes not given (see surfaceTextureScale.ts); the texture is made from those.
   */
  modelScale: number;
  /** Distance between grooves or cell centres, in mm (around a cylinder rounded so the pattern closes). */
  spacing: number;
  /** How far the surface moves at the deepest place, in mm. */
  depth: number;
  /** Share of the spacing a groove, joint or bump takes (0.1 to 1). */
  width: number;
  profile: SurfaceTextureProfile;
  /** Bumps: staggered rows (a hexagon grid) or straight rows and columns, `spacing` apart both ways. */
  bumpGrid: SurfaceTextureBumpGrid;
  /** Grooves and knurling: slant against the axis in degrees (0 = along the axis). */
  angle: number;
  /**
   * The pattern on the faces seen along the axis (a box's top and bottom) turned round it, degrees: 0 = rows parallel to
   * the front edge, 90 = to the side edge. Round tops and bottoms take grooves, rope and knitting in rings (see ringValue).
   */
  faceTurn: number;
  capStyle: SurfaceTextureCapStyle;
  capEdge: SurfaceTextureCapEdge;
  direction: SurfaceTextureDirection;
  /**
   * Knurling out of the body or centred, as it was made up to 1.212: the crossing lines raised, the diamonds sunk
   * between them. No choice of its own: only a body textured then carries it, when it is laid on again by itself (see
   * surfaceTextureAsMade); changing the texture drops it (see surfaceTextureToChange).
   */
  knurlLines: boolean;
  /**
   * Grooves, knurling and honeycomb out of the body or centred, their run-out at an edge as it was made up to 1.212:
   * their height eased down over the fade, not cut by a slope (see endsInSlope). Carried and dropped as `knurlLines` is.
   */
  easedRunOut: boolean;
  /**
   * A pattern out of the body or centred as it was made in 1.213.0: it goes on into the inside faces of a hole (see
   * holesStaySmooth), and only grooves, knurling and honeycomb end under a slope (see slopedIn1213), all others with
   * their height eased down; bricks have their joints raised, not the bricks (see bricksStand). Carried and dropped as `knurlLines` is.
   */
  asIn1213: boolean;
  /**
   * Grooves, knurling, honeycomb and cells as they were made up to 1.217.0: cut in round a body, they end in a wall their
   * depth is eased down over, not under a flat one (see endsUnderWall), knurling's rows are counted from the body's origin,
   * not from the middle of its side (see SurfaceTextureLayout.knurlMiddle), and no nearly flat points are merged (see
   * mergeNearlyFlat). Carried and dropped as `knurlLines` is.
   */
  asIn1217: boolean;
  projection: SurfaceTextureProjection;
  axis: SurfaceTextureAxis;
  /** Faces pointing down within this many degrees stay smooth (0 = the bottom gets the pattern too). */
  bottomFree: number;
  /** Faces pointing up within this many degrees stay smooth. */
  topFree: number;
  /** Height band with the pattern, in % of the body's height. */
  zoneFrom: number;
  zoneTo: number;
  /** Sharp edges (bending by more than `edgeAngle` degrees) stay smooth. */
  keepEdges: boolean;
  edgeAngle: number;
  /** The pattern fades in over this many mm next to everything that stays smooth. */
  fade: number;
  /** And keeps this many mm away from it first. */
  margin: number;
  /** Walls facing away from the axis (outside) and towards it (inside, like the inner wall of a cup). */
  outside: boolean;
  inside: boolean;
  detail: SurfaceTextureDetail;
  /** Helper bodies: the texture stays out of every "exclude" mask and, with any "only" mask, goes only into those. */
  masks: SurfaceTextureMask[];
  /**
   * The faces the texture goes on (see SurfaceTextureFace); none: everywhere the settings above allow. Picked faces go
   * before the top and bottom kept smooth, the walls and the height band.
   */
  faces: SurfaceTextureFace[];
  /**
   * The faces other layers of the same body take (see WorkplaneShape.surfaceTextureLayers): a layer that picks no faces
   * of its own goes everywhere the settings above allow except there, so each face carries one pattern.
   */
  exceptFaces: SurfaceTextureFace[];
  /**
   * A region drawn on a face (see SurfaceTextureRegion): the pattern goes only inside its outline, on the surface facing
   * its way, and ends at the outline; null: no region. It takes the place of picked faces (`faces` is emptied).
   */
  region: SurfaceTextureRegion | null;
  /**
   * The regions of the layers made after this one (see WorkplaneShape.surfaceTextureLayers): they stay smooth here, so where
   * two regions overlap the later layer's pattern goes, and a layer all over leaves the regions to theirs.
   */
  exceptRegions: SurfaceTextureRegion[];
  /** Topographic: contour lines or terraces. */
  topoStyle: SurfaceTextureTopoStyle;
  /** Cracks: style, where they begin and how many. */
  crackStyle: SurfaceTextureCrackStyle;
  crackStart: SurfaceTextureCrackStart;
  crackCount: number;
  /** In % of the body's height (from the rim to the middle: of its radius). */
  crackLength: number;
  /** Width at the start, mm; the crack tapers to its end. */
  crackWidth: number;
  /** Branching, zigzag and chipped edges, each 0 to 1. */
  crackBranch: number;
  crackJag: number;
  crackRough: number;
  /** The same number, the same cracks. */
  crackSeed: number;
  /** Fill the notch with a body of its own (gold, a second filament), its top `crackRecess` mm below the surface. */
  crackGold: boolean;
  crackRecess: number;
  /**
   * The pattern as a part of its own, for a second colour (Discussion #1347): raised, what stands out of the body
   * (the textured body less the body as it was), the body staying as it was; cut in, what was cut away, the body
   * carrying the cut - the cracks' gold for every pattern, filled up to the surface. Only for a pattern raised or
   * cut in, not both ways; with the cracks' gold, the gold is their part. See SurfaceTextureResult.part.
   */
  patternPart: boolean;
  /** The pattern part's colour, #rrggbb; empty: the one chosen last, or one that stands out against the body's. */
  patternColor: string;
  /** Text stuck on: the words, the font (as a text shape names it) and the height of the text's box, mm. */
  textContent: string;
  textFont: string;
  textSize: number;
  /** The letters stacked top to bottom instead of side by side (#981). */
  textVertical: boolean;
  /** Where it sits: round the axis (degrees, 0 = the front, 90 = the right) and up it (% of the body's height). */
  textAround: number;
  textHeight: number;
  /** Turned on the surface, degrees. */
  textTurn: number;
  /** Cells, grain, bark, wood and a stone wall: another number, another arrangement; bricks: other bricks lie deeper. */
  seed: number;
  /** Carbon: the weave (the spacing is the width of the upright bands). */
  carbonWeave: SurfaceTextureCarbonWeave;
  /** Carbon: the width of the crossing bands, mm (0: as wide as the upright ones; else an uneven weave). */
  carbonCross: number;
  /**
   * Bricks: the height of a course, mm, from joint to joint (the spacing is a brick's length). The courses are fitted to
   * the height the texture covers, so whole courses go from its bottom to its top.
   */
  brickHeight: number;
  /** Bricks: the joint's width, mm. */
  brickJoint: number;
  brickBond: SurfaceTextureBrickBond;
  /** Bricks: how unevenly they lie, 0 to 1 - at 1 a brick sinks by up to half the depth, each its own way. */
  brickVary: number;
  /**
   * Bricks, with the pattern as a part of its own (`patternPart`): every brick a body of its own on the body as it was,
   * which shows between them as the mortar (Discussion #3023, see surfaceTextureLooseBricks.ts). Only for a texture of
   * one layer, and only on flat faces; which way the pattern goes does not count then.
   */
  brickLoose: boolean;
  /** Loose bricks: how much their lengths and the courses' heights differ, 0 to 1, as rough stone blocks laid in courses. */
  brickSizes: number;
  /**
   * Loose bricks: the share of the walls a layer of plaster still covers, 0 to 1 (0: none); the bricks show where it has
   * crumbled away, in patches about `brickPlasterHole` mm across. It stands `brickPlasterDepth` mm out over the bricks
   * and is a part of its own.
   */
  brickPlaster: number;
  brickPlasterHole: number;
  brickPlasterDepth: number;
  /**
   * Siding (the spacing is a board's height, from one board's lower edge to the next one's; the depth how far a board
   * stands out at its thick edge): which way the boards run. Level boards begin at the body's bottom, so a whole board
   * stands on it (see SurfaceTextureLayout.sidingRows).
   */
  sidingBoards: SurfaceTextureSidingBoards;
  /**
   * Siding: how far the boards lean out over each other, 0 to 1. At 1 a board's face runs from the wall at its top edge to
   * the full depth at its lower edge, as clapboards do; at 0 the boards lie flat, with only the joint between them.
   */
  sidingLap: number;
  /** Siding: the width of the joint between two boards, mm (0: none, the boards' step is all there is). */
  sidingGap: number;
  /**
   * Half-timbering (the spacing is a panel's width, from post to post; the depth how far the beams stand out): a storey's
   * height, mm, from sill to plate. Both are fitted as bricks are (see fitTimber): whole panels round a round body and
   * from edge to edge of a flat side, whole storeys from the bottom edge up.
   */
  timberHeight: number;
  /** Half-timbering: a beam's width, mm, the same for posts, sills, rails and braces. */
  timberBeam: number;
  /** Half-timbering: how many rails run across each storey between sill and plate, 0 to 2 (they split it evenly). */
  timberRails: number;
  timberBracing: SurfaceTextureTimberBracing;
  /**
   * Half-timbering: the grain along the beams, 0 (none) through fine to 1 (strong); 0.5 is the grain it had when it was
   * only on or off (see timberGrooves). Saved as true or false before: true is 0.5, false 0.
   */
  timberGrain: number;
  /**
   * Natural stone wall (the spacing is a stone's size: a course's height on average): how much the stones and courses
   * differ in size, 0 to 1 (1: from small stones to ones twice as large, now and then two small ones in one course).
   */
  stoneVary: number;
  /** Natural stone wall: 0 broken stone with sharp edges (irregular polygons), 1 rounded field stones, between in between. */
  stoneRound: number;
  /** Natural stone wall: the mortar joint's width, mm. The seed lays the stones out anew. */
  stoneJoint: number;
  /**
   * Roof: its covering. The spacing is a course's height (what a piece shows of itself), up the slope; a metal roof's
   * the distance between two seams. The courses begin at the body's lowest point, the eave, and run level along it.
   * The seed lays shakes and slates out anew.
   */
  roofType: SurfaceTextureRoofType;
  /** Roof: a piece's width, mm (0: the covering's own, a share of the course's height); a metal roof's panel width. */
  roofWidth: number;
  /** Roof: the joint between two pieces of a course, mm (0: none). Pantiles and metal have none. */
  roofGap: number;
  /**
   * Roof round a cone (Discussion #3127): every course gets as many pieces as fit where it lies, so they keep their width
   * up to the tip, and where the cone is narrower than a piece it stays plain. False: the same number in every course, as
   * it was made up to 1.220.0; a roof saved then keeps that (see roofAsSaved). Only for ROOF_CONE_KINDS.
   */
  roofPerCourse: boolean;
  /**
   * Squares and triangles: the gap between two of them, mm, from side to side (the spacing is a square's or a triangle's
   * side). Size and gap stay as set; round a body the gap is rounded so that a whole number goes round (see fitTiles).
   * Triangles stand in rows, pointing up and down in turn.
   */
  tileGap: number;
  /** Squares and triangles: the first row starts right at the bottom edge and reaches down to the first layer (for a brim). */
  tileFromBottom: boolean;
  /**
   * Squares as a checkerboard (Discussion #2801): every other square, as the dark ones of a chessboard, only this share
   * less deep (raised: less high), 0 to 1. 0: all alike; 1: they stay at the surface, and only the others stand out or
   * are pressed in - with the pattern as a part of its own, the board's second colour. Round a body an even number goes
   * round, so the board closes at the seam (see fitTiles).
   */
  tileChecker: number;
  /** Bark: which tree's (the spacing is the size of its pieces or marks). */
  barkType: SurfaceTextureBarkType;
  /** Wood grain: which wood, and how the piece was cut from the trunk. */
  woodType: SurfaceTextureWoodType;
  woodCut: SurfaceTextureWoodCut;
  /** Wood grain, and the ends of a log with bark: an annual ring's width, mm - fine grain or coarse. */
  ringWidth: number;
  /** Wood grain: how many knots, and how unevenly the tree grew (0 to 1). */
  woodKnots: number;
  woodWobble: number;
  /** Image: which one (light = the full depth); "own" is `imageOwn`. The tile's width is the spacing. */
  image: SurfaceTextureImage;
  /** One's own image: its grey values, at most SURFACE_TEXTURE_OWN_IMAGE_SIZE points a side. */
  imageOwn: SurfaceTextureOwnImage | null;
  /** The tile's height, mm (0: as high as the image is for its width). */
  tileHeight: number;
  /** The tiles turned on the surface, degrees. */
  imageTurn: number;
  /** Light and dark swapped. */
  imageInvert: boolean;
  /** Softened over this many points of the image. */
  imageBlur: number;
  imageTiling: SurfaceTextureTiling;
  /** Tufted upholstery (the spacing is a cushion's width, see surfaceTextureTufted.ts): how the cushions lie. */
  tuftStyle: TuftStyle;
  /** A cushion's height, mm (0: as its style has it for the width); hexagons: from row to row. Fitted to the body, as the width is. */
  tuftHeight: number;
  /** Diamonds: how far the seams bend in an S from button to button, 0 to 1. */
  tuftCurve: number;
  /** How plump the cushions are, 0 (a soft swell) to 1 (full up to the seam). */
  tuftPuff: number;
  /** The seam, its width in mm (not a crease's), and how deep it lies between two buttons: 0 (only these pull the cushions down) to 1. */
  tuftSeam: TuftSeam;
  tuftSeamWidth: number;
  tuftSeamDepth: number;
  /** Folds running out from the buttons (a puffer: gathers along its seams), 0 to 1. */
  tuftFolds: number;
  /** What the cushions are covered with, how large its grain is and how deep, mm. */
  tuftSurface: TuftSurface;
  tuftSurfaceSize: number;
  tuftSurfaceDepth: number;
  /** The button (or none), across in mm, and how high it stands as a share of the depth. */
  tuftButton: TuftButton;
  tuftButtonSize: number;
  tuftButtonHeight: number;
  /** What a button's face is made of - "image": the image of `image` and its settings, one on every button - how large and how deep, mm. */
  tuftButtonSurface: TuftButtonSurface;
  tuftButtonSurfaceSize: number;
  tuftButtonSurfaceDepth: number;
  /** With the pattern as a part of its own: only the buttons are that part, the cushions stay the body's. */
  tuftButtonPart: boolean;
  /**
   * The letters' outlines, made from the words and the font where fonts are at hand (see surfaceTextOutline.ts):
   * rings [x0, y0, x1, y1, ...] in mm, y up, the text's box centred on 0, 0. Inside by the even-odd rule.
   */
  textOutline: number[][];
};

export const SURFACE_TEXTURE_DEFAULTS: Readonly<SurfaceTextureSettings> = Object.freeze({
  pattern: "knurl",
  modelScale: 0,
  spacing: 3,
  depth: 0.6,
  width: 0.6,
  profile: "pointed",
  bumpGrid: "staggered",
  angle: 30,
  faceTurn: 0,
  capStyle: "auto",
  capEdge: "auto",
  direction: "inward",
  knurlLines: false,
  easedRunOut: false,
  asIn1213: false,
  asIn1217: false,
  projection: "auto",
  axis: "z",
  bottomFree: 30,
  // Around a cylinder, grooves on a level face would become rays to the middle (the inside
  // of a cup's bottom): the top stays smooth up to 30 degrees too.
  topFree: 30,
  zoneFrom: 0,
  zoneTo: 100,
  keepEdges: true,
  edgeAngle: 30,
  fade: 1,
  margin: 0,
  outside: true,
  inside: false,
  detail: "medium",
  masks: [],
  faces: [],
  exceptFaces: [],
  region: null,
  exceptRegions: [],
  topoStyle: "lines",
  crackStyle: "crack",
  crackStart: "top",
  crackCount: 5,
  crackLength: 60,
  crackWidth: 1.5,
  crackBranch: 0.4,
  crackJag: 0.5,
  crackRough: 0.3,
  crackSeed: 1,
  crackGold: false,
  crackRecess: 0.3,
  patternPart: false,
  patternColor: "",
  textContent: "Layerling",
  textFont: "Multilanguage",
  textSize: 10,
  textVertical: false,
  textAround: 0,
  textHeight: 50,
  textTurn: 0,
  textOutline: [],
  seed: 1,
  carbonWeave: "twill22",
  carbonCross: 0,
  brickHeight: 4,
  brickJoint: 0.8,
  brickBond: "running",
  brickVary: 0,
  brickLoose: false,
  brickSizes: 0,
  brickPlaster: 0,
  brickPlasterHole: 12,
  brickPlasterDepth: 0.4,
  sidingBoards: "level",
  sidingLap: 1,
  sidingGap: 0.4,
  timberHeight: 30,
  timberBeam: 2.4,
  timberRails: 1,
  timberBracing: "mixed",
  timberGrain: 0.5,
  stoneVary: 0.5,
  stoneRound: 0.5,
  stoneJoint: 0.8,
  roofType: "shingles",
  roofWidth: 0,
  roofGap: 0.3,
  roofPerCourse: true,
  tileGap: 2,
  tileFromBottom: false,
  tileChecker: 0,
  barkType: "oak",
  woodType: "oak",
  woodCut: "log",
  ringWidth: 3,
  woodKnots: 0,
  woodWobble: 0.5,
  image: "topography",
  imageOwn: null,
  tileHeight: 0,
  imageTurn: 0,
  imageInvert: false,
  imageBlur: 0,
  imageTiling: "repeat",
  tuftStyle: "diamond",
  tuftHeight: 0,
  tuftCurve: 0,
  tuftPuff: 0.5,
  tuftSeam: "crease",
  tuftSeamWidth: 0.8,
  tuftSeamDepth: 0.75,
  tuftFolds: 0,
  tuftSurface: "smooth",
  tuftSurfaceSize: 1.6,
  tuftSurfaceDepth: 0.2,
  tuftButton: "round",
  tuftButtonSize: 3.5,
  tuftButtonHeight: 0.55,
  tuftButtonSurface: "smooth",
  tuftButtonSurfaceSize: 1.2,
  tuftButtonSurfaceDepth: 0.3,
  tuftButtonPart: false,
});

type NumberKey = { [K in keyof SurfaceTextureSettings]: SurfaceTextureSettings[K] extends number ? K : never }[keyof SurfaceTextureSettings];

export const SURFACE_TEXTURE_LIMITS: Record<NumberKey, [number, number]> = {
  // From 10 on, 0 being none (see normalizeSurfaceTextureScale).
  modelScale: [0, 500],
  spacing: [0.5, 200],
  depth: [0.05, 5],
  width: [0.1, 1],
  angle: [-90, 90],
  faceTurn: [-180, 180],
  bottomFree: [0, 90],
  topFree: [0, 90],
  zoneFrom: [0, 100],
  zoneTo: [0, 100],
  edgeAngle: [5, 90],
  fade: [0, 10],
  margin: [0, 30],
  crackCount: [0, 24],
  crackLength: [5, 300],
  crackWidth: [0.2, 8],
  crackBranch: [0, 1],
  crackJag: [0, 1],
  crackRough: [0, 1],
  crackSeed: [0, 99999],
  crackRecess: [0, 3],
  textSize: [2, 200],
  textAround: [-180, 180],
  textHeight: [0, 100],
  textTurn: [-180, 180],
  seed: [1, 9999],
  carbonCross: [0, 50],
  brickHeight: [0.5, 100],
  brickJoint: [0.1, 10],
  brickVary: [0, 1],
  brickSizes: [0, 1],
  brickPlaster: [0, 0.95],
  brickPlasterHole: [1, 100],
  brickPlasterDepth: [0.1, 5],
  sidingLap: [0, 1],
  sidingGap: [0, 10],
  timberHeight: [3, 300],
  timberBeam: [0.3, 30],
  timberRails: [0, 2],
  timberGrain: [0, 1],
  stoneVary: [0, 1],
  stoneRound: [0, 1],
  stoneJoint: [0.1, 10],
  roofWidth: [0, 200],
  roofGap: [0, 5],
  tileGap: [0.2, 50],
  tileChecker: [0, 1],
  ringWidth: [0.3, 20],
  woodKnots: [0, 12],
  woodWobble: [0, 1],
  tileHeight: [0, 200],
  imageTurn: [-180, 180],
  imageBlur: [0, 8],
  tuftHeight: [0, 200],
  tuftCurve: [0, 1],
  tuftPuff: [0, 1],
  tuftSeamWidth: [0.2, 10],
  tuftSeamDepth: [0, 1],
  tuftFolds: [0, 1],
  tuftSurfaceSize: [0.4, 20],
  tuftSurfaceDepth: [0.05, 2],
  tuftButtonSize: [0.8, 60],
  tuftButtonHeight: [0.05, 1],
  tuftButtonSurfaceSize: [0.4, 20],
  tuftButtonSurfaceDepth: [0.05, 2],
};

const CHOICES = {
  pattern: SURFACE_TEXTURE_PATTERNS,
  profile: SURFACE_TEXTURE_PROFILES,
  direction: SURFACE_TEXTURE_DIRECTIONS,
  projection: SURFACE_TEXTURE_PROJECTIONS,
  axis: SURFACE_TEXTURE_AXES,
  detail: SURFACE_TEXTURE_DETAILS,
  topoStyle: SURFACE_TEXTURE_TOPO_STYLES,
  crackStyle: SURFACE_TEXTURE_CRACK_STYLES,
  crackStart: SURFACE_TEXTURE_CRACK_STARTS,
  carbonWeave: SURFACE_TEXTURE_CARBON_WEAVES,
  brickBond: SURFACE_TEXTURE_BRICK_BONDS,
  sidingBoards: SURFACE_TEXTURE_SIDING_BOARDS,
  roofType: SURFACE_TEXTURE_ROOF_TYPES,
  timberBracing: SURFACE_TEXTURE_TIMBER_BRACINGS,
  barkType: SURFACE_TEXTURE_BARK_TYPES,
  woodType: SURFACE_TEXTURE_WOOD_TYPES,
  woodCut: SURFACE_TEXTURE_WOOD_CUTS,
  image: SURFACE_TEXTURE_IMAGES,
  imageTiling: SURFACE_TEXTURE_TILINGS,
  bumpGrid: SURFACE_TEXTURE_BUMP_GRIDS,
  capStyle: SURFACE_TEXTURE_CAP_STYLES,
  capEdge: SURFACE_TEXTURE_CAP_EDGES,
  tuftStyle: TUFT_STYLES,
  tuftSeam: TUFT_SEAMS,
  tuftSurface: TUFT_SURFACES,
  tuftButton: TUFT_BUTTONS,
  tuftButtonSurface: TUFT_BUTTON_SURFACES,
} as const;

/** Points per half crack width, by detail. */
const CRACK_STEPS: Record<SurfaceTextureDetail, number> = { coarse: 1.5, medium: 2.5, fine: 4 };
/** Text: points per height of the text's box, by detail. */
const TEXT_STEPS: Record<SurfaceTextureDetail, number> = { coarse: 16, medium: 28, fine: 45 };
/** Settings that are free words rather than a choice, and how long they may be. */
const FREE_TEXT: Partial<Record<keyof SurfaceTextureSettings, number>> = { textContent: 200, textFont: 120 };
/** At most this many points in a text's outlines. */
export const SURFACE_TEXTURE_MAX_TEXT_POINTS = 60_000;

/** Points per groove width or joint across (grooves, knurling, honeycomb). */
const CROSS_STEPS: Record<SurfaceTextureDetail, number> = { coarse: 6, medium: 10, fine: 16 };
/** How far a cut S-shaped tile's edge and butt lean, mm. */
const S_TILE_WALL = SURFACE_MIN_EDGE * 1.25;

/** Where an S-shaped tile of this width is cut up the slope: at both sides of its edge and at the places of its profile. */
function sTileCutPlaces(W: number, detail: SurfaceTextureDetail) {
  const places = [S_TILE_WALL, W - S_TILE_WALL];
  for (const t of sTilePlaces(CROSS_STEPS[detail])) if (places.every((place) => Math.abs(t * W - place) > 2 * S_TILE_WALL)) places.push(t * W);
  return places.sort((a, b) => a - b);
}
/**
 * On the straight faces of an angular body the pattern does not fade out towards a smooth edge but ends at a straight
 * border, the fade's width away, in a short steep wall this wide (mm). Faded, a groove's or a bump's end is curved, and
 * the long cut triangles there showed it in teeth; this way everything up to the border is flat or the pattern itself.
 */
const BORDER_WALL = 0.15;
/**
 * With no fade that wall is this wide, mm, the pattern's border this far from what stays smooth (see borderFade): far
 * below anything a nozzle draws, and wide enough that its cut is not merged into the rim (see SURFACE_MIN_EDGE).
 */
const BORDER_LEAST = 0.05;
/**
 * A pattern standing out of the body runs out over the fade right up to the edge of what stays smooth, not cut off at a
 * border with a wall (see BORDER_WALL): a flat frame stayed round it. The run-out is refined to this share of the fade,
 * or rope 3 mm high came down over a few long triangles, frayed.
 */
const RUN_OUT_STEPS = 4;
/** Under a slope (see endsInSlope), flat as it is, two such steps are enough; over a fade narrower than this, mm, one. */
const SLOPE_STEPS = 2;
const SLOPE_LEAST = 0.2;
/** Pattern and slope this close, as a share of the slope's height, count as meeting there (see cutUnderSlopeAsLaid). */
const SLOPE_MEETS = 1e-3;
/** How far two slopes' ridge stands over what the triangles show there, as a share of their height, to be cut (see cutSlopeRidges). */
const SLOPE_RIDGE = 0.05;
/**
 * The slope begins this far from the edge, mm: points closer to it are merged into those on it (see SURFACE_MIN_EDGE),
 * and raised a little they took the edge off its line.
 */
const SLOPE_FOOT = 1.25 * SURFACE_MIN_EDGE;
/** How far the distance to the nearest border rises over what an edge's ends say, mm, for the edge to be split half way (see cutHalfWay). */
const HALF_WAY_LEAST = 0.05;
type NearestFree = NonNullable<ReturnType<typeof fadeWeights>["nearest"]>;

/** In how many steps a pattern standing out is cut round a corner of an outline (see cornerCuts). */
const CORNER_STEPS = 4;
/** Where a weave's stakes are cut across (see weaveCuts): shares of the stake's half width from its middle. */
const WEAVE_STAKE_PLACES = [0.4, 0.7, 0.87, 0.95, 0.99];
/**
 * Where its weavers' bands are cut along: shares of the band's half height from its middle (its joints too). The two
 * closest to the joint hold the step there to a narrow band of even width: from 0.9 on, the points of the grid left
 * between the last cut and the joint (on a box's long walls the grid runs aslant) each sloped down to it on their own,
 * in teeth (Discussion #2281).
 */
const WEAVE_BAND_PLACES = [0.4, 0.7, 0.9, 0.97, 0.99];
/** How many of those a weave is cut at when all of them would go beyond the triangle budget (see weaveCuts). */
const WEAVE_BAND_FIRST = 3;
/**
 * About how many times its grid's triangles a weave round the axis has once cut at its stakes and the bands' first
 * places (see weaveCuts). A grid that would go beyond the budget so is made coarser first: with half the budget, as
 * honeycomb takes, the cuts of a large box went beyond it, were all left out, and its stakes, joints and rim came out
 * in teeth over the grid (Discussion #2281).
 */
const WEAVE_CUT_GROWTH = 2.7;
/** How far past the fade the distance to a smooth edge is known: the longest triangle on a straight face reaching into it. */
const FADE_BEYOND = 10;
/**
 * Straight smooth edges at least this long (mm) are cut along on their own, at most this many on one flat face (a box, a
 * plate, a prism); a round rim of many short sides is cut along the distance to the nearest of them.
 */
const BORDER_LINE_MIN = 3;
const BORDER_LINES_MAX = 16;
/** Points per spacing for the patterns refined evenly. */
const DETAIL_STEPS: Record<SurfaceTextureDetail, number> = { coarse: 3, medium: 5, fine: 8 };
/**
 * Default triangle budget of a result. The textured body is kept as a mesh in the design and in
 * every undo step, so it stays well below what a slicer would take; a preview uses less and a
 * coarser grid.
 */
export const SURFACE_TEXTURE_MAX_TRIANGLES = 600_000;
export const SURFACE_TEXTURE_PREVIEW_TRIANGLES = 200_000;

/** Cut along their cell borders (see sliceCells; bricks: sliceBricks; squares and triangles: sliceTiles; half-timbering: sliceTimber). */
const CELL_PATTERNS: readonly SurfaceTexturePattern[] = ["honeycomb", "bumps", "cells", "bricks", "timber", "squares", "triangles"];
/** A face looks straight along an axis when its normal lies within 2 degrees of it (as a box's sides do). */
const STRAIGHT_FLAT = 0.9994;
/**
 * Bricks, half-timbering, stone walls, squares and triangles all round (Discussion #1204): a face leaning up to 45 degrees
 * off an axis counts as that axis' flat face too. On a slightly bent wall (a model railway's, its outside a row of
 * narrow faces each turned a little further) only the faces within 2 degrees of the axis were cut along the joints; the
 * others were refined and took the pattern's value at their points, and the joints there came out ragged, doubled and
 * broken off. Now they are cut as the straight ones, seen along the axis - the bricks there a little longer, by 1/cos
 * of the lean (15 % at 30 degrees, 23 % on a roof of 35) - and the pattern there is that axis' projection alone (see
 * wallWeights). Up to 30 degrees at first: a gable roof's sides, most of them steeper (Discussion #2683, a roof of 35
 * degrees), blended the view from above with the one from the side, were not cut, and their joints came out in teeth with
 * the side's bricks showing faintly through. Just under 45 degrees, so no face counts for two axes; from 40 degrees on
 * the next view begins to show faintly (see wallWeights).
 */
const LEANING_FLAT = Math.cos((44.9 * Math.PI) / 180);
/** The patterns whose joints and edges are cut along straight lines in the plane, which a leaning face takes too (see LEANING_FLAT). */
const WALL_PATTERNS: readonly SurfaceTexturePattern[] = ["bricks", "timber", "stones", "squares", "triangles", "tufted"];

/** Tiles of one size with one gap in a grid (see fitTiles, tileValue and sliceTiles). */
const TILE_PATTERNS: readonly SurfaceTexturePattern[] = ["squares", "triangles"];
/**
 * A flat square's or triangle's wall, mm across: as steep as a print shows it cleanly, as a brick's flat joint is. It
 * lies in the gap, so the tile's face keeps its size; in a narrow gap it takes at most TILE_WALL_SHARE of it.
 */
const TILE_WALL = 0.1;
const TILE_WALL_SHARE = 0.45;
/**
 * A point this close to a tile's wall line, mm, lies on it (see tileRise): a little more than the cuts' SURFACE_MIN_EDGE,
 * as a point left at just that distance came out on either side of it, by a rounding error.
 */
const TILE_SNAP = 1.25 * SURFACE_MIN_EDGE;
/**
 * About how many triangles cutting a square or a triangle makes (flat, before short edges and flat points are merged),
 * and by how much the cut may go beyond the budget at most (merging brings it down to about half).
 */
const TILE_COST = 160;
const TILE_CUT_LIMIT = 2;
/**
 * The same for honeycomb, cells and bumps: about how many triangles one of them makes, measured on a box, and
 * how far beyond the budget the cut may go. Further than for tiles: a pattern of a few thousand cells is cut as ever,
 * only one that would take minutes and millions of triangles is not (honeycomb 1 mm wide on a 100 mm cube made 4.6 million).
 */
const CELL_COST: Partial<Record<SurfaceTexturePattern, number>> = { honeycomb: 140, cells: 110, bumps: 42 };
const CELL_CUT_LIMIT = 4;
/** Around a cylinder a whole number of cells, stitches, strands, stakes or tiles goes round. */
const ROUND_PATTERNS: readonly SurfaceTexturePattern[] = ["honeycomb", "bumps", "cells", "hammered", "topographic", "knit", "rope", "weave", "carbon", "bark", "image"];
const SQRT3 = Math.sqrt(3);

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Settings completed and kept within their limits; anything unknown or not a plain value falls
 * back to the default. Safe for whatever a saved file, a link or an assistant brings.
 */
export function normalizeSurfaceTexture(input: unknown): SurfaceTextureSettings {
  const source = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out: SurfaceTextureSettings = { ...SURFACE_TEXTURE_DEFAULTS };
  const target = out as Record<string, unknown>;
  (Object.keys(SURFACE_TEXTURE_DEFAULTS) as (keyof SurfaceTextureSettings)[]).forEach((key) => {
    const value = source[key];
    if (typeof value !== "number" && typeof value !== "string" && typeof value !== "boolean") return;
    const fallback = SURFACE_TEXTURE_DEFAULTS[key];
    if (typeof fallback === "number") {
      const n = typeof value === "string" && value.trim() === "" ? NaN : Number(value);
      if (Number.isFinite(n)) target[key] = n;
    } else if (FREE_TEXT[key] !== undefined) {
      if (typeof value === "string") target[key] = value.slice(0, FREE_TEXT[key]);
    } else if (typeof fallback === "boolean") {
      if (typeof value === "boolean") target[key] = value;
      else if (value === "true" || value === "false") target[key] = value === "true";
    } else if ((CHOICES[key as keyof typeof CHOICES] as readonly string[] | undefined)?.includes(String(value))) {
      // Lists and objects (masks, outlines, one's own image) have their own checks below.
      target[key] = String(value);
    }
  });
  // The grain was only on or off: a design saved then keeps it as it was (true the grain it had, see timberGrooves).
  const grain = source.timberGrain;
  if (typeof grain === "boolean" || grain === "true" || grain === "false") out.timberGrain = grain === true || grain === "true" ? TIMBER_GRAIN_AS_BEFORE : 0;
  (Object.keys(SURFACE_TEXTURE_LIMITS) as NumberKey[]).forEach((key) => {
    out[key] = clamp(out[key], ...SURFACE_TEXTURE_LIMITS[key]);
  });
  if (out.zoneTo < out.zoneFrom) [out.zoneFrom, out.zoneTo] = [out.zoneTo, out.zoneFrom];
  out.crackCount = Math.round(out.crackCount);
  out.crackSeed = Math.round(out.crackSeed);
  out.seed = Math.round(out.seed);
  out.woodKnots = Math.round(out.woodKnots);
  out.timberRails = Math.round(out.timberRails);
  // Siding is cut as grooves are, which run at `angle`: level boards are grooves running level, upright ones upright.
  if (out.pattern === "siding") out.angle = out.sidingBoards === "upright" ? 0 : 90;
  // What a pattern is not told starts as it looks right (see SURFACE_TEXTURE_STARTERS), not as the knurling would.
  const starter = SURFACE_TEXTURE_STARTERS[out.pattern];
  if (starter) {
    (Object.keys(starter) as (keyof SurfaceTextureSettings)[]).forEach((key) => {
      if (source[key] === undefined) (target as Record<string, unknown>)[key] = starter[key];
    });
  }
  // In a model scale the sizes it is not told are the real ones at that scale (Discussion #2924).
  out.modelScale = surfaceTextureTakesScale(out.pattern) ? normalizeSurfaceTextureScale(out.modelScale) : 0;
  const scaled = surfaceTextureScaleSizes(out);
  (Object.keys(scaled) as (keyof typeof scaled)[]).forEach((key) => {
    if (source[key] === undefined) out[key] = clamp(scaled[key]!, ...SURFACE_TEXTURE_LIMITS[key]);
  });
  out.patternColor = typeof source.patternColor === "string" && /^#[0-9a-f]{6}$/i.test(source.patternColor) ? source.patternColor.toLowerCase() : "";
  out.imageOwn = normalizeSurfaceTextureOwnImage(source.imageOwn);
  // One's own image asked for without one: the first ready image.
  if (out.image === "own" && !out.imageOwn) out.image = SURFACE_TEXTURE_IMAGE_PRESETS[0];
  if (out.pattern === "image" && source.spacing === undefined) out.spacing = surfaceTextureImageTile(out.image);
  // A bark starts at its own size and depth, a wood at its own ring width.
  if (out.pattern === "bark") {
    if (source.spacing === undefined) out.spacing = BARK_STARTS[out.barkType].spacing;
    if (source.depth === undefined) out.depth = BARK_STARTS[out.barkType].depth;
  }
  if (out.pattern === "wood" && source.ringWidth === undefined) out.ringWidth = WOOD_RINGS[out.woodType];
  // Laid evenly is only for patterns without a direction (see surfaceTextureLiesEvenly): another one is laid as the body asks.
  if (out.projection === "even" && !surfaceTextureLiesEvenly(out)) out.projection = "auto";
  // Wrinkle paint lies in space and asks for no projection: its grid is laid as the body asks, so a projection left over
  // from another pattern (all round on a cup) cannot keep a round body from having its strips cut (see cutStrips).
  if (out.pattern === "wrinkle") out.projection = "auto";
  out.masks = normalizeSurfaceTextureMasks(source.masks);
  out.region = normalizeSurfaceTextureRegion(source.region);
  // A region is the layer's place: faces picked as well would not count.
  out.faces = out.region ? [] : normalizeSurfaceTextureFaces(source.faces);
  // Faces left to other layers count only for a layer that picks none of its own.
  out.exceptFaces = out.faces.length || out.region ? [] : normalizeSurfaceTextureFaces(source.exceptFaces);
  out.exceptRegions = normalizeSurfaceTextureRegions(source.exceptRegions);
  out.textOutline = normalizeSurfaceTextOutline(source.textOutline);
  return out;
}

/**
 * Where a pattern starts when it is chosen, for what it is not told: bumps as half balls (the V a groove gets by default
 * would make them cones), knitting, rope and weave raised and round as their models, at the size those were measured
 * at, and bricks three times as long as a course is high, with the joints' flat floor sunk in as mortar. Half-timbering
 * and the stone wall stand out (beams and stones), at sizes for model buildings of about 1:87, up to the corners.
 */
export const SURFACE_TEXTURE_STARTERS: Partial<Record<SurfaceTexturePattern, Partial<SurfaceTextureSettings>>> = {
  // Grooves upright, along the axis; knurling keeps its slant (its two families cross at it).
  grooves: { angle: 0 },
  bumps: { profile: "dome" },
  cells: { spacing: 9, depth: 0.8, width: 0.22, profile: "round" },
  // Hammered dents soft as a hammer's round face leaves them, about 7 mm across: the look of a hand-hammered mug.
  hammered: { spacing: 5, depth: 0.5, profile: "round" },
  // Wrinkle paint (Discussion #2535): soft ridges standing out, about 2.5 mm apart and 1.2 mm wide at their foot (three
  // nozzle lines).
  wrinkle: { spacing: 3, depth: 0.4, width: 0.4, profile: "round", direction: "outward" },
  // Contour lines raised like the ink of a map, about 1.2 mm wide and 4 mm apart: a line three nozzle widths prints.
  topographic: { spacing: 4, depth: 0.4, width: 0.3, profile: "round", direction: "outward" },
  // Bricks run into a box's corners: kept smooth there, the corner stood in a strip of its own between two walls.
  bricks: { spacing: 12, depth: 0.6, profile: "flat", keepEdges: false },
  // Boards of about 20 cm at 1:87, standing out as on a house, up to the corners: kept smooth, the corner stood in a strip.
  siding: { spacing: 2.4, depth: 0.5, direction: "outward", keepEdges: false },
  // A panel about a metre wide and beams of 20 cm at 1:87; a corner post on both sides of a corner, as on a house.
  timber: { spacing: 12, depth: 0.8, direction: "outward", keepEdges: false },
  stones: { spacing: 8, depth: 0.8, direction: "outward", keepEdges: false },
  // Courses of about 22 cm at 1:87, standing out, up to the ridge and the corners; faces up to 10 degrees from level stay
  // smooth (a flat roof or a box's top), so a gentle roof of 15 degrees gets it as a steep one does.
  roof: { spacing: 2.5, depth: 0.5, direction: "outward", keepEdges: false, topFree: 10 },
  // Squares and triangles stand out as tiles with steep walls (see TILE_WALL), sizes a 0.4 mm nozzle draws in whole lines.
  squares: { spacing: 4, depth: 0.6, profile: "flat", direction: "outward" },
  triangles: { spacing: 6, depth: 0.6, profile: "flat", direction: "outward" },
  knit: { spacing: 5, depth: 1.2, width: 0.85, profile: "round", direction: "outward" },
  rope: { spacing: 6, depth: 3, width: 0.6, profile: "round", direction: "outward" },
  weave: { spacing: 10, depth: 1.6, width: 0.6, profile: "round", direction: "outward" },
  // Carbon: bands as fine as a print still shows them, raised a little, a narrow gap between.
  carbon: { spacing: 2.5, depth: 0.4, width: 0.95, profile: "round", direction: "outward" },
  grain: { spacing: 1.2, depth: 0.25 },
  // A piece of a trunk shows its annual rings on its ends: the top and the bottom take the pattern (inward, the bottom
  // stays flat on the bed).
  // Bark and wood go up to the edges: kept smooth, the rim stood out round the log like a column's.
  bark: { topFree: 0, bottomFree: 0, keepEdges: false },
  wood: { depth: 0.8, topFree: 0, bottomFree: 0, keepEdges: false },
  image: { depth: 0.6 },
  // Cushions a hand's breadth across on a sofa, here for a pot or a box: 2 mm plump, the buttons pulled right down.
  tufted: { spacing: 12, depth: 2, direction: "outward" },
};

/** A saved texture's settings; a roof saved before `roofPerCourse` was there keeps the same number of pieces in every course. */
export function roofAsSaved<T>(stored: T): T {
  const { pattern, roofPerCourse } = (stored ?? {}) as Partial<SurfaceTextureSettings>;
  return pattern === "roof" && roofPerCourse === undefined ? { ...stored, roofPerCourse: false } : stored;
}

/**
 * The settings of a body already textured, for laying the same texture on it again unasked (its box hollowed anew, its lid
 * made again): a design saved before knurling out of the body raised its diamonds (issue #3019) keeps the look it has.
 */
export function surfaceTextureAsMade(saved: SurfaceTextureSettings): SurfaceTextureSettings {
  const stored = roofAsSaved(saved);
  const { knurlLines, easedRunOut, asIn1213, asIn1217 } = stored as Partial<SurfaceTextureSettings>;
  if (knurlLines !== undefined && easedRunOut !== undefined && asIn1213 !== undefined && asIn1217 !== undefined) return stored;
  // Each by itself: a design saved between two of the changes has the first of them only.
  return { ...stored, knurlLines: knurlLines ?? true, easedRunOut: easedRunOut ?? true, asIn1213: asIn1213 ?? true, asIn1217: asIn1217 ?? true };
}

/** The settings of a body already textured, for changing its texture or taking it to another body: as a new one is made. */
export function surfaceTextureToChange(stored: unknown): SurfaceTextureSettings {
  return normalizeSurfaceTexture({ ...(stored && typeof stored === "object" ? roofAsSaved(stored) : {}), knurlLines: false, easedRunOut: false, asIn1213: false, asIn1217: false });
}

/** Whether these settings take the image of `image`: the pattern image, and tufting with one on its buttons. */
export function surfaceTextureShowsImage(s: Pick<SurfaceTextureSettings, "pattern" | "tuftButton" | "tuftButtonSurface">) {
  return s.pattern === "image" || (s.pattern === "tufted" && s.tuftButton !== "none" && s.tuftButtonSurface === "image");
}

/** A fitting tile width for an image, mm (one's own: 40). */
export function surfaceTextureImageTile(image: SurfaceTextureImage) {
  return image === "own" ? 40 : SURFACE_TEXTURE_IMAGE_TILE[image];
}

/** A text's outlines kept to what can be used: rings of at least three finite points, within the limit on points. */
export function normalizeSurfaceTextOutline(input: unknown): number[][] {
  if (!Array.isArray(input)) return [];
  const out: number[][] = [];
  let budget = SURFACE_TEXTURE_MAX_TEXT_POINTS * 2;
  for (const ring of input) {
    if (!Array.isArray(ring) || ring.length < 6 || ring.length % 2 !== 0 || ring.length > budget) continue;
    if (!ring.every((value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) < 1e5)) continue;
    out.push(ring.slice());
    budget -= ring.length;
  }
  return out;
}

/** Picked faces, or faces by name (see SURFACE_TEXTURE_FACE_NAMES); at most SURFACE_TEXTURE_MAX_FACES, each once. */
export function normalizeSurfaceTextureFaces(input: unknown): SurfaceTextureFace[] {
  if (!Array.isArray(input)) return [];
  const out: SurfaceTextureFace[] = [];
  const seen = new Set<string>();
  for (const entry of input) {
    if (out.length >= SURFACE_TEXTURE_MAX_FACES) break;
    let face: SurfaceTextureFace | null = null;
    if (typeof entry === "string") {
      const named = FACE_BY_NAME[entry as SurfaceTextureFaceName];
      if (named) face = { at: [...named.at], normal: [...named.normal] };
    } else if (entry && typeof entry === "object") {
      const { at, normal } = entry as { at?: unknown; normal?: unknown };
      const numbers = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === "number" && Number.isFinite(n));
      if (numbers(at) && numbers(normal)) {
        const [nx, ny, nz] = normal as number[];
        const length = Math.hypot(nx, ny, nz);
        if (length > 1e-9) {
          const [ax, ay, az] = (at as number[]).map((value) => clamp(value, -0.05, 1.05));
          face = { at: [ax, ay, az], normal: [nx / length, ny / length, nz / length] };
        }
      }
    }
    if (!face) continue;
    const key = [...face.at, ...face.normal].map((value) => value.toFixed(4)).join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(face);
  }
  return out;
}

/** Whether two lists of masks are the same, number by number (as their JSON would be: 0 and -0 alike). */
export function sameSurfaceTextureMasks(a: readonly SurfaceTextureMask[], b: readonly SurfaceTextureMask[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  const same = (p: readonly number[] | undefined, q: readonly number[] | undefined) => {
    if (p === q) return true;
    if (!p || !q || p.length !== q.length) return false;
    for (let i = 0; i < p.length; i += 1) if (p[i] !== q[i]) return false;
    return true;
  };
  return a.every((mask, i) => mask.mode === b[i].mode && same(mask.planes, b[i].planes) && same(mask.triangles, b[i].triangles) && same(mask.box, b[i].box));
}

/** Masks kept to what can be used: a known mode, whole planes of finite numbers with a normal, within the limits. */
export function normalizeSurfaceTextureMasks(input: unknown): SurfaceTextureMask[] {
  if (!Array.isArray(input)) return [];
  const out: SurfaceTextureMask[] = [];
  for (const entry of input.slice(0, SURFACE_TEXTURE_MAX_MASKS)) {
    if (!entry || typeof entry !== "object") continue;
    const { mode, planes, triangles, box } = entry as { mode?: unknown; planes?: unknown; triangles?: unknown; box?: unknown };
    if (!SURFACE_TEXTURE_MASK_MODES.includes(mode as SurfaceTextureMaskMode)) continue;
    const usableBox = Array.isArray(box) && box.length === 6 && box.every((value) => typeof value === "number" && Number.isFinite(value)) ? (box as number[]) : null;
    // A body of any shape: whole triangles of finite numbers, within the limit.
    if (triangles !== undefined) {
      if (!Array.isArray(triangles) || triangles.length === 0 || triangles.length % 9 !== 0 || triangles.length > SURFACE_TEXTURE_MAX_MASK_TRIANGLES * 9) continue;
      if (!triangles.every((value) => typeof value === "number" && Number.isFinite(value))) continue;
      out.push({ mode: mode as SurfaceTextureMaskMode, planes: [], triangles: [...triangles], ...(usableBox ? { box: [...usableBox] } : {}) });
      continue;
    }
    if (!Array.isArray(planes)) continue;
    if (planes.length === 0 || planes.length % 4 !== 0 || planes.length > SURFACE_TEXTURE_MAX_MASK_PLANES * 4) continue;
    if (!planes.every((value) => typeof value === "number" && Number.isFinite(value))) continue;
    const clean: number[] = [];
    for (let k = 0; k < planes.length; k += 4) {
      const length = Math.hypot(planes[k], planes[k + 1], planes[k + 2]);
      if (length < 1e-9) continue;
      clean.push(planes[k] / length, planes[k + 1] / length, planes[k + 2] / length, planes[k + 3] / length);
    }
    if (clean.length) out.push({ mode: mode as SurfaceTextureMaskMode, planes: clean, ...(usableBox ? { box: [...usableBox] } : {}) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

/** Positions from the editor's inside frame (y up, z to the viewer) into the screen frame (z up, y back). A turn, so winding stays. */
export function insideToScreenPositions(positions: ArrayLike<number>) {
  const out = new Float64Array(positions.length - (positions.length % 3));
  for (let i = 0; i < out.length; i += 3) {
    out[i] = positions[i];
    out[i + 1] = -positions[i + 2];
    out[i + 2] = positions[i + 1];
  }
  return out;
}

/** And back. */
export function screenToInsidePositions(positions: ArrayLike<number>) {
  const out = new Float64Array(positions.length - (positions.length % 3));
  for (let i = 0; i < out.length; i += 3) {
    out[i] = positions[i];
    out[i + 1] = positions[i + 2];
    out[i + 2] = -positions[i + 1] || 0;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Patterns                                                            */
/* ------------------------------------------------------------------ */

const AXIS_INDEX: Record<SurfaceTextureAxis, number> = { x: 0, y: 1, z: 2 };

/** The two axes across `axis`, in order. */
function acrossAxes(axis: SurfaceTextureAxis): [number, number] {
  const ax = AXIS_INDEX[axis];
  return ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1];
}

/** Falls from the middle (t = 0, value 1) to the edge (t = 1, value 0). */
export function surfaceFalloff(t: number, profile: SurfaceTextureProfile) {
  if (t >= 1) return 0;
  if (t <= 0) return 1;
  if (profile === "pointed") return 1 - t;
  if (profile === "flat") return clamp((1 - t) / 0.25, 0, 1);
  if (profile === "dome") return Math.sqrt(1 - t * t);
  return 0.5 * (1 + Math.cos(Math.PI * t));
}

function stripe(u: number, v: number, angleDeg: number, period: number, s: SurfaceTextureSettings) {
  const a = (angleDeg * Math.PI) / 180;
  const x = (u * Math.cos(a) - v * Math.sin(a)) / period;
  return surfaceFalloff(Math.abs(x - Math.floor(x) - 0.5) / (s.width / 2), s.profile);
}

/** Grooves, knurling and siding: stripes of one width, cut into strips along them (see sliceStripes). */
function striped(s: SurfaceTextureSettings) {
  return s.pattern === "grooves" || s.pattern === "knurl" || s.pattern === "siding";
}

/**
 * The step between two boards of siding, mm across: as steep as a print shows it cleanly, as a tile's wall is (see
 * TILE_WALL). A displaced surface cannot stand upright, so the step is this narrow slope; on a narrow board it takes at
 * most SIDING_WALL_SHARE of its height.
 */
const SIDING_WALL = 0.1;
const SIDING_WALL_SHARE = 0.125;

/** A board of siding `P` mm high: its step's width, its joint's width (at most half the board) and its face's height at the thin edge. */
function sidingBoard(P: number, s: SurfaceTextureSettings) {
  return { wall: Math.min(SIDING_WALL, P * SIDING_WALL_SHARE), gap: clamp(s.sidingGap, 0, P / 2), low: 1 - clamp(s.sidingLap, 0, 1) };
}

/**
 * Siding across one board, 0 to 1: `y` mm from the board's thin edge (the top of a level board) towards its thick one, of
 * `P`. First the joint's floor, then a step up to the face's thin edge, the face leaning out to the full depth, and
 * the step down to the next board's joint. Cut into the body instead of standing out, the same shape is counted from
 * the other side: the thick edge stays at the surface and the joint lies deepest.
 */
function sidingProfile(y: number, P: number, s: SurfaceTextureSettings) {
  const { wall, gap, low } = sidingBoard(P, s);
  let value: number;
  if (y < gap) value = 0;
  else if (y < gap + wall) value = (low * (y - gap)) / wall;
  else if (y < P - wall) value = low + ((1 - low) * (y - gap - wall)) / Math.max(1e-9, P - 2 * wall - gap);
  else value = clamp((P - y) / wall, 0, 1);
  return s.direction === "inward" ? 1 - value : value;
}

/** Siding at (u, v): boards `period` high across the stripes' way, as stripe() measures it. */
function sidingValue(u: number, v: number, angleDeg: number, period: number, s: SurfaceTextureSettings) {
  const a = (angleDeg * Math.PI) / 180;
  const x = (u * Math.cos(a) - v * Math.sin(a)) / period;
  return sidingProfile((x - Math.floor(x)) * period, period, s);
}

/** Where level boards of siding begin along v on a side (see SurfaceTextureLayout.sidingRows); a top or bottom has none. */
function sidingOrigin(layout: SurfaceTextureLayout, axis: number) {
  return axis < 3 ? layout.sidingRows?.origin ?? 0 : 0;
}

/** Hexagon grid with centre spacing `size` (a corner up): distance to the cell's middle and to its border. */
function hexCell(u: number, v: number, size: number) {
  const c = hexSite(u, v, size);
  const ou = u - c.x, ov = v - c.y;
  const hex = Math.max(Math.abs(ou), Math.abs(ou * 0.5 + ov * (SQRT3 / 2)), Math.abs(-ou * 0.5 + ov * (SQRT3 / 2)));
  return { center: Math.hypot(ou, ov), edge: size / 2 - hex };
}

/** The middle of the hexagon at (u, v): its key and place. */
function hexSite(u: number, v: number, spacing: number) {
  const size = spacing / SQRT3;
  const q = ((SQRT3 / 3) * u - v / 3) / size;
  const r = ((2 / 3) * v) / size;
  const x = q, z = r, y = -q - r;
  let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
  const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dy > dz) ry = -rx - rz;
  else rz = -rx - ry;
  return { key: (rx + 50000) * 100000 + (rz + 50000), x: size * SQRT3 * (rx + rz / 2), y: size * 1.5 * rz };
}

/** The bump nearest (u, v): its key and middle, on the hexagon grid or (straight) on a square one, `spacing` apart. */
function bumpSite(u: number, v: number, spacing: number, grid: SurfaceTextureBumpGrid) {
  if (grid === "staggered") return hexSite(u, v, spacing);
  const qx = Math.round(u / spacing), qy = Math.round(v / spacing);
  return { key: (qx + 50000) * 100000 + (qy + 50000), x: qx * spacing, y: qy * spacing };
}

/** Normals of the hexagon's six sides (as hexCell: a corner up). */
const HEX_NORMALS = [1, 0, 0.5, SQRT3 / 2, -0.5, SQRT3 / 2, -1, 0, -0.5, -SQRT3 / 2, 0.5, -SQRT3 / 2];

export function hash3(i: number, j: number, k: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Cells: the points of the 5 × 5 grid cells round (u, v), their key and the squared distance (see cellSites). */
const CELL_PTS = new Float64Array(50);
const CELL_D = new Float64Array(25);
const CELL_KEY = new Float64Array(25);

/**
 * Cells (Voronoi) in the pattern's plane: one point in every grid cell of `cell` mm, set off by the seed. With `around`
 * (around a cylinder) the grid repeats exactly after that many cells: no seam. Fills CELL_PTS, CELL_D and CELL_KEY with
 * the 25 points round (u, v); returns how many and which is nearest.
 */
function cellSites(u: number, v: number, cell: number, around: number | null, seed: number) {
  const ci = Math.floor(u / cell), cj = Math.floor(v / cell);
  let d1 = Infinity, k1 = 0, n = 0;
  for (let dj = -2; dj <= 2; dj += 1) {
    for (let di = -2; di <= 2; di += 1) {
      const i = ci + di, j = cj + dj;
      const wi = around ? ((i % around) + around) % around : i;
      const px = (i + 0.1 + 0.8 * hash3(wi, j, seed)) * cell;
      const py = (j + 0.1 + 0.8 * hash3(wi, j, seed + 7919)) * cell;
      const d = (px - u) ** 2 + (py - v) ** 2;
      CELL_PTS[n * 2] = px;
      CELL_PTS[n * 2 + 1] = py;
      CELL_D[n] = d;
      CELL_KEY[n] = (wi + 50000) * 100000 + (j + 50000);
      if (d < d1) {
        d1 = d;
        k1 = n;
      }
      n += 1;
    }
  }
  return { n, k1 };
}

/** Distance at (x, y) to the border between cell points A (sx, sy) and B (bx, by): (|x - B|² - |x - A|²) / 2 |A - B|. */
function bisectorDistance(sx: number, sy: number, bx: number, by: number, x: number, y: number) {
  return ((bx - x) ** 2 + (by - y) ** 2 - (sx - x) ** 2 - (sy - y) ** 2) / (2 * (Math.hypot(bx - sx, by - sy) || 1));
}

/**
 * Distance to the nearest cell border, mm: exactly, the smallest distance to the borders between the nearest point and
 * every other - the second nearest point alone jumped at the corners (steps in the joint where it changes).
 */
function cellEdge(u: number, v: number, cell: number, around: number | null, seed: number) {
  const { n, k1 } = cellSites(u, v, cell, around, seed);
  const sx = CELL_PTS[k1 * 2], sy = CELL_PTS[k1 * 2 + 1];
  let best = Infinity;
  for (let k = 0; k < n; k += 1) {
    if (k === k1) continue;
    const d = bisectorDistance(sx, sy, CELL_PTS[k * 2], CELL_PTS[k * 2 + 1], u, v);
    if (d < best) best = d;
  }
  return best;
}

/** A hammered dent is this share of the spacing across at `width` 0, and this much more at `width` 1, before its own spread. */
const HAMMER_SIZE = 0.45;
const HAMMER_SIZE_WIDTH = 0.5;
/** How much each dent's size and depth go up or down from the others' (0 to 1). */
const HAMMER_SIZE_SPREAD = 0.4;
const HAMMER_DEPTH_SPREAD = 0.35;
/** Where two dents meet, the ridge between them is rounded over this share of the depth (a smooth maximum), so it prints and shades without a staircase. */
const HAMMER_RIDGE = 0.18;

/**
 * Hammered metal (Discussion #1892): round dents, each where a hammer struck, one at a random point in every grid cell of
 * `cell` mm (the cells' points, see cellSites), each a little larger or smaller and deeper or shallower than the others
 * by the seed. They overlap, and where they do the deeper one wins, so little ridges (rounded a touch) stay between them as on a
 * hand-hammered copper mug. `width` sets their size (at 0.6 about three quarters of the spacing across), the profile
 * their shape (round: a soft hollow; dome: a ball's print). 1 is the deepest point, 0 the surface between dents.
 */
function hammeredValue(u: number, v: number, cell: number, around: number | null, seed: number, width: number, profile: SurfaceTextureProfile) {
  const { n } = cellSites(u, v, cell, around, seed);
  const base = cell * (HAMMER_SIZE + HAMMER_SIZE_WIDTH * clamp(width, 0.02, 1));
  let best = 0;
  let second = 0;
  for (let k = 0; k < n; k += 1) {
    const key = CELL_KEY[k];
    const size = base * (1 - HAMMER_SIZE_SPREAD / 2 + HAMMER_SIZE_SPREAD * hash3(key % 100000, Math.floor(key / 100000), seed + 104729));
    const t = Math.sqrt(CELL_D[k]) / size;
    if (t >= 1) continue;
    const depth = 1 - HAMMER_DEPTH_SPREAD * hash3(Math.floor(key / 100000), key % 100000, seed + 15485863);
    const value = surfaceFalloff(t, profile) * depth;
    if (value > best) {
      second = best;
      best = value;
    } else if (value > second) second = value;
  }
  // The two deepest dents here meet in a rounded ridge; the rounding fades out where the second dent ends, so a dent's rim
  // stays where it is.
  const near = Math.max(HAMMER_RIDGE - (best - second), 0) / HAMMER_RIDGE;
  return Math.min(1, best + ((near * near * HAMMER_RIDGE) / 4) * Math.min(1, second / HAMMER_RIDGE));
}

/** Topographic: a hill or hollow of the land is about this many line distances across. */
const TOPO_HILL = 5;
/** A hill reaches this many of its grid's cells far; the 5 × 5 cells round a point (see cellSites) hold all that reach it. */
const TOPO_REACH = 1.9;
/** How many lines the land crosses per unit of its height, set so that the lines lie about the spacing apart on average. */
const TOPO_LEVELS = 5;
/** Terraces: this many steps from the lowest land to the highest, each a share of the depth. */
const TOPO_STEPS = 8;
/** Where each style starts: a line as high as two layers, terraces a layer's 0.2 mm a step. */
export const SURFACE_TEXTURE_TOPO_DEPTH: Record<SurfaceTextureTopoStyle, number> = { lines: 0.4, terraces: 1.6 };
/** On a summit or in a saddle the land is level and a line would spread into a blot: there it counts as this steep at least (levels per line distance). */
const TOPO_LEVEL_GROUND = 0.25;

/**
 * Topographic (Discussion #1892): rolling land, and of it either the lines of equal height as a map draws them
 * (`style` "lines") or the land itself in steps, a terrace from one line to the next ("terraces"). The land is a sum of
 * smooth hills and hollows, one at the point of every grid cell of about TOPO_HILL line distances (the cells' points, see
 * cellSites), each higher or lower by the seed; round a body a whole number of them goes round, so the lines close at
 * the seam. `cell` is the distance between two lines on average: on a steep slope they lie closer, on gentle ground
 * further apart, as on a map. A line is `width` of that distance wide everywhere, measured across it with the land's
 * slope, and shaped by the profile; a terrace's riser is as wide and soft. 1 is a line's ridge or the highest terrace,
 * 0 the ground between lines or the lowest terrace.
 */
function topographicValue(u: number, v: number, cell: number, around: number | null, seed: number, width: number, profile: SurfaceTextureProfile, style: SurfaceTextureTopoStyle) {
  const hillsAround = around ? Math.max(1, Math.round(around / TOPO_HILL)) : null;
  const hill = around && hillsAround ? (cell * around) / hillsAround : cell * TOPO_HILL;
  const { n } = cellSites(u, v, hill, hillsAround, seed);
  const reach = hill * TOPO_REACH;
  let height = 0, du = 0, dv = 0;
  for (let k = 0; k < n; k += 1) {
    const t2 = CELL_D[k] / (reach * reach);
    if (t2 >= 1) continue;
    const key = CELL_KEY[k];
    const amount = 2 * hash3(key % 100000, Math.floor(key / 100000), seed + 611953) - 1;
    const rest = 1 - t2;
    height += amount * rest * rest * rest;
    const slope = (-6 * amount * rest * rest) / (reach * reach);
    du += slope * (u - CELL_PTS[k * 2]);
    dv += slope * (v - CELL_PTS[k * 2 + 1]);
  }
  return topographicLine(height, Math.hypot(du, dv), cell, width, profile, style);
}

/** In space a hill reaches this many of its grid's cells far: with it the lines lie as close on average as in the plane (see TOPO_REACH). */
const TOPO_REACH_SPACE = 1.5;

/** Four numbers 0 to 255 from a grid cell in space and a seed, in one whole number. */
function hashCell(i: number, j: number, k: number, seed: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177) ^ Math.imul(seed, 1597334677);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * Topographic laid evenly: the land as topographicValue makes it, but in space - a hill or hollow at a point in every
 * cell of a grid of cubes, each higher or lower by the seed - and of it what the body's surface cuts through. Nothing is
 * rolled out or seen from a side, so the lines are as far apart on the top of a ball as on its sides, and there is no
 * seam. The land's slope counts along the surface: what of it points along the normal is not seen there.
 */
function topographicInSpace(x: number, y: number, z: number, nx: number, ny: number, nz: number, cell: number, seed: number, width: number, profile: SurfaceTextureProfile, style: SurfaceTextureTopoStyle) {
  const hill = cell * TOPO_HILL;
  const reach = hill * TOPO_REACH_SPACE;
  let height = 0, gx = 0, gy = 0, gz = 0;
  for (let k = Math.floor((z - reach) / hill); k <= Math.floor((z + reach) / hill); k += 1) {
    for (let j = Math.floor((y - reach) / hill); j <= Math.floor((y + reach) / hill); j += 1) {
      for (let i = Math.floor((x - reach) / hill); i <= Math.floor((x + reach) / hill); i += 1) {
        const h = hashCell(i, j, k, seed);
        const dx = x - (i + 0.1 + (0.8 * (h & 255)) / 255) * hill;
        const dy = y - (j + 0.1 + (0.8 * ((h >>> 8) & 255)) / 255) * hill;
        const dz = z - (k + 0.1 + (0.8 * ((h >>> 16) & 255)) / 255) * hill;
        const t2 = (dx * dx + dy * dy + dz * dz) / (reach * reach);
        if (t2 >= 1) continue;
        const amount = (2 * (h >>> 24)) / 255 - 1;
        const rest = 1 - t2;
        height += amount * rest * rest * rest;
        const slope = (-6 * amount * rest * rest) / (reach * reach);
        gx += slope * dx;
        gy += slope * dy;
        gz += slope * dz;
      }
    }
  }
  const out = gx * nx + gy * ny + gz * nz;
  return topographicLine(height, Math.hypot(gx - out * nx, gy - out * ny, gz - out * nz), cell, width, profile, style);
}

/** A topographic line or terrace from the land's height and slope (per mm) at a point (see topographicValue). */
function topographicLine(height: number, slope: number, cell: number, width: number, profile: SurfaceTextureProfile, style: SurfaceTextureTopoStyle) {
  // Levels and their slope, in lines and lines per line distance.
  // (Terraces: half a level on, so the land's middle height lies on a terrace and as many steps go up as down.)
  const level = height * TOPO_LEVELS + (style === "terraces" ? 0.5 : 0);
  const steep = Math.max(slope * TOPO_LEVELS * cell, TOPO_LEVEL_GROUND);
  const line = Math.round(level);
  // The distance to the nearest line across it, in line distances; below the line negative.
  const across = (level - line) / steep;
  const share = clamp(width, 0.02, 1);
  if (style === "terraces") {
    const t = clamp(across / share + 0.5, 0, 1);
    const riser = profile === "flat" ? clamp((t - 0.5) * 4 + 0.5, 0, 1) : profile === "pointed" ? t : t * t * (3 - 2 * t);
    return clamp((line - 1 + riser) / TOPO_STEPS + 0.5, 0, 1);
  }
  return surfaceFalloff(Math.abs(across) / (share / 2), profile);
}

/** The cross-section of a yarn or strand: round (and dome) a half circle, else as the other patterns. */
function yarn(e2: number, profile: SurfaceTextureProfile) {
  if (e2 >= 1) return 0;
  return profile === "round" || profile === "dome" ? Math.sqrt(1 - e2) : surfaceFalloff(Math.sqrt(e2), profile);
}

/**
 * Stockinette: columns of stitches `W` wide, each stitch a V of two slanted loops of yarn that meet at the bottom in
 * the middle and reach into the next row. `width` is the yarn's thickness. Fine ripples across hint at the twisted fibres.
 * With `rowU`, each row has its own u (in rings, see ringValue: fewer stitches round the inner rows); NaN: no such row.
 */
function knit(u: number, v: number, W: number, s: SurfaceTextureSettings, rowU: ((row: number) => number) | null = null) {
  const H = W * 0.75;
  const row = Math.floor(v / H);
  // A loop: from the bottom middle up and out, steeper than 45 degrees and into the next row; a narrow gutter stays
  // between the columns.
  const sx = W * 0.42, sy = H * 1.3;
  const len = Math.hypot(sx, sy);
  const half = len * 0.5;
  const b = (W / 4) * clamp(s.width, 0.3, 1) * 0.95;
  let best = 0;
  for (let k = -1; k <= 1; k += 1) {
    const uk = rowU ? rowU(row + k) : u;
    if (Number.isNaN(uk)) continue;
    const x = uk - (Math.floor(uk / W) + 0.5) * W;
    const y = v - (row + k) * H;
    for (const side of [-1, 1]) {
      const ax = (side * sx) / len, ay = sy / len;
      const dx = x - (side * sx) / 2, dy = y - 0.2 * H - sy / 2;
      const t = (dx * ax + dy * ay) / half;
      const nn = (-dx * ay + dy * ax) / b;
      const e2 = t * t + nn * nn;
      if (e2 >= 1) continue;
      const fiber = 1 - 0.1 * (0.5 + 0.5 * Math.cos((2 * Math.PI * t * half) / (b * 1.1)));
      best = Math.max(best, yarn(e2, s.profile) * fiber);
    }
  }
  return best;
}

/**
 * A wound rope as a real three-strand rope: rings one above the other `spacing` apart that grip into each other - the
 * rope is a circle of radius R = spacing × (0.5 + 0.5 × width), of which the part above the joint shows, so the joint
 * stays flat (width 0.6: R = 0.8 spacing). On it three strands (radius 0.46 R) as slanted ridges, about 40 degrees to the
 * rope, flatter to the ring's edge. One strand per cell round, so the pattern closes at the seam. In mm, then 0 to 1.
 */
function rope(u: number, v: number, cellU: number, s: SurfaceTextureSettings) {
  const P = s.spacing;
  const y = v - (Math.floor(v / P) + 0.5) * P;
  const R = P * (0.5 + 0.5 * clamp(s.width, 0.1, 1));
  const rim = Math.sqrt(R * R - (P * P) / 4);
  const groove = R - rim;
  const strandR = 0.46 * R;
  // The ring: the rope circle's height above the joint.
  const ringHeight = Math.sqrt(Math.max(0, R * R - y * y)) - rim;
  // The strands: phase across the slanted ridges, 0 on the crest, 1 in the gutter between two strands.
  const q = u / cellU - (1.15 * y) / P;
  const d = Math.abs(q - Math.floor(q) - 0.5) * 2;
  const tilt = Math.sqrt(Math.max(0, 1 - (y * y) / (R * R)));
  const strand = strandR * tilt * yarn(d * d, s.profile);
  return (ringHeight + strand) / (groove + strandR);
}

/**
 * Basket weave: upright stakes `S` apart and weavers in rows of 2/3 S, over and under the stakes in turn - row j lies over
 * stake i when i + j is even. The height is the larger of weaver and stake: the weaver a band with a soft cross-section
 * (1 in the middle, 0.45 at its edge, shaped by `profile`), rising from 0.25 under a stake to 1 over one (a cosine
 * between); the stake a round rod 0.7 high and width × S / 2 across, showing where the weaver runs under it and in the
 * joints between the rows. Soft cross-sections, so nothing overhangs by more than 45 degrees. Around a cylinder it needs
 * an even number of stakes (see makeSurfaceTextureLayout), or two "over"s would meet at the seam.
 */
function weave(u: number, v: number, S: number, s: SurfaceTextureSettings) {
  const rowH = (2 / 3) * S;
  // On a joint between two rows (where weaveCuts puts a line of points) the lower of the two rows' edges, whichever row
  // the point's rounding puts it in: a point there took one row's edge or the other's by a rounding grain, and the joint
  // came out as a sawtooth along the long walls of a box (Discussion #2281).
  const k = Math.round(v / rowH);
  if (Math.abs(v - k * rowH) <= WEAVE_JOINT * S) return Math.min(weaveRow(u, k - 1, 0.5 * rowH, S, s), weaveRow(u, k, -0.5 * rowH, S, s));
  const j = Math.floor(v / rowH);
  return weaveRow(u, j, v - (j + 0.5) * rowH, S, s);
}

/** A point this close to a weave's joint (a share of the spacing) lies on it (see weave). */
const WEAVE_JOINT = 1e-5;

/** A weave's value in row `j`, `y` from the row's middle (see weave). */
function weaveRow(u: number, j: number, y: number, S: number, s: SurfaceTextureSettings) {
  const rowH = (2 / 3) * S;
  const over = 0.5 + 0.5 * Math.cos((Math.PI * u) / S + Math.PI * j);
  const band = 0.45 + 0.55 * surfaceFalloff(Math.abs((2 * y) / rowH), s.profile);
  const weaver = (0.25 + 0.75 * over) * band;
  const r = (clamp(s.width, 0.1, 1) * S) / 4;
  const x = Math.abs(u - Math.round(u / S) * S);
  // A round rod, 0 at its edge: the weaver covers the stake's foot, a wide back stays where the weaver runs under it.
  const stake = x < r ? 0.7 * yarn((x / r) * (x / r), s.profile) : 0;
  return Math.max(weaver, stake);
}

/** Carbon: how many crossing bands a band lies over, then under (see SURFACE_TEXTURE_CARBON_WEAVES). */
const CARBON_FLOATS: Record<SurfaceTextureCarbonWeave, [number, number]> = { twill22: [2, 2], twill21: [2, 1], twill31: [3, 1] };
/** A carbon band's flat middle, as a share of its half width; its edges fall off by the profile beyond. */
const CARBON_FLAT = 0.6;
/** How much a band swells over its float: at its ends, where it dives under, it is this much lower than in the middle. */
const CARBON_SWELL = 0.6;
/** And under a crossing band it sinks by this share further (seen only in the gaps between the crossing bands). */
const CARBON_DIP = 0.3;
/**
 * Where the two bands are about as high, the higher is taken softly over this much of the height: a sharp crease there
 * runs aslant to the cuts and came out in teeth.
 */
const CARBON_BLEND = 0.12;
/**
 * Where carbon bands are cut along round the axis (see carbonCuts): places on a band's falling edge, from the end of its
 * flat middle (0) over half way down to its border (1).
 */
const CARBON_PLACES = [0, 0.5, 1];

/** The crossing bands' width, mm: as asked, or as wide as the upright bands (as fitted round the axis). */
function carbonCrossWidth(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  return s.carbonCross > 0 ? s.carbonCross : layout.cell;
}

/**
 * Carbon fibre in twill: upright bands `Su` apart and crossing bands `Sv` apart. An upright band lies over `over` crossing
 * bands and under `under`, and the next one does the same one band higher - the diagonal of a twill, rising to the right.
 * A band is a flat tape with soft edges (`width` its share of the spacing, `profile` its edges) that swells over each
 * float and comes down where it dives under the crossing band; the height is the higher of the two (taken softly where
 * they are about as high, see CARBON_BLEND). Both are continuous everywhere, so the relief has no steps. Around a
 * cylinder the number of upright bands is a multiple of over + under (see makeSurfaceTextureLayout), or the diagonal
 * would break at the seam.
 */
function carbon(u: number, v: number, Su: number, Sv: number, s: SurfaceTextureSettings) {
  const [over, under] = CARBON_FLOATS[s.carbonWeave];
  const period = over + under;
  const i = Math.floor(u / Su), j = Math.floor(v / Sv);
  const fu = u / Su - i, fv = v / Sv - j;
  // Where the upright band is in its repeat (it lies over while k < over), and the crossing band in its own.
  const k = (((j - i) % period) + period) % period;
  const kc = period - 1 - k;
  const w = clamp(s.width, 0.1, 1);
  const tape = (f: number) => {
    const a = Math.abs(2 * f - 1) / w;
    return a >= 1 ? 0 : surfaceFalloff((a - CARBON_FLAT) / (1 - CARBON_FLAT), s.profile);
  };
  // Along a band, p from 0 to 1 over a float or the stretch beneath the crossing bands.
  const onTop = (p: number) => 1 - CARBON_SWELL + CARBON_SWELL * Math.sin(Math.PI * p);
  const beneath = (p: number) => (1 - CARBON_SWELL) * (1 - CARBON_DIP * Math.sin(Math.PI * p));
  const upright = tape(fu) * (k < over ? onTop((k + fv) / over) : beneath((k - over + fv) / under));
  const crossing = tape(fv) * (kc < under ? onTop((kc + fu) / under) : beneath((kc - under + fu) / over));
  const h = Math.max(0, CARBON_BLEND - Math.abs(upright - crossing)) / CARBON_BLEND;
  return Math.min(1, Math.max(upright, crossing) + (h * h * CARBON_BLEND) / 4);
}

/**
 * The courses of a bond, repeating from the bottom up: the lengths of their bricks in a stretcher's length (a header is
 * half one), repeating along the course, and how far along the course begins.
 */
export const BRICK_COURSES: Record<SurfaceTextureBrickBond, { lengths: number[]; offset: number }[]> = {
  running: [{ lengths: [1], offset: 0 }, { lengths: [1], offset: 0.5 }],
  stack: [{ lengths: [1], offset: 0 }],
  // Headers centred over the stretchers' joints and middles.
  english: [{ lengths: [1], offset: 0 }, { lengths: [0.5], offset: 0.25 }],
  englishCross: [{ lengths: [1], offset: 0 }, { lengths: [0.5], offset: 0.25 }, { lengths: [1], offset: 0.5 }, { lengths: [0.5], offset: 0.25 }],
  // Every header over the middle of a stretcher below, every stretcher's middle over a header.
  flemish: [{ lengths: [1, 0.5], offset: 0 }, { lengths: [1, 0.5], offset: 0.75 }],
};
/** How far a bond repeats along a course, in stretcher lengths: around a cylinder a whole number of these goes round. */
export const BRICK_PERIOD: Record<SurfaceTextureBrickBond, number> = { running: 1, stack: 1, english: 1, englishCross: 1, flemish: 1.5 };
/** The shortest brick of a bond, in stretcher lengths. */
export const BRICK_SHORTEST: Record<SurfaceTextureBrickBond, number> = { running: 1, stack: 1, english: 0.5, englishCross: 0.5, flemish: 0.5 };
/** Bricks lying unevenly sink by up to this share of the depth. */
export const BRICK_VARY_DEPTH = 0.5;

/**
 * A brick's length and where the bricks begin along `axis` (x, y or z: what u is, flat or all round; 3 to 5 the same on a
 * top or bottom, see SurfaceTextureLayout.capBricks), as fitted.
 */
function brickAlong(layout: SurfaceTextureLayout, axis: number): { origin: number; cell: number } {
  if (axis >= 3) return layout.capBricks?.along ?? brickAlong(layout, axis - 3);
  return (axis >= 0 ? layout.brickAxes?.[axis] : undefined) ?? { origin: 0, cell: layout.cell };
}

/** A course's height and where the first one begins (`axis` as for brickAlong). */
function brickRows(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  if (axis >= 3 && layout.capBricks) return { H: layout.capBricks.rowHeight, v0: layout.capBricks.rowOrigin };
  return { H: layout.rowHeight ?? s.brickHeight, v0: layout.rowOrigin ?? 0 };
}

/**
 * The brick at (u, v): its key (its number along the course, the same from both sides of a cylinder's seam, and the
 * course), its middle and half its length and height, the distance to its nearest side (the middle of the joint) and which
 * side that is (0 right, 1 top, 2 left, 3 bottom). `axis`: the axis u runs along (-1 round a cylinder).
 */
function brickAt(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const { origin, cell: L } = brickAlong(layout, axis);
  const { H, v0 } = brickRows(s, layout, axis);
  const courses = BRICK_COURSES[s.brickBond];
  const j = Math.floor((v - v0) / H);
  const course = courses[((j % courses.length) + courses.length) % courses.length];
  const lengths = course.lengths;
  let period = 0;
  for (const length of lengths) period += length;
  const x = (u - origin) / L - course.offset;
  const p = Math.floor(x / period);
  const rest = x - p * period;
  let k = 0, left = 0;
  while (k < lengths.length - 1 && rest >= left + lengths[k]) {
    left += lengths[k];
    k += 1;
  }
  const hl = (lengths[k] * L) / 2, hh = H / 2;
  const cx = origin + (course.offset + p * period + left) * L + hl;
  const cy = v0 + (j + 0.5) * H;
  let n = p * lengths.length + k;
  // Round a cylinder the bricks of a course are numbered round once: the last one's right joint is the first one's left.
  const perRound = layout.around ? Math.round(((layout.around * BRICK_PERIOD[s.brickBond]) / period) * lengths.length) : 0;
  if (perRound) n = ((n % perRound) + perRound) % perRound;
  const right = cx + hl - u, top = cy + hh - v, leftSide = u - (cx - hl), bottom = v - (cy - hh);
  let edge = right, side = 0;
  if (top < edge) [edge, side] = [top, 1];
  if (leftSide < edge) [edge, side] = [leftSide, 2];
  if (bottom < edge) [edge, side] = [bottom, 3];
  return { key: (n + 50000) * 100000 + (j + 50000), n, j, cx, cy, hl, hh, edge, side, perRound };
}

/**
 * A border that leaves a course less than this share of its height (see brickJointsOff) leaves no head joints in it there,
 * and a piece of a brick shorter than that share of the course's height keeps none towards the brick beside it: their
 * joints were stubs shorter than half a course.
 */
const BRICK_SLIVER = 0.5;

/** The head joint at a brick's left (its own number) or right end (the next), as brickJointsOff keys it. */
function headJointKey(brick: ReturnType<typeof brickAt>, rightEnd: boolean, axis: number, face: number) {
  const n = rightEnd ? (brick.perRound ? (brick.n + 1) % brick.perRound : brick.n + 1) : brick.n;
  return `${axis}|${face}|${brick.j}|${n}`;
}

/** Half a brick joint's width, mm: as asked, but at most 45 % of the shortest brick or the course, so a brick stays. */
function brickJointHalf(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const { H } = brickRows(s, layout, axis);
  return Math.min(s.brickJoint / 2, 0.45 * Math.min(H, BRICK_SHORTEST[s.brickBond] * brickAlong(layout, axis).cell));
}

/**
 * Bricks: 1 in the middle of a joint, 0 on a brick's face - or, laid unevenly, as deep as that brick lies. `face` tells the
 * faces of one axis apart (see brickFrame); a head joint a border left as a stub (see brickJointsOff) is not there.
 */
function brickValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number, face = 0) {
  const brick = brickAt(u, v, s, layout, axis);
  const hw = brickJointHalf(s, layout, axis);
  let edge = brick.edge;
  const off = layout.brickJointsOff;
  if (off && off.size && (brick.side === 0 || brick.side === 2) && edge < hw && off.has(headJointKey(brick, brick.side === 0, axis, face))) {
    // Only the joints between the courses count there.
    edge = Math.min(brick.cy + brick.hh - v, v - (brick.cy - brick.hh));
  }
  // A point closer to the joint's edge than the cuts come to a point (SURFACE_MIN_EDGE, see sliceByField) lies on it: a
  // brick's face is often one long triangle, and the least depth at one of its corners tilted it.
  const joint = edge >= hw - SURFACE_MIN_EDGE ? 0 : surfaceFalloff(edge / hw, s.profile);
  if (!(s.brickVary > 0)) return joint;
  const sunk = s.brickVary * BRICK_VARY_DEPTH * hash3(brick.n, brick.j, s.seed);
  return sunk + (1 - sunk) * joint;
}

/** Whether the bricks are what is raised: out of the body or centred, but where it is laid again as made up to 1.213.0 (the joints were). */
function bricksStand(s: SurfaceTextureSettings) {
  return s.direction !== "inward" && !asOnce(s);
}

/* Half-timbering and a natural stone wall, for model buildings. */

/** What a field of half-timbering holds (see timberStyle): nothing, a brace rising to the right or to the left, a cross, knee braces. */
const TIMBER_OPEN = 0, TIMBER_RISING = 1, TIMBER_FALLING = 2, TIMBER_CROSS = 3, TIMBER_KNEE = 4;
/** Knee braces reach this share of a field's width along the plate and of its height down the post. */
const TIMBER_KNEE_REACH = 0.35;
/** A beam's wall, mm across: steep, as a flat tile's (see TILE_WALL), and in a narrow beam at most a fifth of its half width. */
const TIMBER_WALL = TILE_WALL;
/**
 * The grain as it was when it was only on or off (timberGrain 0.5, see timberGrooves): two shallow grooves along every
 * beam, at this share of its half width from its middle and this share wide either side.
 */
const TIMBER_GRAIN_AT = 0.45;
const TIMBER_GRAIN_HALF = 0.2;
/** How deep that grain is, as a share of the beams' height, and how far apart along a beam it comes and goes, mm. */
const TIMBER_GRAIN_DEPTH = 0.08;
const TIMBER_GRAIN_RUN = 2.5;
/** The grain's setting that is the grain as it was, between none (0) and strong (1). */
const TIMBER_GRAIN_AS_BEFORE = 0.5;

/**
 * The grooves of the grain along a beam for its setting (timberGrain), null without grain: where their middles lie on
 * each side of the beam's middle line and how wide either side, as shares of its half width, and how deep, as a share
 * of the beams' height. At 0.5 the grain as it was - one groove each side, 0.2 wide either side, 8 % deep. Towards 1 it
 * grows strong: the two grooves wider (up to 1.4 times) and deeper (up to twice, 16 %), as a coarse plank's. Below 0.5 it
 * grows fine: two grooves each side, half as wide, from 0.25 down, and three a third as wide below that, spread evenly
 * over the face, and shallower towards none (down to half as deep): fine lines as on planed wood. The lines change in
 * steps (a groove is there or not), their depth and width smoothly.
 */
function timberGrooves(grain: number) {
  if (!(grain > 0)) return null;
  const strength = grain / TIMBER_GRAIN_AS_BEFORE;
  const lines = strength >= 1 ? 1 : strength >= 0.5 ? 2 : 3;
  return {
    at: Array.from({ length: lines }, (_, j) => (TIMBER_GRAIN_AT * (2 * j + 1)) / lines),
    half: lines === 1 ? TIMBER_GRAIN_HALF * Math.sqrt(strength) : TIMBER_GRAIN_HALF / lines,
    depth: TIMBER_GRAIN_DEPTH * (strength >= 1 ? strength : 0.5 + 0.5 * strength),
  };
}
/** The plaster in the fields: how rough, as a share of the beams' height, and how large its lumps, mm. */
const TIMBER_PLASTER = 0.08;
const TIMBER_PLASTER_SIZE = 5;

/** Half-timbering as laid on a body (see fitTimber). */
export type SurfaceTimber = {
  /** Along x, y and z: where the first post's middle lies, from post to post, and how many fields fill the faces between their edges. */
  posts: { origin: number; cell: number; count: number }[];
  /** Round the axis: the same round the body, a whole number of fields (0: not round a body). */
  around: { origin: number; cell: number; count: number };
  /** Along x, y and z: where the bottom sill's middle lies, a storey's height and how many storeys there are. */
  storeys: { origin: number; height: number; count: number }[];
};

/** Half-timbering at its own sizes, the first post and sill at 0: what the layout fits (see fitTimber). */
function timberOf(s: SurfaceTextureSettings): SurfaceTimber {
  return {
    posts: [0, 1, 2].map(() => ({ origin: 0, cell: s.spacing, count: 0 })),
    around: { origin: 0, cell: s.spacing, count: 0 },
    storeys: [0, 1, 2].map(() => ({ origin: 0, height: s.timberHeight, count: 0 })),
  };
}

/**
 * The axes of a pattern's plane (u along the first, v along the second) for `axis` as patternValue takes it: x, y or z;
 * 3 to 5 the same on a top or bottom (all round: seen along z; round a body and flat: along its axis); -1 round the axis
 * (null: u runs round, v along the axis).
 */
function planeAxes(axis: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout): [number, number] | null {
  if (axis < 0) return null;
  if (axis >= 3) return [axis - 3, layout.projection === "allRound" ? 1 : acrossAxes(s.axis)[1]];
  return [axis, layout.projection === "flat" ? acrossAxes(s.axis)[1] : 2];
}

/**
 * What field `i` holds, of `count` from edge to edge (round a body: of `count` round, with no ends). Braces lean towards
 * the middle of the wall from both ends, rising to the right in the left half and to the left in the right half, so the
 * frame looks the same from either end (an odd number's middle field stays open); mixed: braces at both ends, then a
 * cross and knee braces in turn towards the middle (one field alone: a cross). Round a body, with no ends, braces lean
 * against each other in pairs and mixed repeats a brace rising, a cross, a brace falling and knee braces - the same
 * either way round as well (see fitTimber for the whole numbers that needs).
 */
function timberStyle(i: number, count: number, bracing: SurfaceTextureTimberBracing, round: boolean) {
  if (bracing === "none") return TIMBER_OPEN;
  if (bracing === "cross") return TIMBER_CROSS;
  if (bracing === "knee") return TIMBER_KNEE;
  if (round) {
    const k = count > 0 ? ((i % count) + count) % count : i;
    if (bracing === "braces") return ((k % 2) + 2) % 2 === 0 ? TIMBER_RISING : TIMBER_FALLING;
    return [TIMBER_RISING, TIMBER_CROSS, TIMBER_FALLING, TIMBER_KNEE][((k % 4) + 4) % 4];
  }
  if (i < 0 || i >= count) return TIMBER_OPEN;
  const left = 2 * i < count - 1, right = 2 * i > count - 1;
  if (bracing === "braces") return left ? TIMBER_RISING : right ? TIMBER_FALLING : TIMBER_OPEN;
  if (count === 1) return TIMBER_CROSS;
  const fromEnd = Math.min(i, count - 1 - i);
  if (fromEnd === 0) return left ? TIMBER_RISING : TIMBER_FALLING;
  return fromEnd % 2 === 1 ? TIMBER_CROSS : TIMBER_KNEE;
}

/** Noise along a line, 0 to 1, about `size` mm a lump; with `period` (round a body) repeating exactly after it. */
function loopNoise(a: number, b: number, period: number, size: number, key: number) {
  if (!(period > 0)) return valueNoise(a / size, b / size, key);
  const turn = (2 * Math.PI * a) / period, rho = period / (2 * Math.PI * size);
  return valueNoise(rho * Math.cos(turn) + key, rho * Math.sin(turn), b / size);
}

/**
 * Half-timbering in the plane at `axis` (as patternValue takes it): where the fields lie, how many, and whether they go
 * round the body.
 */
function timberFrame(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const t = layout.timber ?? timberOf(s);
  const plane = planeAxes(axis, s, layout);
  if (!plane) return { posts: t.around.count ? t.around : { ...t.around, cell: layout.cell }, storeys: t.storeys[AXIS_INDEX[s.axis]], round: true };
  return { posts: t.posts[plane[0]], storeys: t.storeys[plane[1]], round: false };
}

/** A beam's half width as made, mm: as asked, but at most 45 % of a field's width or height, so the field stays. */
function timberHalf(s: SurfaceTextureSettings, W: number, h: number) {
  return Math.min(s.timberBeam / 2, 0.45 * Math.min(W, h));
}

/**
 * Half-timbering at (u, v), 1 on a beam's face and 0 in the plaster between them: posts `posts.cell` apart, a sill and a
 * plate at every storey (one beam where two storeys meet) and the rails splitting a storey evenly, then in each field what
 * timberStyle says - braces from corner to corner of each part between sill, rails and plate (rising or falling), a St
 * Andrew's cross in the part under the lowest rail, knee braces in the top part's corners, parallel to its diagonals. A
 * beam's face is flat, with a steep wall round it (see TIMBER_WALL), the grain's grooves along it coming and going
 * (timberGrain, see timberGrooves); the plaster is a little rough (not with the pattern as a part of its own: the body under the beams
 * stays as it was, and roughness raised from it would be a skin no print shows). Round a body the grain's and the
 * plaster's lumps repeat after one round, so nothing jumps at the seam.
 */
function timberValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const { posts, storeys, round } = timberFrame(s, layout, axis);
  const W = posts.cell, Hs = storeys.height;
  const parts = s.timberRails + 1, h = Hs / parts;
  const r = timberHalf(s, W, h), wall = Math.min(TIMBER_WALL, 0.2 * r);
  let x = u - posts.origin;
  const i = Math.floor(x / W);
  x -= i * W;
  let y = v - storeys.origin;
  const k = Math.floor(y / Hs);
  y -= k * Hs;
  const q = Math.min(parts - 1, Math.floor(y / h));
  const yq = y - q * h;
  // The nearest beam: how far from its middle line (signed, for the grain), and where along it.
  let d = Infinity, across = 0, along = 0, beam = 0;
  const take = (signed: number, at: number, which: number) => {
    if (Math.abs(signed) < d) {
      d = Math.abs(signed);
      across = signed;
      along = at;
      beam = which;
    }
  };
  // Beyond the storeys (below the sill, above the plate) no post runs on, and beyond the end posts of a flat side no level
  // beam: a point there lies past the faces the frame was fitted to, in the fade towards what stays smooth.
  const inStoreys = !(storeys.count > 0) || (k >= 0 && k < storeys.count) || (k === storeys.count && y === 0);
  const inFields = round || !(posts.count > 0) || (i >= 0 && i < posts.count) || (i === posts.count && x === 0);
  if (inStoreys) take(x < W / 2 ? x : x - W, v, 1);
  if (inFields) take(yq < h / 2 ? yq : yq - h, u, 2);
  if (!inStoreys && !inFields) {
    // Where an end post meets the sill or the plate - on a box at every corner, the frames of three faces meeting there -
    // the square beyond both their middle lines belongs to both: the post runs out to the sill's or plate's outer face
    // and they to its, as each does beside the square, and beyond both faces their walls meet square round it. Left as
    // plaster, the corner of the frame was missing - a pit a beam wide and as deep as the beams at a box's corner, its
    // floor cut into fans, as the grid is not cut along the middle lines.
    const end = (from: number, cell: number, count: number) => (from < 0 ? from : from - count * cell);
    const sideways = end(u - posts.origin, W, posts.count), upwards = end(v - storeys.origin, Hs, storeys.count);
    if (Math.abs(upwards) <= r) take(sideways, v, 1);
    if (Math.abs(sideways) <= r) take(upwards, u, 2);
    if (!(d < Infinity)) {
      if (Math.abs(sideways) >= Math.abs(upwards)) take(sideways, v, 1);
      else take(upwards, u, 2);
    }
  }
  const style = inStoreys ? timberStyle(i, posts.count, s.timberBracing, round) : TIMBER_OPEN;
  if (style !== TIMBER_OPEN) {
    const L = Math.hypot(W, h);
    const rising = style === TIMBER_RISING || (style === TIMBER_CROSS && q === 0);
    const falling = style === TIMBER_FALLING || (style === TIMBER_CROSS && q === 0);
    if (rising) take((x * h - yq * W) / L, (x * W + yq * h) / L, 3);
    if (falling) take((x * h + yq * W - W * h) / L, (yq * h - x * W) / L, 4);
    if (style === TIMBER_KNEE && q === parts - 1) {
      // Reaching from a post to the plate: within the field's top part that is the whole of each line.
      take((x * h - yq * W + (1 - TIMBER_KNEE_REACH) * W * h) / L, (x * W + yq * h) / L, 5);
      take((x * h + yq * W - (2 - TIMBER_KNEE_REACH) * W * h) / L, (yq * h - x * W) / L, 6);
    }
  }
  const rise = d <= r + TILE_SNAP ? 1 : d >= r + wall - TILE_SNAP ? 0 : 1 - (d - r) / wall;
  const period = round ? W * posts.count : 0;
  let top = 1;
  const grooves = timberGrooves(s.timberGrain);
  if (grooves && rise > 0) {
    const t = Math.abs(across) / r;
    // The groove the point lies in (they do not overlap), each coming and going its own way.
    let groove = 0, line = 0;
    grooves.at.forEach((at, j) => {
      const g = 1 - Math.abs(t - at) / grooves.half;
      if (g > groove) [groove, line] = [g, j];
    });
    if (groove > 0) {
      // Along a level beam round a body the grain repeats after one round; along the others it needs not.
      // Round a body a field's number counts round once, the same from both sides of the seam.
      const field = round && posts.count > 0 ? ((i % posts.count) + posts.count) % posts.count : i;
      const key = 17 * beam + (across < 0 ? 5 : 0) + 31 * (beam === 2 ? q + parts * k : field) + 7919 * line;
      const come = loopNoise(along, 0, beam === 2 ? period : 0, TIMBER_GRAIN_RUN, key);
      top = 1 - grooves.depth * groove * clamp((come - 0.42) / 0.3, 0, 1);
    }
  }
  if (rise >= 1) return top;
  const plaster = s.patternPart ? 0 : TIMBER_PLASTER * (0.65 * loopNoise(u, v, period, TIMBER_PLASTER_SIZE, 3) + 0.35 * loopNoise(u, v, period, TIMBER_PLASTER_SIZE / 2, 11));
  return rise * top + (1 - rise) * plaster;
}

/** A stone of a natural stone wall (see stoneWallFor): its middle, half its width and height, and its shape. */
type Stone = {
  cx: number;
  cy: number;
  ha: number;
  hb: number;
  /** Its sides as broken stone: per side a direction (x, y) and how far out it lies that way (inside: x·dx + y·dy < far). */
  sides: Float64Array;
  /** As a field stone: a rounded box, (|x/ha|^p + |y/hb|^p)^(1/p) < 1. */
  p: number;
  /** How high it stands, 0.6 to 1 of the depth, and a number of its own for its lumps. */
  height: number;
  key: number;
};
/** A course of a stone wall: where it begins and how high it is, where its stones' places begin along it (and end), and the stones. */
type StoneCourse = { v0: number; height: number; starts: Float64Array; places: Stone[][] };
/** A natural stone wall in one plane: its courses from the bottom up, where they begin, and how long a course is (round a body, once round). */
type StoneWall = { courses: StoneCourse[]; starts: Float64Array; u0: number; length: number; round: boolean };

/** Natural stone wall: a stone's shape blends from broken stone to field stone; its lumps on its face; its edge rounded. */
const STONE_WOBBLE = [0.05, 0.1];
const STONE_BUMPS = 0.06;
/** How much of a stone's half size its edge is rounded over, at full roundness; and at least, mm (a sharp edge, but one a print shows). */
const STONE_ROUNDING = 0.45;
const STONE_EDGE = 0.15;
/** How often two smaller stones lie in one course's height, at full size variation. */
const STONE_STACKED = 0.45;

/**
 * Lengths for a course or a wall: drawn by `size(k)` until they fill `total`, the number whose sum comes nearest to it,
 * then all stretched so they fill it exactly - as bricks' courses are fitted. Returns where each begins and where the last ends.
 */
function fillWith(total: number, size: (k: number) => number) {
  const lengths: number[] = [];
  let sum = 0;
  while (sum < total && lengths.length < 4096) {
    const next = size(lengths.length);
    if (lengths.length && Math.abs(sum + next - total) > Math.abs(sum - total)) break;
    lengths.push(next);
    sum += next;
  }
  const stretch = total / sum;
  const starts = new Float64Array(lengths.length + 1);
  for (let k = 0; k < lengths.length; k += 1) starts[k + 1] = starts[k] + lengths[k] * stretch;
  starts[lengths.length] = total;
  return starts;
}

/**
 * A natural stone wall over the plane at `axis` (as patternValue takes it), made once per plane and kept in the layout.
 * Courses of rough height (the stone size, more or less by stoneVary) fill the height from the bottom edge to the top as
 * bricks' courses do, the stones of a course of rough length fill it from edge to edge (round a body: once round, from a
 * place of its own), now and then two smaller ones in one course's height. Every stone sits in its place a joint's half
 * and a little more from its borders, a polygon with a few corners broken off (broken stone) or a rounded box (field
 * stone), standing out by its own height. The same seed, the same wall.
 */
function stoneWallFor(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number): StoneWall {
  const fit = layout.stones ?? { ranges: [0, 1, 2].map(() => [-50, 50] as [number, number]), walls: new Map<number, StoneWall>() };
  layout.stones = fit;
  const known = fit.walls.get(axis);
  if (known) return known;
  const plane = planeAxes(axis, s, layout);
  const round = !plane;
  const joint = s.stoneJoint;
  const [vLo, vHi] = fit.ranges[plane ? plane[1] : AXIS_INDEX[s.axis]];
  const [uLo, uHi] = plane ? fit.ranges[plane[0]] : [0, 2 * Math.PI * layout.radius];
  const size = s.spacing, vary = s.stoneVary, seed = s.seed;
  const rnd = (a: number, b: number, c: number) => hash3(a + 7919 * seed, b, c);
  // From the middle of the joint below the bottom edge to the middle of the one above the top.
  const height = Math.max(vHi - vLo + joint, 0.1 * size);
  const courseStarts = fillWith(height, (m) => size * (1 + 0.6 * vary * (2 * rnd(m, 1, 11) - 1)));
  const length = round ? uHi - uLo : Math.max(uHi - uLo + joint, 0.1 * size);
  // Round a body each course begins at a place of its own (see stoneValue); on a flat face at its edge.
  const u0 = round ? 0 : uLo - joint / 2;
  const courses: StoneCourse[] = [];
  for (let m = 0; m + 1 < courseStarts.length; m += 1) {
    const v0 = vLo - joint / 2 + courseStarts[m], H = courseStarts[m + 1] - courseStarts[m];
    const stacked = (j: number) => H > 0.9 * size && rnd(m, j, 29) < STONE_STACKED * vary;
    const starts = fillWith(length, (j) => (stacked(j) ? H * (0.8 + 0.5 * rnd(m, j, 31)) : H * Math.max(0.6, 1.6 + 1.3 * vary * (2 * rnd(m, j, 23) - 1)))).map((at) => at + u0);
    const places: Stone[][] = [];
    for (let j = 0; j + 1 < starts.length; j += 1) {
      const a = starts[j], b = starts[j + 1];
      const split = stacked(j) ? [0, 0.4 + 0.2 * rnd(m, j, 37), 1] : [0, 1];
      const stones: Stone[] = [];
      for (let p = 0; p + 1 < split.length; p += 1) {
        const key = (m * 4096 + j) * 2 + p;
        // Set in from its place's borders by a joint's half and a little more, each side its own way.
        const inset = (side: number) => joint / 2 + 0.025 * size * rnd(key, side, 41);
        const left = a + inset(0), right = b - inset(1);
        const bottom = H * split[p] + inset(2), topSide = H * split[p + 1] - inset(3);
        const ha = Math.max(0.05 * size, (right - left) / 2), hb = Math.max(0.05 * size, (topSide - bottom) / 2);
        // Broken stone: four sides about along the place's, a little aslant, and one to three corners broken off.
        const cuts: number[] = [];
        for (let side = 0; side < 4; side += 1) {
          const turn = (side * Math.PI) / 2 + 0.25 * (rnd(key, side, 43) - 0.5);
          const dx = Math.cos(turn), dy = Math.sin(turn);
          cuts.push(dx, dy, (Math.abs(ha * dx) + Math.abs(hb * dy)) * (0.96 + 0.04 * rnd(key, side, 47)));
        }
        const corners = 1 + Math.floor(3 * rnd(key, 4, 53));
        for (let c = 0; c < corners; c += 1) {
          const turn = ((Math.floor(4 * rnd(key, c, 59)) + 0.5) * Math.PI) / 2 + 0.6 * (rnd(key, c, 61) - 0.5);
          const dx = Math.cos(turn), dy = Math.sin(turn);
          cuts.push(dx, dy, (Math.abs(ha * dx) + Math.abs(hb * dy)) * (0.72 + 0.16 * rnd(key, c, 67)));
        }
        stones.push({ cx: (left + right) / 2, cy: v0 + (bottom + topSide) / 2, ha, hb, sides: Float64Array.from(cuts), p: 2.4 + 0.6 * rnd(key, 5, 71), height: 0.6 + 0.4 * rnd(key, 6, 73), key });
      }
      places.push(stones);
    }
    courses.push({ v0, height: H, starts, places });
  }
  const wall: StoneWall = {
    courses,
    starts: courseStarts.map((at) => at + vLo - joint / 2),
    u0,
    length,
    round,
  };
  fit.walls.set(axis, wall);
  return wall;
}

/** The last place in `starts` (sorted) at or before `x`, between 0 and starts.length - 2. */
function placeIn(starts: Float64Array, x: number) {
  let lo = 0, hi = starts.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= x) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** How far inside a stone's outline (x, y) from its middle lies, as stonePoint measures it, and the outline's measure f there. */
function stoneRise(stone: Stone, x: number, y: number, s: SurfaceTextureSettings) {
  const roundness = s.stoneRound;
  let broken = -Infinity;
  for (let k = 0; k < stone.sides.length; k += 3) broken = Math.max(broken, (x * stone.sides[k] + y * stone.sides[k + 1]) / stone.sides[k + 2]);
  const field = (Math.abs(x / stone.ha) ** stone.p + Math.abs(y / stone.hb) ** stone.p) ** (1 / stone.p);
  const wobble = (STONE_WOBBLE[0] + (STONE_WOBBLE[1] - STONE_WOBBLE[0]) * roundness) * valueNoise(x / (0.35 * s.spacing) + 13 * stone.key, y / (0.35 * s.spacing), 5);
  const f = (1 - roundness) * broken + roundness * field + wobble;
  const small = Math.min(stone.ha, stone.hb);
  const edge = Math.max(STONE_EDGE, roundness * STONE_ROUNDING * small);
  return { f, rise: ((1 - f) * small) / edge };
}

/**
 * Where (u, v) lies in a natural stone wall: the stone it lies on, where in it, and how far inside its outline as a share
 * of how far its edge is rounded over (`rise`: negative in the mortar, 1 where the edge has risen to the face). In the
 * mortar the stone whose outline is nearest counts, in the places beside and in the courses above and below too: the
 * stone of the point's own place alone jumped at the places' borders in the middle of a joint, and the cuts along the
 * outlines (see stoneCuts), placed between points of two stones there, came out in teeth. Roundness blends the outline
 * from broken stone (an irregular polygon) to field stone (a rounded box) and rounds the edge over up to STONE_ROUNDING
 * of its half size; at 0 the edge is sharp (STONE_EDGE). Beyond the wall's height, and on a flat face beyond its length,
 * lies no stone: a point there lies past the faces the wall was laid on, in the fade towards what stays smooth, and the
 * nearest stones of the wall's last course or place count, their mortar running on. The wall repeated there once, and
 * the courses of its other end stood in the fade by a smooth top or bottom in pieces - splinters along the rim of a
 * tower, the stones there no longer whole.
 */
function stonePoint(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const wall = stoneWallFor(s, layout, axis);
  const count = wall.courses.length;
  const m = placeIn(wall.starts, v);
  let best: { stone: Stone; x: number; y: number; f: number; rise: number } | null = null;
  /** The stones in course `k` (none beyond the wall) at u, and the places beside the one there (`side` -1, 0, 1). */
  const tryCourse = (k: number, side: number) => {
    if (k < 0 || k >= count) return;
    const course = wall.courses[k];
    // Round a body every course begins elsewhere, so the joints do not line up.
    const shift = wall.round ? hash3(k + 7919 * s.seed, 3, 83) * wall.length : 0;
    let uu = u - wall.u0 - shift;
    if (wall.round) uu -= Math.floor(uu / wall.length) * wall.length;
    uu += wall.u0;
    const places = course.places.length;
    let j = placeIn(course.starts, uu) + side;
    let along = uu;
    if (j < 0 || j >= places) {
      // Over the end of a course: round a body its first or last place; a flat face has none beyond its end.
      if (!wall.round) return;
      along += j < 0 ? wall.length : -wall.length;
      j = ((j % places) + places) % places;
    }
    for (const stone of course.places[j]) {
      const x = along - stone.cx, y = v - stone.cy;
      const { f, rise } = stoneRise(stone, x, y, s);
      if (!best || rise > best.rise) best = { stone, x, y, f, rise };
    }
  };
  tryCourse(m, 0);
  if (best!.rise > 0) return best!;
  for (const [k, side] of [[m, -1], [m, 1], [m - 1, 0], [m + 1, 0]]) tryCourse(k, side);
  return best!;
}

/**
 * A natural stone wall at (u, v): 0 in the mortar, rising over a stone's edge (see stonePoint) to its own height and
 * bulging a little towards its middle, with small lumps on its face. The edge rises as a parabola, steepest at the
 * outline but not upright: a quarter circle's upright start made a point cut a hair beside the outline (the cut follows
 * it in straight pieces, see stoneCuts) stand a fifth of the height up, in spikes.
 */
function stoneValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const point = stonePoint(u, v, s, layout, axis);
  return stoneHeight(point, point.rise, s);
}

/** A stone's height at a point of it (see stonePoint), its edge risen as far as `rise` says: the point's own, or a cut's (see stoneCuts). */
function stoneHeight({ stone, x, y, f }: ReturnType<typeof stonePoint>, rise: number, s: SurfaceTextureSettings) {
  if (!(rise > 0)) return 0;
  const e = Math.min(1, rise);
  const shoulder = e * (2 - e);
  const bulge = 0.85 + 0.15 * (1 - f * f);
  const lumps = STONE_BUMPS * (valueNoise(x / (0.3 * s.spacing) + 29 * stone.key, y / (0.3 * s.spacing), 9) - 0.5);
  return shoulder * clamp(stone.height * bulge + lumps, 0, 1);
}

/** Whether the pattern is tiles of one size in a grid: squares or triangles. */
function tilePattern(s: Pick<SurfaceTextureSettings, "pattern">) {
  return TILE_PATTERNS.includes(s.pattern);
}

/** Squares and triangles as laid on a body (see SurfaceTextureLayout.tiles). */
export type SurfaceTiles = {
  size: number;
  gap: number;
  /** Along a row: a square and a gap, or (triangles) an upward and a downward one; across the rows, a row's height. */
  period: number;
  rowHeight: number;
  /** A flat tile's wall across (see TILE_WALL), and how far from its border its middle lies. */
  wall: number;
  inradius: number;
  /** Where the grid begins: round the axis, and per axis x, y, z along the rows (u) and across them (v). */
  around: number;
  u: number[];
  v: number[];
};

/** Squares or triangles of this size and gap, the grid beginning at 0: what the layout fits (see fitTiles). */
function tilesOf(s: SurfaceTextureSettings, gap = s.tileGap): SurfaceTiles {
  const triangles = s.pattern === "triangles";
  // A triangle row's lattice: its lines lie half a gap outside the triangles' sides, so its side is the triangle's and,
  // at either end, half the gap over tan 30 degrees.
  const period = triangles ? s.spacing + SQRT3 * gap : s.spacing + gap;
  return {
    size: s.spacing,
    gap,
    period,
    rowHeight: triangles ? (period * SQRT3) / 2 : period,
    wall: Math.min(TILE_WALL, TILE_WALL_SHARE * gap),
    inradius: triangles ? s.spacing / (2 * SQRT3) : s.spacing / 2,
    around: 0,
    u: [0, 0, 0],
    v: [0, 0, 0],
  };
}

/** Across a square's side at `w` along a row of squares `a` wide, `P` apart: how far inside the square, mm (negative in the gap). */
function squareAcross(w: number, P: number, a: number) {
  const m = w - Math.floor(w / P) * P;
  return m <= a ? Math.min(m, a - m) : -Math.min(m - a, P - m);
}

/** How far from the nearest of a family of lines `H` apart a point is, at `f` across them. */
function lineDistance(f: number, H: number) {
  const m = f - Math.floor(f / H) * H;
  return Math.min(m, H - m);
}

/** The three families of lines a triangle row's lattice is made of: across them at (x, y) from where the grid begins. */
function triangleLines(x: number, y: number): [number, number, number] {
  return [y, (SQRT3 / 2) * x - y / 2, -(SQRT3 / 2) * x - y / 2];
}

/**
 * How far inside its tile a point lies, mm, the grid beginning at (0, 0) (negative in the gap): squares the nearer of
 * the distances to its sides across both ways; triangles, in rows pointing up and down in turn, the distance to the
 * nearest line of their lattice less half the gap (the lines run along the rows and at 60 degrees to them, `rowHeight`
 * apart, half a gap outside the triangles' sides).
 */
function tileInside(x: number, y: number, s: SurfaceTextureSettings, t: SurfaceTiles) {
  if (s.pattern === "squares") return Math.min(squareAcross(x, t.period, t.size), squareAcross(y, t.period, t.size));
  const [f1, f2, f3] = triangleLines(x, y);
  return Math.min(lineDistance(f1, t.rowHeight), lineDistance(f2, t.rowHeight), lineDistance(f3, t.rowHeight)) - t.gap / 2;
}

/**
 * A tile's height, 0 to 1, `d` mm inside its border (negative in the gap). Flat: the tile's face at the full depth, a
 * steep wall in the gap round it (see TILE_WALL); pointed, round and half round: a pyramid or a cushion from the border
 * to the middle. A point closer to the wall's top or foot than TILE_SNAP lies on it: the cuts come no closer to a point
 * than SURFACE_MIN_EDGE (see sliceByField), nor do short edges stay, and a tile's face is often one long triangle that
 * the least depth at a corner would tilt.
 */
function tileRise(d: number, t: SurfaceTiles, profile: SurfaceTextureProfile) {
  if (profile === "flat") return d >= -TILE_SNAP ? 1 : d <= TILE_SNAP - t.wall ? 0 : 1 + d / t.wall;
  return d <= TILE_SNAP ? 0 : surfaceFalloff(1 - d / t.inradius, profile);
}

/**
 * Squares and triangles at (u, v): `axis` as for patternValue - the axis u runs along, -1 round a cylinder, 3 to 5 on a
 * top or bottom; v runs along the axis round a cylinder, up z on a side all round, else along the second axis across.
 */
function tileValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number) {
  const t = layout.tiles ?? tilesOf(s);
  let ou: number, ov: number;
  if (axis < 0) {
    ou = t.around;
    ov = t.v[AXIS_INDEX[s.axis]];
  } else {
    ou = t.u[axis >= 3 ? axis - 3 : axis];
    // A top or bottom all round is seen along z; round a body and flat along the axis.
    ov = t.v[axis >= 3 ? (layout.projection === "allRound" ? 1 : acrossAxes(s.axis)[1]) : layout.projection === "flat" ? acrossAxes(s.axis)[1] : 2];
  }
  const rise = tileRise(tileInside(u - ou, v - ov, s, t), t, s.profile);
  return s.pattern === "squares" && s.tileChecker > 0 && checkerOdd(u - ou, v - ov, t) ? rise * (1 - s.tileChecker) : rise;
}

/**
 * Whether the square a point belongs to, the grid beginning at (0, 0), is one of a checkerboard's other squares. A point
 * in a gap belongs to the nearer square: the gap's middle divides them, so a wall is as high as the square it bounds.
 */
function checkerOdd(x: number, y: number, t: SurfaceTiles) {
  const half = t.gap / 2;
  return (Math.floor((x + half) / t.period) + Math.floor((y + half) / t.period)) % 2 !== 0;
}

function valueNoise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const fx = f(x - xi), fy = f(y - yi), fz = f(z - zi);
  let sum = 0;
  for (let dz = 0; dz < 2; dz += 1) {
    for (let dy = 0; dy < 2; dy += 1) {
      for (let dx = 0; dx < 2; dx += 1) {
        const w = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
        sum += w * hash3(xi + dx, yi + dy, zi + dz);
      }
    }
  }
  return sum;
}

/** Grain: noise in space (no projection, so no seam and no stretching anywhere), grains about `size` mm, 0 to 1. */
function grain(x: number, y: number, z: number, size: number, seed: number) {
  // Another seed: the same noise further along (a whole number of its cells, so seed 1 is where it began).
  const ox = 7919 * (seed - 1);
  const n =
    0.55 * valueNoise(x / size + ox, y / size, z / size) +
    0.3 * valueNoise((2 * x) / size + 17 + ox, (2 * y) / size, (2 * z) / size) +
    0.15 * valueNoise((4 * x) / size + ox, (4 * y) / size + 31, (4 * z) / size);
  return clamp((n - 0.2) / 0.6, 0, 1);
}

/** Wrinkle paint's field: two octaves of noise in space, their coordinates bent by a coarser noise so the lines wind. */
function wrinkleField(x: number, y: number, z: number) {
  const wx = x + WRINKLE_WARP * (valueNoise(0.45 * x + 5.2, 0.45 * y, 0.45 * z) - 0.5);
  const wy = y + WRINKLE_WARP * (valueNoise(0.45 * x, 0.45 * y + 9.7, 0.45 * z) - 0.5);
  const wz = z + WRINKLE_WARP * (valueNoise(0.45 * x, 0.45 * y, 0.45 * z + 13.1) - 0.5);
  return WRINKLE_LEVELS * (0.75 * valueNoise(wx, wy, wz) + 0.25 * valueNoise(2.3 * wx + 23, 2.3 * wy, 2.3 * wz));
}

/** How far the coarse noise bends wrinkle paint's field, in its cells, and how many ridges one rise of the field holds. */
const WRINKLE_WARP = 1.4;
const WRINKLE_LEVELS = 5;
/** The least slope of the field taken: where it is nearly level the ridges would grow wide and flat. */
const WRINKLE_SLOPE = 0.4;
/** A turn that lays no axis of the noise along x, y or z (about 40 degrees round (1, 2, 3)), as rows of a matrix. */
const WRINKLE_TURN = (() => {
  const [ax, ay, az] = [1, 2, 3].map((c) => c / Math.sqrt(14));
  const c = Math.cos(0.7), sn = Math.sin(0.7), t = 1 - c;
  return [
    [t * ax * ax + c, t * ax * ay - sn * az, t * ax * az + sn * ay],
    [t * ax * ay + sn * az, t * ay * ay + c, t * ay * az - sn * ax],
    [t * ax * az - sn * ay, t * ay * az + sn * ax, t * az * az + c],
  ];
})();

/**
 * Wrinkle paint (Discussion #2535): the fine, winding ridges the paint leaves on a valve cover or an old instrument case,
 * packed close and running every way. They are the level lines of a bent noise in space (no projection, so no seam and no
 * stretching, as grain), every whole number of the field one ridge. The distance to the nearest is its offset from that
 * number over the field's slope, so a ridge is about as wide wherever it runs: `width` its share of the noise's cell
 * (`size` mm), with the profile across it. 0 to 1.
 */
function wrinkleValue(x: number, y: number, z: number, size: number, width: number, seed: number, profile: SurfaceTextureProfile) {
  // Turned against the axes first: the noise's lattice runs along them, and on a box's flat side its ridges came out in
  // straight runs and right angles, like a circuit board. Another seed: the same field further along, as grain's.
  const [r0, r1, r2] = WRINKLE_TURN;
  const px = (r0[0] * x + r0[1] * y + r0[2] * z) / size + 7919 * (seed - 1);
  const py = (r1[0] * x + r1[1] * y + r1[2] * z) / size;
  const pz = (r2[0] * x + r2[1] * y + r2[2] * z) / size;
  const field = wrinkleField(px, py, pz);
  const e = 0.05;
  const slope = Math.hypot(wrinkleField(px + e, py, pz) - field, wrinkleField(px, py + e, pz) - field, wrinkleField(px, py, pz + e) - field) / e;
  const distance = Math.abs(field - Math.round(field)) / Math.max(slope, WRINKLE_SLOPE);
  return surfaceFalloff(distance / (0.5 * clamp(width, 0.02, 1)), profile);
}

/** Mirrored tiles: 0 to 1, then back to 0, and so on. */
function mirrorTile(t: number) {
  const f = t - 2 * Math.floor(t / 2);
  return f <= 1 ? f : 2 - f;
}

/** An image's grey value at (u, v) mm, its tiles `layout.cell` wide and `layout.tileHeight` high. */
function imageValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const image = layout.image;
  if (!image) return 0;
  let uu = u, vv = v;
  if (s.imageTurn) {
    const a = (s.imageTurn * Math.PI) / 180;
    const ru = uu * Math.cos(a) + vv * Math.sin(a);
    vv = -uu * Math.sin(a) + vv * Math.cos(a);
    uu = ru;
  }
  let tu = uu / layout.cell, tv = vv / (layout.tileHeight || layout.cell);
  // Once: a single tile (the session lays it on round its anchor; see onceValues), nothing beside it.
  if (s.imageTiling === "once" && (tu < 0 || tu > 1 || tv < 0 || tv > 1)) return 0;
  const kaleidoscope = s.imageTiling === "kaleidoscope";
  const mirror = kaleidoscope || s.imageTiling === "mirror";
  if (mirror) {
    tu = mirrorTile(tu);
    tv = mirrorTile(tv);
    // A kaleidoscope folds the mirrored tile over its diagonal too: only the triangle below the diagonal is ever read,
    // and eight copies of it meet at every corner. The folds are mirrors, so the pattern has no seam along them.
    if (kaleidoscope && tv > tu) [tu, tv] = [tv, tu];
  } else if (s.imageTiling === "staggered" && Math.floor(tv) % 2) tu += 0.5;
  const grey = sampleGreyImage(image, tu, tv, mirror);
  return s.imageInvert ? 1 - grey : grey;
}

/**
 * The image a texture samples, softened as asked (kept for the last few) - and at least to the mesh: given the triangles'
 * edge and the tile's width (mm), over a quarter of an edge. The mesh cannot follow an edge of the picture that is sharper
 * than its own triangles: terrazzo's chips came out in steps of the grid, about 0.6 mm each, which a printer prints too
 * (cutting along the picture's contour lines did not help: the facets next to the cut still followed the grid). Softened,
 * their walls slope over about a triangle and run smoothly; a 0.4 mm nozzle could not print them sharper anyway.
 * The edge is the grid's as it was made: on a large or curved body the budget makes it coarser than the edge asked for
 * (see refined), up to twice and more, and a picture softened for the edge asked for came out in steps of the grid that
 * was made - pixelated on a wavy vase (Discussion #1347).
 */
const IMAGE_CACHE_SIZE = 8;
const IMAGE_CACHE_BYTES = 16 * 1024 * 1024;
const imageCache = new Map<string, GreyImage>();
registerSessionCacheCleanup(() => {
  imageCache.clear();
});
const SOFTEN_TO_MESH = 0.25;
function textureImage(s: SurfaceTextureSettings, edge = 0, tileWidth = 1): GreyImage | null {
  const own = s.image === "own" ? s.imageOwn : null;
  if (s.image === "own" && !own) return null;
  const plain = own ? ownGreyImage(own) : surfaceTexturePresetImage(s.image as Exclude<SurfaceTextureImage, "own">, 512);
  // Softening counts in points of an image 256 wide, so it softens a ready image (512 wide) as much as one's own.
  const asked = s.imageBlur * Math.max(1, plain.width / 256);
  const radius = Math.min(16, Math.round(Math.max(asked, (SOFTEN_TO_MESH * edge * plain.width) / tileWidth)));
  // Pressed on once, the image has no neighbour beyond its border to soften into.
  const once = s.imageTiling === "once";
  const key = `${own ? ownImageKey(own) : s.image}|${radius}|${once}`;
  const cached = imageCache.get(key);
  if (cached) {
    imageCache.delete(key);
    imageCache.set(key, cached);
    return cached;
  }
  const image = blurGreyImage(plain, radius, once);
  imageCache.set(key, image);
  trimByteLru(imageCache, IMAGE_CACHE_SIZE, IMAGE_CACHE_BYTES, (entry) => entry.data.byteLength);
  return image;
}

/** Where the pattern lies on the body: axis, radius, and spacing after rounding (see makeLayout). */
export type SurfaceTextureLayout = {
  /** How the pattern lies on this body ("auto" decided). */
  projection: Exclude<SurfaceTextureProjection, "auto">;
  /** Grooves: distance between two grooves across them. */
  period: number;
  /** Honeycomb, bumps and cells: centre spacing; knitting: a stitch's width; rope: a strand's; weave: between stakes; image: a tile's width. */
  cell: number;
  /** Around a cylinder: how many grooves or cells go round, else null. */
  around: number | null;
  /** Grooves and knurling: the slant, adjusted when they lie almost level so they meet after one round. */
  angle: number;
  /** The axis' place across it (the two other coordinates). */
  center: [number, number];
  /** Mean radius of the walls with the pattern, and the smallest and largest. */
  radius: number;
  rMin: number;
  rMax: number;
  /** Cracks: their lines on the surface (set by the session, which knows the body). */
  crack?: CrackNetwork | null;
  /** Evenly: the points on the body's surface the cells, bumps, dents or hills lie round (set by the session). */
  sites?: SurfaceSites | null;
  /** Text: where it is stuck on and the window round it (set by the session). */
  text?: SurfaceTextPlacement | null;
  /** Image: the grey values and a tile's height, mm. */
  image?: GreyImage | null;
  tileHeight?: number;
  /** Bricks: a course's height as fitted (mm), where the bottom course begins along the courses' axis, and how many fit. */
  rowHeight?: number;
  rowOrigin?: number;
  rows?: number;
  /**
   * Siding: the axis (x, y or z) its boards are counted along on the body's sides, and where the first one begins there:
   * the body's bottom, so a whole board stands on it and the top one is cut, as on a house.
   */
  sidingRows?: { axis: number; origin: number };
  /**
   * Knurling round a body: the height along the axis its two families of lines cross at, the middle of the side that gets
   * it. The lines lean the same way up as down, so the pattern above the middle mirrors the one below, and it ends alike
   * at both rims. Counted from the origin, the upper rim cut through the crossings and the lower one between them.
   */
  knurlMiddle?: number;
  /** Roof: the eave's height (the body's lowest z), where the first course begins, and where it begins along y on a level face. */
  roofEave?: { z: number; y: number };
  /** Roof round a cone: its shape outside and inside, and how much its slope's normal looks across the axis (see fitRoofCone). */
  roofCone?: { outside: RoofConeSide | null; inside: RoofConeSide | null };
  /** Bricks flat or all round: per axis x, y, z a brick's length as fitted to the body's size along it, and where they begin. */
  brickAxes?: { origin: number; cell: number }[];
  /**
   * Bricks on a top or bottom (all round: seen along z; round a body: along its axis): their length and courses fitted
   * to its own size, ending in a brick at an edge to a side with bricks (see fitBrickCourses).
   */
  capBricks?: { along: { origin: number; cell: number }; rowHeight: number; rowOrigin: number };
  /** Bricks: the head joints a border would leave as stubs, which are not there (set by the session, see brickJointsOff). */
  brickJointsOff?: Set<string>;
  /** Squares and triangles: their size and gap as made and where their grid begins (see fitTiles). */
  tiles?: SurfaceTiles;
  /** Tufted: its lattice as fitted (see fitTufts), per `axis` as patternValue is asked, round the axis in TUFT_ROUND's place. */
  tufts?: TuftFrame[];
  /** Tufted evenly on a body like a ball: how it is divided; `tufts` are its charts' lattices then (see surfaceTextureTuftedBall.ts). */
  tuftBall?: TuftBall;
  /** While the buttons are looked for (see buttonSeats): patternValue says 1 on a button and 0 beside it instead of how high it goes. */
  tuftAsksButtons?: boolean;
  /**
   * Tufted round the axis: how far up the wall each of as many heights lies, from `from` on `step` apart along the axis, where it
   * does not stand upright (a dome, a lampshade) - along the axis the cushions came out drawn out long there.
   */
  tuftUp?: { from: number; step: number; up: Float64Array; wide: Float64Array } | null;
  /** Tufted round the axis, per flat top or bottom (see capKey): how far inside its outline a place lies, mm (set by the session). */
  tuftCaps?: Map<string, (u: number, v: number) => number>;
  /** Tufted all round: the flat sides its ranges do not end at the edges of - a pyramid's, a step's (see tuftSideEdges; set by the session). */
  tuftSides?: TuftSide[];
  /** Half-timbering: its posts and storeys as fitted (see fitTimber). */
  timber?: SurfaceTimber;
  /**
   * A natural stone wall: per axis x, y, z from where to where the faces that get it reach (see fitStones), and the walls
   * made from that per plane (see stoneWallFor).
   */
  stones?: { ranges: [number, number][]; walls: Map<number, StoneWall> };
  /** Wood grain, and the ends of a log with bark: where the pith runs, and the knots. */
  wood?: WoodFrame | null;
  /**
   * Around a cylinder with a top or bottom that gets the pattern (set by the session): there it lies flat, across the
   * axis, or runs in rings (RING_PATTERNS) - round the axis it would run together into rays.
   */
  flatCaps?: boolean;
  /**
   * Round an angular body standing along the axis (a box, a prism): its outline, along which the pattern runs instead of
   * round a circle - no seam at the corners. `radius` is then its length over 2π.
   */
  outline?: SurfaceOutline | null;
  /**
   * Where a side meets a top or bottom with the pattern (set by the session, see SurfaceTextureSettings.capEdge): the
   * side's rows run over the edge, or a border runs round it - at these rims.
   */
  capEdge?: "over" | "fold" | "bead" | null;
  rims?: SurfaceRim[];
  /** Every patterned top's or bottom's rim round a patterned side, whatever capEdge says: a pattern cut in meets in a mitre there (see edgeRounding). */
  inRims?: SurfaceRim[];
  /** Per input triangle whether it is on the inside of a hole that stays smooth (set by the session, see holesStaySmooth). */
  holes?: Uint8Array | null;
};

/**
 * The edge round a top (`sign` 1) or bottom (-1) with the pattern: its place along the axis, round a round body its
 * radius there, and how far either side of it the pattern bends round it (see edgeRounding).
 */
export type SurfaceRim = { level: number; sign: 1 | -1; radius: number; reach: number };

/** The move (mm, out positive) the pattern makes at a point for a normal there; NaN where only the point's own is known. */
type SurfaceFootDepth = (foot: number[], normal: number[]) => number;

/**
 * A text stuck on: the anchor on the surface (the middle of the text's box), the box (mm), the window round it (half
 * width and height with a margin) and how far the unrolling reaches.
 */
export type SurfaceTextPlacement = { point: number[]; face: number; width: number; height: number; halfW: number; halfH: number; reach: number };

/** The box round a text's outlines. */
function outlineBox(rings: number[][]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const ring of rings) {
    for (let k = 0; k < ring.length; k += 2) {
      minX = Math.min(minX, ring[k]); maxX = Math.max(maxX, ring[k]);
      minY = Math.min(minY, ring[k + 1]); maxY = Math.max(maxY, ring[k + 1]);
    }
  }
  return Number.isFinite(minX) ? { minX, maxX, minY, maxY } : null;
}

/**
 * The signed distance of a point of a text's plane to its outlines, mm: below 0 inside the letters (even-odd), above
 * 0 outside, held to -`cap` .. `cap` further away. Edges are kept in rows (for the inside test) and in cells (for the
 * distance), so only the few near a point are looked at.
 */
function textDistance(rings: number[][], cap: number) {
  const box = outlineBox(rings);
  if (!box) return () => cap;
  const edges: number[] = [];
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let k = 0; k < n; k += 1) {
      const j = (k + 1) % n;
      if (ring[k * 2] === ring[j * 2] && ring[k * 2 + 1] === ring[j * 2 + 1]) continue;
      edges.push(ring[k * 2], ring[k * 2 + 1], ring[j * 2], ring[j * 2 + 1]);
    }
  }
  const E = edges.length / 4;
  const cell = Math.max(cap, (box.maxY - box.minY) / 48, 0.05);
  const cols = Math.max(1, Math.ceil((box.maxX - box.minX + 2 * cap) / cell) + 1);
  const rows = Math.max(1, Math.ceil((box.maxY - box.minY + 2 * cap) / cell) + 1);
  const x0 = box.minX - cap, y0 = box.minY - cap;
  const byRow: number[][] = Array.from({ length: rows }, () => []);
  const byCell = new Map<number, number[]>();
  for (let e = 0; e < E; e += 1) {
    const ax = edges[e * 4], ay = edges[e * 4 + 1], bx = edges[e * 4 + 2], by = edges[e * 4 + 3];
    const r0 = Math.max(0, Math.floor((Math.min(ay, by) - y0) / cell)), r1 = Math.min(rows - 1, Math.floor((Math.max(ay, by) - y0) / cell));
    for (let r = r0; r <= r1; r += 1) byRow[r].push(e);
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - cap - x0) / cell)), c1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx) + cap - x0) / cell));
    const s0 = Math.max(0, Math.floor((Math.min(ay, by) - cap - y0) / cell)), s1 = Math.min(rows - 1, Math.floor((Math.max(ay, by) + cap - y0) / cell));
    for (let r = s0; r <= s1; r += 1) for (let c = c0; c <= c1; c += 1) {
      const key = r * cols + c;
      const list = byCell.get(key);
      if (list) list.push(e);
      else byCell.set(key, [e]);
    }
  }
  return (x: number, y: number) => {
    if (x < x0 || y < y0 || x > box.maxX + cap || y > box.maxY + cap) return cap;
    const r = Math.min(rows - 1, Math.floor((y - y0) / cell)), c = Math.min(cols - 1, Math.floor((x - x0) / cell));
    let inside = false;
    for (const e of byRow[r]) {
      const ay = edges[e * 4 + 1], by = edges[e * 4 + 3];
      if (ay > y === by > y) continue;
      const ax = edges[e * 4], bx = edges[e * 4 + 2];
      if (x < ax + ((y - ay) * (bx - ax)) / (by - ay)) inside = !inside;
    }
    let d = cap;
    for (const e of byCell.get(r * cols + c) ?? []) {
      const ax = edges[e * 4], ay = edges[e * 4 + 1], dx = edges[e * 4 + 2] - ax, dy = edges[e * 4 + 3] - ay;
      const l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1) : 0;
      d = Math.min(d, Math.hypot(ax + t * dx - x, ay + t * dy - y));
    }
    return inside ? -d : d;
  };
}

/**
 * A text's signed distance per point (see textDistance) from its place in the unrolled plane, the letters turned by
 * `turn` degrees; a point the unrolling did not reach lies outside.
 */
function textField(U: Float64Array, V: Float64Array, rings: number[][], turn: number, cap: number) {
  const distance = textDistance(rings, cap);
  const a = (turn * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  const out = new Float64Array(U.length).fill(cap);
  for (let i = 0; i < U.length; i += 1) if (Number.isFinite(U[i])) out[i] = distance(U[i] * c + V[i] * sn, -U[i] * sn + V[i] * c);
  return out;
}

/** About how many points lettersWhole samples over a text's box. */
const WHOLE_SAMPLES = 8000;

/** How much more whole the letters must lie one way to count: less is within the sampling, and the way that tears less wins. */
const WHOLE_MARGIN = 0.02;

/**
 * How whole a text's letters lie on the body, at most 1: the share of points sampled across the letters that land on
 * the body through a triangle unrolled in its shape, less those that land on two places. A triangle counts as in its
 * shape while no edge is unrolled longer or shorter than in space by more than 0.2 mm plus 10 % of its length: one whose
 * corners took different ways round a corner (a tear) is far off that.
 */
export function lettersWhole(mesh: { vertices: ArrayLike<number>; indices: ArrayLike<number> }, U: Float64Array, V: Float64Array, rings: number[][], turn: number) {
  const box = outlineBox(rings);
  if (!box || !(box.maxX > box.minX && box.maxY > box.minY)) return 0;
  const { minX: x0, maxX: x1, minY: y0, maxY: y1 } = box;
  const v = mesh.vertices, I = mesh.indices;
  const a = (turn * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  // The points turned into the letters' plane, once for all samples.
  const X = new Float64Array(U.length), Y = new Float64Array(U.length);
  for (let i = 0; i < U.length; i += 1) {
    X[i] = U[i] * c + V[i] * sn;
    Y[i] = -U[i] * sn + V[i] * c;
  }
  // A cell of the grid holds about 16 sample points.
  const step = Math.sqrt(((x1 - x0) * (y1 - y0)) / WHOLE_SAMPLES), cell = 4 * step;
  const cols = Math.floor((x1 - x0) / cell) + 1, rows = Math.floor((y1 - y0) / cell) + 1;
  // The triangles in the letters' plane, by cell.
  const byCell = new Map<number, number[]>();
  for (let t = 0; t < I.length; t += 3) {
    if (Number.isNaN(U[I[t]]) || Number.isNaN(U[I[t + 1]]) || Number.isNaN(U[I[t + 2]])) continue;
    let shaped = true;
    for (let k = 0; k < 3 && shaped; k += 1) {
      const i = I[t + k], j = I[t + ((k + 1) % 3)];
      const space = Math.hypot(v[i * 3] - v[j * 3], v[i * 3 + 1] - v[j * 3 + 1], v[i * 3 + 2] - v[j * 3 + 2]);
      shaped = Math.abs(Math.hypot(U[i] - U[j], V[i] - V[j]) - space) <= 0.2 + 0.1 * space;
    }
    if (!shaped) continue;
    const a0 = I[t], a1 = I[t + 1], a2 = I[t + 2];
    const c0 = Math.max(0, Math.floor((Math.min(X[a0], X[a1], X[a2]) - x0) / cell)), c1 = Math.min(cols - 1, Math.floor((Math.max(X[a0], X[a1], X[a2]) - x0) / cell));
    const r0 = Math.max(0, Math.floor((Math.min(Y[a0], Y[a1], Y[a2]) - y0) / cell)), r1 = Math.min(rows - 1, Math.floor((Math.max(Y[a0], Y[a1], Y[a2]) - y0) / cell));
    for (let r = r0; r <= r1; r += 1) {
      for (let col = c0; col <= c1; col += 1) {
        const list = byCell.get(r * cols + col);
        if (list) list.push(t);
        else byCell.set(r * cols + col, [t]);
      }
    }
  }
  const inside = textDistance(rings, step);
  let points = 0, landed = 0, twice = 0;
  for (let x = x0; x <= x1; x += step) {
    for (let y = y0; y <= y1; y += step) {
      if (inside(x, y) >= 0) continue;
      points += 1;
      // Where it lands on the body: the first triangle that holds it, and whether another puts it more than 0.5 mm away.
      let qx = NaN, qy = NaN, qz = NaN;
      for (const t of byCell.get(Math.floor((y - y0) / cell) * cols + Math.floor((x - x0) / cell)) ?? []) {
        const ax = X[I[t]], ay = Y[I[t]], bx = X[I[t + 1]] - ax, by = Y[I[t + 1]] - ay, ex = X[I[t + 2]] - ax, ey = Y[I[t + 2]] - ay;
        const d = bx * ey - ex * by;
        if (d === 0) continue;
        const w1 = ((x - ax) * ey - ex * (y - ay)) / d;
        const w2 = (bx * (y - ay) - (x - ax) * by) / d;
        const w0 = 1 - w1 - w2;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const px = w0 * v[I[t] * 3] + w1 * v[I[t + 1] * 3] + w2 * v[I[t + 2] * 3];
        const py = w0 * v[I[t] * 3 + 1] + w1 * v[I[t + 1] * 3 + 1] + w2 * v[I[t + 2] * 3 + 1];
        const pz = w0 * v[I[t] * 3 + 2] + w1 * v[I[t + 1] * 3 + 2] + w2 * v[I[t + 2] * 3 + 2];
        if (Number.isNaN(qx)) {
          qx = px;
          qy = py;
          qz = pz;
          landed += 1;
        } else if (Math.hypot(px - qx, py - qy, pz - qz) > 0.5) {
          twice += 1;
          break;
        }
      }
    }
  }
  return points ? (landed - twice) / points : 0;
}

/** Half the width of a letter's wall, mm: the mesh is cut this far either side of the outline, the wall between. */
const TEXT_WALL = 0.05;

/** A hash of a text's outlines, for knowing when they changed. */
function outlineKey(rings: number[][]) {
  let h = 2166136261;
  for (const ring of rings) {
    h = Math.imul(h ^ ring.length, 16777619);
    for (const value of ring) h = Math.imul(h ^ Math.round(value * 1000), 16777619);
  }
  return h >>> 0;
}

/** The first face a ray meets, from `from` along the unit direction `dir` (Möller–Trumbore); null when it meets none. */
function firstHit(mesh: { vertices: Float64Array; indices: Uint32Array }, from: number[], dir: number[]) {
  const v = mesh.vertices, I = mesh.indices;
  let best = Infinity, face = -1;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const e1x = v[b] - v[a], e1y = v[b + 1] - v[a + 1], e1z = v[b + 2] - v[a + 2];
    const e2x = v[c] - v[a], e2y = v[c + 1] - v[a + 1], e2z = v[c + 2] - v[a + 2];
    const px = dir[1] * e2z - dir[2] * e2y, py = dir[2] * e2x - dir[0] * e2z, pz = dir[0] * e2y - dir[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const sx = from[0] - v[a], sy = from[1] - v[a + 1], sz = from[2] - v[a + 2];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const w = (dir[0] * qx + dir[1] * qy + dir[2] * qz) / det;
    if (w < 0 || u + w > 1) continue;
    const distance = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (distance > 0 && distance < best) {
      best = distance;
      face = t / 3;
    }
  }
  return face < 0 ? null : { face, point: [from[0] + dir[0] * best, from[1] + dir[1] * best, from[2] + dir[2] * best] };
}

/** Which way 0 degrees round the axis and 90 degrees look: the front and the right upright, the top lying (x or y). */
const TEXT_FRONT: Record<SurfaceTextureAxis, [number[], number[]]> = {
  z: [[0, -1, 0], [1, 0, 0]],
  y: [[0, 0, 1], [1, 0, 0]],
  x: [[0, 0, 1], [0, -1, 0]],
};

/** On a round body's top and bottom these run in rings round the middle, like a tree's year rings (see ringValue). */
const RING_PATTERNS: readonly SurfaceTexturePattern[] = ["grooves", "rope", "knit"];

/**
 * Grooves, rope and knitting on a top or bottom in rings: `r` across them (round a circle: from the middle out; following
 * an outline: from it in), `turn` round them (0 to 1), `lengthAt` a ring's length at r. Rings lie `period` (grooves) or
 * `spacing` (rope; knitting: its rows) apart, the first half a ring from where r starts. Each ring of rope or knitting has
 * a whole number of strands or stitches of about the cell round it, so it closes; shorter rings have fewer.
 */
function ringValue(r: number, turn: number, lengthAt: (r: number) => number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (s.pattern === "grooves") return stripe(r, 0, 0, layout.period, s);
  const W = layout.cell;
  const round = (middle: number) => Math.max(1, Math.round(lengthAt(middle) / W)) * W;
  if (s.pattern === "rope") return rope(turn * round((Math.floor(r / s.spacing) + 0.5) * s.spacing), r, W, s);
  const H = 0.75 * W;
  return knit(0, r, W, s, (row) => (row < 0 ? NaN : turn * round((row + 0.5) * H)));
}

/** Ring patterns on a top or bottom (see ringValue): round a circle about the middle, or following an angular body's outline. */
function capRingValue(a: number, b: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (layout.outline) {
    const ring = outlineRing(layout.outline, a, b);
    return ringValue(ring.depth, ring.turn, ring.lengthAt, s, layout);
  }
  const du = a - layout.center[0], dv = b - layout.center[1];
  return ringValue(Math.hypot(du, dv), Math.atan2(dv, du) / (2 * Math.PI), (r) => 2 * Math.PI * r, s, layout);
}

/** Whether a top or bottom round the axis takes the pattern in rings (see SurfaceTextureSettings.capStyle). */
function ringsOnCaps(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (!layout.flatCaps || !RING_PATTERNS.includes(s.pattern)) return false;
  if (layout.outline) return s.capStyle === "rings" && layout.outline.ringable;
  return s.capStyle !== "rows";
}

/** The rim of the top or bottom a point at `h` along the axis lies on (`sign`: which way its face looks), if it has one. */
function rimAt(layout: SurfaceTextureLayout, h: number, sign: number) {
  if (!layout.capEdge || !layout.rims) return null;
  for (const rim of layout.rims) if (rim.sign === sign && Math.abs(rim.level - h) <= RIM_LEVEL) return rim;
  return null;
}

/** A point on a top or bottom this close to its rim's level (mm) lies on it. */
const RIM_LEVEL = 1e-3;

/**
 * A point of a top or bottom in rings from its rim inwards: how far in (`depth`), how far round (`turn`, 0 to 1), the
 * length of the ring at a depth, and the outward direction to the rim (across the axis). Following the outline, or round
 * a circle of the rim's radius.
 */
function rimRing(a: number, b: number, rim: SurfaceRim, layout: SurfaceTextureLayout) {
  if (layout.outline) return outlineRing(layout.outline, a, b);
  const du = a - layout.center[0], dv = b - layout.center[1];
  const r = Math.hypot(du, dv);
  const turn = Math.atan2(dv, du) / (2 * Math.PI);
  const normal: [number, number] = r > 1e-9 ? [du / r, dv / r] : [1, 0];
  return { depth: Math.max(0, rim.radius - r), turn: turn - Math.floor(turn), lengthAt: (d: number) => 2 * Math.PI * Math.max(rim.radius - d, 1e-6), normal };
}

/** The distance between two rows of a ring pattern: rope's rings, knitting's rows, grooves. */
function rowPeriod(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  return s.pattern === "rope" ? s.spacing : s.pattern === "knit" ? 0.75 * layout.cell : layout.period;
}

/**
 * The side's rows run over the edge onto a top or bottom (capEdge "over"): there each point lies as far round the axis
 * as on the side, and as far "up" as the rim plus its depth in from it - the rows go on as rings, one after the other
 * (see ringValue; the side's rows lie along the axis from 0 as well). In rings all over, or (capEdge "fold") in a band
 * of one to two rows, ending in a joint, the top's own pattern inside running under its last ring.
 */
function overValue(a: number, b: number, h: number, rim: SurfaceRim, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const ring = rimRing(a, b, rim, layout);
  if (!levelGrooves(s, layout)) return rayValue(a, b, h, rim, ring, s, layout);
  const ringed = () => ringValue(h + rim.sign * ring.depth, ring.turn, (r) => ring.lengthAt(Math.max(0, rim.sign * (r - h))), s, layout);
  if (layout.capEdge === "over") return ringed();
  const P = rowPeriod(s, layout);
  const band = overBand(rim, P);
  const inner = ring.depth > band - P / 2 ? topValue(a, b, s, layout) : 0;
  return ring.depth < band ? Math.max(ringed(), inner) : inner;
}

/** A top's or bottom's own pattern round the axis: in rings or in rows (see SurfaceTextureSettings.capStyle). */
function topValue(a: number, b: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  return ringsOnCaps(s, layout) ? capRingValue(a, b, s, layout) : patternValue(...turnOnFace(a, b, s, layout), s, layout, acrossAxes(s.axis)[0]);
}

/** Grooves running level round the axis (or another ring pattern): their rows go on over a rim as rings. */
function levelGrooves(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  return s.pattern !== "grooves" || Math.abs(layout.angle) > 89.5;
}

/**
 * Upright or slanted grooves running over a rim (capEdge "over"): each goes on inwards from where it reaches the rim, as
 * far round as there - upright ones as rays towards the middle, meeting at an angular top's diagonals as in a mitred
 * frame, slanted ones turning on. Inwards they draw together with the shorter rings: running over (capEdge "over") they
 * run in until they lie at RAY_SHARE of their spacing on the side and fade out there, the middle staying smooth; folded
 * over (capEdge "fold") they run in a band of RAY_BAND spacings, fading out over its last half spacing as the top's own
 * pattern inside fades in.
 */
function rayValue(a: number, b: number, h: number, rim: SurfaceRim, ring: ReturnType<typeof rimRing>, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const length = ring.lengthAt(0);
  const P = layout.period;
  const rays = stripe(ring.turn * length, h + rim.sign * ring.depth, layout.angle, P, s);
  const end = rayReach(rim, s, layout);
  const fade = clamp((end - ring.depth) / (P / 2), 0, 1);
  if (layout.capEdge === "over") return rays * fade;
  // The pattern inside fades in where the rays fade out: neither ends at a wall.
  const inner = ring.depth > end - P / 2 ? topValue(a, b, s, layout) * (1 - fade) : 0;
  return Math.max(rays * fade, inner);
}

/** How far in from a rim upright or slanted grooves run (see rayValue). */
function rayReach(rim: SurfaceRim, _s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (layout.capEdge !== "over") return RAY_BAND * layout.period;
  // Where the ring is RAY_SHARE as long as the rim.
  if (layout.outline) {
    const loop = layout.outline.loops[layout.outline.main];
    return ((1 - RAY_SHARE) * loop.length) / Math.max(loop.ringAll, 1e-9);
  }
  return (1 - RAY_SHARE) * rim.radius;
}

/** Grooves running in from a rim: as far as their spacing shrinks to this share, or in a band of this many spacings. */
const RAY_SHARE = 0.4;
const RAY_BAND = 2;

/** How far the side's rows run in onto a top with rows (see overValue): to the first joint at least a row in. */
function overBand(rim: SurfaceRim, P: number) {
  return rim.sign > 0 ? Math.ceil((rim.level + P) / P - 1e-9) * P - rim.level : rim.level - Math.floor((rim.level - P) / P + 1e-9) * P;
}

/** Half the width of the border round a rim (capEdge "bead"), mm: rope's cord thicker than its rings, a stitch's width. */
function beadHalf(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (s.pattern === "rope") return 0.75 * s.spacing;
  if (s.pattern === "knit") return layout.cell / 2;
  return Math.max(0.5, s.spacing / 2);
}

/**
 * The border round a rim (capEdge "bead"), 0 to 1: `c` across it (mm from the edge, the side's way along the axis
 * negative), `along` round it (mm) of `length` all round. Rope: a cord with its strands; knitting: a chain of stitches
 * lying along the edge, as cast off; the rest a round bead with the pattern's profile.
 */
function beadValue(c: number, along: number, length: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const half = beadHalf(s, layout);
  if (Math.abs(c) >= half) return 0;
  if (s.pattern === "rope") {
    const cord = { ...s, spacing: 2 * half };
    const strands = Math.max(1, Math.round(length / (1.5 * layout.cell)));
    return rope(along, c + half, length / strands, cord);
  }
  if (s.pattern === "knit") {
    const H = 0.75 * layout.cell;
    const rows = Math.max(1, Math.round(length / H));
    return knit(c + half, (along * rows * H) / length, layout.cell, s);
  }
  return yarn((c / half) ** 2, s.profile);
}

/**
 * What happens at the rims of a top or bottom with the pattern round the axis (see SurfaceTextureSettings.capEdge): the
 * side's pattern runs over or folds over (ring patterns, round a circle or a single outline; automatically over a top in
 * rings, folded over one in rows), a border, or nothing (null: sharp).
 */
function capEdgeMode(s: SurfaceTextureSettings, layout: SurfaceTextureLayout): "over" | "fold" | "bead" | null {
  if (!layout.flatCaps || stuckOn(s) || s.pattern === "cracks" || s.pattern === "grain" || s.pattern === "wrinkle" || s.pattern === "wood" || s.pattern === "roof") return null;
  const canRunOver = RING_PATTERNS.includes(s.pattern) && (!layout.outline || layout.outline.ringable);
  if (s.capEdge === "bead") return "bead";
  if (!canRunOver || s.capEdge === "sharp") return null;
  if (s.capEdge === "auto") return ringsOnCaps(s, layout) ? "over" : "fold";
  return s.capEdge;
}

/** The angle round the axis, radians: round a circle, or along an angular body's outline (see SurfaceTextureLayout.outline). */
function aroundAngle(layout: SurfaceTextureLayout, a: number, b: number) {
  return layout.outline ? outlineAngle(layout.outline, a, b) : Math.atan2(b - layout.center[1], a - layout.center[0]);
}

/** (u, v) on a face seen along the axis, the pattern turned there by `faceTurn` degrees round the layout's middle (`back`: undone). */
function turnOnFace(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, back = false): [number, number] {
  // Bricks lie in courses fitted to the body's edges (see fitBrickCourses), not turned; squares and triangles in rows
  // along them, cut along straight lines in the plane (see sliceTiles); half-timbering and stone walls stand on their
  // bottom edge as bricks do.
  if (!s.faceTurn || s.pattern === "bricks" || s.pattern === "timber" || s.pattern === "stones" || s.pattern === "tufted" || tilePattern(s)) return [u, v];
  const a = ((back ? -s.faceTurn : s.faceTurn) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  const [c1, c2] = layout.center;
  const du = u - c1, dv = v - c2;
  return [c1 + du * c + dv * sn, c2 - du * sn + dv * c];
}

/**
 * The pattern's value at (u, v) of its plane; `axis`: the axis u runs along, x, y or z (-1 round a cylinder). `face` tells
 * the faces seen the same way apart, for bricks (see brickFrame).
 */
function patternValue(u: number, v: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axis: number, face = 0, normal = 1) {
  switch (s.pattern) {
    case "tufted": {
      // The cushions stand and the seams lie low, whichever way it goes, as knurling and bricks do.
      const frame = layout.tufts?.[axis < 0 ? TUFT_ROUND : axis];
      if (!frame) return 0;
      frame.point.mirror = tuftMirrored(axis, normal, s);
      if (layout.tuftAsksButtons) return onTuftButton(u, v, s, frame) ? 1 : 0;
      const plain = s.direction === "outward" ? 0 : s.direction === "inward" ? 1 : 0.5;
      const height = tuftedHeight(u, v, s, frame, plain);
      return s.direction === "inward" ? 1 - height : height;
    }
    case "grooves":
      return stripe(u, v, layout.angle, layout.period, s);
    case "knurl": {
      // The diamonds stand and the lines between them lie low, whichever way it goes: cut in, the lines are what is cut;
      // out of the body or centred, the diamonds are what is raised (issue #3019: the lines were, a knurl turned inside out).
      const w = axis === -1 ? v - (layout.knurlMiddle ?? 0) : v;
      const lines = Math.max(stripe(u, w, layout.angle, layout.period, s), stripe(u, w, -layout.angle, layout.period, s));
      return s.direction === "inward" || s.knurlLines ? lines : 1 - lines;
    }
    case "honeycomb":
      return surfaceFalloff(hexCell(u, v, layout.cell).edge / ((layout.cell / 2) * s.width), s.profile);
    case "bumps": {
      const c = bumpSite(u, v, layout.cell, s.bumpGrid);
      return surfaceFalloff(Math.hypot(u - c.x, v - c.y) / ((layout.cell / 2) * s.width), s.profile);
    }
    case "cells":
      return surfaceFalloff(cellEdge(u, v, layout.cell, layout.around, s.seed) / ((layout.cell / 2) * s.width), s.profile);
    case "hammered":
      return hammeredValue(u, v, layout.cell, layout.around, s.seed, s.width, s.profile);
    case "topographic":
      return topographicValue(u, v, layout.cell, layout.around, s.seed, s.width, s.profile, s.topoStyle);
    case "bricks":
      // As knurling: the bricks stand and the joints lie low, whichever way it goes.
      return bricksStand(s) ? 1 - brickValue(u, v, s, layout, axis, face) : brickValue(u, v, s, layout, axis, face);
    case "siding":
      return sidingValue(u, v - sidingOrigin(layout, axis), layout.angle, layout.period, s);
    case "timber":
      return timberValue(u, v, s, layout, axis);
    case "stones":
      return stoneValue(u, v, s, layout, axis);
    case "squares":
    case "triangles":
      return tileValue(u, v, s, layout, axis);
    case "knit":
      return knit(u, v, layout.cell, s);
    case "rope":
      return rope(u, v, layout.cell, s);
    case "weave":
      return weave(u, v, layout.cell, s);
    case "carbon":
      return carbon(u, v, layout.cell, carbonCrossWidth(s, layout), s);
    case "bark":
      return barkValue(s.barkType, u, v, layout.cell, layout.around, s.seed);
    case "image":
      // A round image on a face seen along the axis: a tile's middle on the face's middle (Discussion #2309).
      if (axis >= 0 && s.imageTiling !== "once" && (SURFACE_TEXTURE_ROUND_IMAGES as readonly string[]).includes(s.image)) {
        return imageValue(u - layout.center[0] + layout.cell / 2, v - layout.center[1] + (layout.tileHeight || layout.cell) / 2, s, layout);
      }
      return imageValue(u, v, s, layout);
    default:
      return 0;
  }
}

/** The rings on the ends of a log with bark lie this much as deep as the bark. */
const BARK_END_DEPTH = 0.4;

/**
 * The border round a rim at a point (capEdge "bead", see beadValue), 0 where there is none: on a top or bottom (`nAx`,
 * its normal along the axis, more than 0.8) from its rim in, on a side from the rim above or below. With it, how much of
 * the pattern stays there: none under the border's middle, all from just beyond its foot on - the pattern ends under it
 * (taken the higher of the two, the side's rows hid the cord's strands at the edge).
 */
export function surfaceTextureBeadAt(x: number, y: number, z: number, nAx: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout): [number, number] {
  if (layout.capEdge !== "bead" || !layout.rims) return [0, 1];
  const pos = [x, y, z];
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const half = beadHalf(s, layout);
  const keep = (c: number) => {
    const t = clamp((Math.abs(c) / half - BEAD_KEEP[0]) / (BEAD_KEEP[1] - BEAD_KEEP[0]), 0, 1);
    return t * t * (3 - 2 * t);
  };
  if (layout.flatCaps && Math.abs(nAx) > 0.8) {
    const rim = rimAt(layout, pos[ax], Math.sign(nAx));
    if (!rim) return [0, 1];
    const ring = rimRing(pos[i1], pos[i2], rim, layout);
    if (ring.depth >= BEAD_KEEP[1] * half) return [0, 1];
    const length = ring.lengthAt(0);
    return [beadValue(rim.sign * ring.depth, ring.turn * length, length, s, layout), keep(ring.depth)];
  }
  const length = 2 * Math.PI * layout.radius;
  const turn = aroundAngle(layout, pos[i1], pos[i2]) / (2 * Math.PI);
  let bead = 0, kept = 1;
  for (const rim of layout.rims) {
    const c = pos[ax] - rim.level;
    if (Math.abs(c) >= BEAD_KEEP[1] * half) continue;
    bead = Math.max(bead, beadValue(c, (turn - Math.floor(turn)) * length, length, s, layout));
    kept = Math.min(kept, keep(c));
  }
  return [bead, kept];
}

/** How many edges are not shared by exactly two triangles. */
function badEdges(indices: Uint32Array) {
  const count = new Map<number, number>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      const key = Math.min(a, b) * 67108864 + Math.max(a, b);
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const n of count.values()) if (n !== 2) bad += 1;
  return bad;
}

/** The pattern's value with a border over it (see surfaceTextureBeadAt). */
function beadOver(value: number, [bead, keep]: [number, number]) {
  return Math.max(value * keep, bead);
}

/** Under a border round a rim the pattern fades out between these shares of its half width (see surfaceTextureBeadAt). */
const BEAD_KEEP = [0.5, 1.15];

/**
 * All round, patterns whose look has a direction (grooves, knurling, siding, knitting, rope, weave, carbon): on a face
 * that leans to one side, as a pyramid's or a roof's do, the projection along the axis is laid the way the side
 * projection it leans towards is. Seen from above alone, u ran along x on every face, so below about 45 degrees of
 * slope - where the view from above weighs more than the view from the side - the grooves ran down the front and back
 * but across the left and right (discussion #1543). Patterns fitted to the body's edges (bricks, timber, stones, tiles)
 * and patterns without a direction keep the plain view from above.
 */
const LEANING_PATTERNS: readonly SurfaceTexturePattern[] = ["grooves", "knurl", "siding", "knit", "rope", "weave", "carbon"];

/** How much a point counts as leaning, from its normal's share across the axis: none on a level top, all from about 6 degrees of slope on. */
const LEAN_FROM = 0.03, LEAN_FULL = 0.1;

function leanBlend(across: number) {
  const t = clamp((across - LEAN_FROM) / (LEAN_FULL - LEAN_FROM), 0, 1);
  return t * t * (3 - 2 * t);
}

/** The axes (u, v) the all-round projection along axis `k` uses (see surfaceTextureValueAt). */
function projectionAxes(k: number): [number, number] {
  return k === 0 ? [1, 2] : k === 1 ? [0, 2] : [0, 1];
}

/**
 * The pattern seen along the axis `ax` on a leaning point: for each side `k` across the axis, the side projection's (u, v)
 * with the axis' coordinate (height on that side) replaced by the distance towards the middle across the plane, so up the
 * slope is up the side; weighted between the two sides by the normal as the projections are.
 */
function leaningValue(pos: number[], normal: number[], ax: number, uAxis: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  let sum = 0, weight = 0;
  for (const k of projectionAxes(ax)) {
    const w = normal[k] ** 4;
    if (w === 0) continue;
    const toMiddle = -Math.sign(normal[k]) * pos[k];
    const [u, v] = projectionAxes(k).map((i) => (i === ax ? toMiddle : pos[i]));
    sum += w * patternValue(u, v, s, layout, uAxis, planeKey(pos[ax]));
    weight += w;
  }
  return weight > 0 ? sum / weight : 0;
}

/** How far round a point of the surface its nearest point is looked for, in the grid's cells (see SurfaceSites.size). */
const SITE_WITHIN = 4;
/** Evenly, a honeycomb's and bumps' points are moved to the middle of their cells this often (see surfaceSites). */
const SITES_RELAX = 40;
/**
 * Points this many spacings apart at most count as neighbours: a cell's border lies at most a spacing from its point,
 * and a joint half a spacing more, so no border within a joint belongs to a point further off.
 */
const SITES_NEIGHBOURS = 3;
/** At most this many points on a body: more cells than these no mesh of SURFACE_TEXTURE_MAX_TRIANGLES shows. */
const SITES_MAX = 60_000;

/** The cell behind the border siteBorder found last (a point's number, -1 for none). */
const SITE_BEHIND = new Int32Array(1);

/**
 * Evenly: in the cell of point `a`, the distance from a place on the surface to the cell's nearest border, mm - the
 * smallest distance to the planes halfway between that point and its neighbours facing the place's way, as cellEdge
 * measures it in the pattern's plane. Infinity where the cell has no neighbour; the cell behind goes into SITE_BEHIND.
 */
function siteBorder(sites: SurfaceSites, a: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  const P = sites.points, N = sites.normals, across = sites.nearAcross;
  const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
  const da = (ax - x) ** 2 + (ay - y) ** 2 + (az - z) ** 2;
  let best = Infinity;
  SITE_BEHIND[0] = -1;
  for (let q = sites.nearStart[a]; q < sites.nearStart[a + 1]; q += 1) {
    const b = sites.nearList[q] * 3;
    if (N[b] * nx + N[b + 1] * ny + N[b + 2] * nz <= SITES_FACING) continue;
    const d = ((P[b] - x) ** 2 + (P[b + 1] - y) ** 2 + (P[b + 2] - z) ** 2 - da) / (across ? across[q] : 2 * (Math.hypot(P[b] - ax, P[b + 1] - ay, P[b + 2] - az) || 1));
    if (d < best) {
      best = d;
      SITE_BEHIND[0] = sites.nearList[q];
    }
  }
  return best;
}

/** Evenly: the distance to the border of the cell a point of the surface lies in, mm; Infinity where no point is near. */
function siteEdge(sites: SurfaceSites, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  const a = nearestSite(sites, x, y, z, nx, ny, nz, SITE_WITHIN * sites.size);
  return a < 0 ? Infinity : siteBorder(sites, a, x, y, z, nx, ny, nz);
}

/** The pattern laid evenly on the surface itself (see SurfaceTextureLayout.sites), at a point with its normal. */
function evenValue(x: number, y: number, z: number, nx0: number, ny0: number, nz0: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const nl = Math.hypot(nx0, ny0, nz0) || 1;
  const nx = nx0 / nl, ny = ny0 / nl, nz = nz0 / nl;
  const cell = layout.cell;
  // The land lies in space and the surface cuts through it: no points on the body.
  if (s.pattern === "topographic") return topographicInSpace(x, y, z, nx, ny, nz, cell, s.seed, s.width, s.profile, s.topoStyle);
  const sites = layout.sites;
  if (!sites || sites.count === 0) return 0;
  const P = sites.points;
  switch (s.pattern) {
    case "honeycomb":
    case "cells": {
      const edge = siteEdge(sites, x, y, z, nx, ny, nz);
      return Number.isFinite(edge) ? surfaceFalloff(edge / ((cell / 2) * s.width), s.profile) : 0;
    }
    case "bumps": {
      const a = nearestSite(sites, x, y, z, nx, ny, nz, SITE_WITHIN * sites.size);
      if (a < 0) return 0;
      return surfaceFalloff(Math.hypot(P[a * 3] - x, P[a * 3 + 1] - y, P[a * 3 + 2] - z) / ((cell / 2) * s.width), s.profile);
    }
    case "hammered": {
      const base = cell * (HAMMER_SIZE + HAMMER_SIZE_WIDTH * clamp(s.width, 0.02, 1));
      const n = sitesNear(sites, x, y, z, nx, ny, nz, base * (1 + HAMMER_SIZE_SPREAD / 2));
      let best = 0, second = 0;
      for (let k = 0; k < n; k += 1) {
        const key = SITES_NEAR[k];
        const size = base * (1 - HAMMER_SIZE_SPREAD / 2 + HAMMER_SIZE_SPREAD * hash3(key, 0, s.seed + 104729));
        const t = Math.sqrt(SITES_NEAR_D2[k]) / size;
        if (t >= 1) continue;
        const value = surfaceFalloff(t, s.profile) * (1 - HAMMER_DEPTH_SPREAD * hash3(0, key, s.seed + 15485863));
        if (value > best) {
          second = best;
          best = value;
        } else if (value > second) second = value;
      }
      const near = Math.max(HAMMER_RIDGE - (best - second), 0) / HAMMER_RIDGE;
      return Math.min(1, best + ((near * near * HAMMER_RIDGE) / 4) * Math.min(1, second / HAMMER_RIDGE));
    }
    default:
      return 0;
  }
}

/** Pattern value 0 to 1 at a point with its normal. */
export function surfaceTextureValueAt(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  // Cracks lie on the surface itself, not in a projection.
  if (s.pattern === "cracks") return layout.crack ? crackValue(layout.crack, x, y, z, nx, ny, nz, s.profile) : 0;
  // Grain is noise in space: no projection. So is wood, a piece cut from a trunk.
  if (s.pattern === "grain") return grain(x, y, z, s.spacing, s.seed);
  if (s.pattern === "wrinkle") return wrinkleValue(x, y, z, s.spacing, s.width, s.seed, s.profile);
  if (s.pattern === "wood") return layout.wood ? woodValue(s.woodType, layout.wood, x, y, z, s.ringWidth, s.woodWobble, s.seed, [nx, ny, nz]) : 0;
  // A roof is laid up the slope of every face, whichever way it looks (see roofAt).
  if (s.pattern === "roof") return roofAt(x, y, z, nx, ny, nz, s, layout);
  // A log with bark shows the annual rings of its wood on its ends, less deep than the bark.
  if (s.pattern === "bark" && layout.wood && Math.abs([nx, ny, nz][AXIS_INDEX[s.axis]]) > 0.7) {
    return BARK_END_DEPTH * woodValue(BARK_WOOD[s.barkType], layout.wood, x, y, z, s.ringWidth, 0.5, s.seed, [nx, ny, nz]);
  }
  const pos = [x, y, z];
  const projection = s.projection === "auto" ? layout.projection : s.projection;
  if (projection === "even" && s.pattern === "tufted") {
    const ball = layout.tuftBall;
    if (!ball) return 0;
    const chart = aimTuftBall(ball, pos, s, layout);
    return patternValue(...ball.place(chart), s, layout, chart, 0, wallSide(pos, [nx, ny, nz], s, layout));
  }
  if (projection === "even") return evenValue(x, y, z, nx, ny, nz, s, layout);
  if (projection === "cylinder") {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const nAx = [nx, ny, nz][ax];
    let value: number;
    // Tufting lies flat on a flat top or bottom only: the way round a dome goes up to its top.
    const onCap = layout.flatCaps && Math.abs(nAx) > 0.8 && (!layout.tufts || Boolean(layout.tuftCaps?.has(capKey(pos[ax], nAx))));
    if (layout.tufts) aimTufts(onCap ? i1 + 3 : TUFT_ROUND, pos[i1], pos[i2], pos[ax], nAx, layout);
    if (onCap) {
      const rim = rimAt(layout, pos[ax], Math.sign(nAx));
      if (rim && (layout.capEdge === "over" || layout.capEdge === "fold")) return overValue(pos[i1], pos[i2], pos[ax], rim, s, layout);
      value = ringsOnCaps(s, layout) ? capRingValue(pos[i1], pos[i2], s, layout) : patternValue(...turnOnFace(pos[i1], pos[i2], s, layout), s, layout, i1 + 3, planeKey(pos[ax]), nAx);
    } else {
      const wall = wallSide(pos, [nx, ny, nz], s, layout);
      value = patternValue(aroundAngle(layout, pos[i1], pos[i2]) * layout.radius, tuftUpAt(pos[ax], layout), s, layout, -1, wall, wall);
    }
    if (layout.capEdge !== "bead") return value;
    return beadOver(value, surfaceTextureBeadAt(x, y, z, nAx, s, layout));
  }
  if (projection === "flat") {
    const [i1, i2] = acrossAxes(s.axis);
    return patternValue(...turnOnFace(pos[i1], pos[i2], s, layout), s, layout, i1, planeKey(pos[AXIS_INDEX[s.axis]]), [nx, ny, nz][AXIS_INDEX[s.axis]]);
  }
  // All round: three projections, weighted by the normal; the one along the axis turned (see faceTurn).
  const nl = Math.hypot(nx, ny, nz) || 1;
  const [wx, wy, wz] = WALL_PATTERNS.includes(s.pattern) ? wallWeights(nx / nl, ny / nl, nz / nl) : [nx ** 4, ny ** 4, nz ** 4];
  const sum = wx + wy + wz || 1;
  const ax = AXIS_INDEX[s.axis];
  const normal = [nx, ny, nz];
  if (layout.tuftSides) aimTuftSides(x, y, z, nx / nl, ny / nl, nz / nl, layout);
  const along = (k: number, u: number, v: number, uAxis: number) => {
    const face = allRoundFace(pos[k], normal[k] / nl);
    if (k !== ax) return patternValue(u, v, s, layout, uAxis, face, normal[k]);
    const flat = patternValue(...turnOnFace(u, v, s, layout), s, layout, uAxis, face, normal[k]);
    const lean = LEANING_PATTERNS.includes(s.pattern) ? leanBlend(Math.hypot(...acrossAxes(s.axis).map((i) => normal[i])) / nl) : 0;
    return lean > 0 ? (1 - lean) * flat + lean * leaningValue(pos, normal, ax, uAxis, s, layout) : flat;
  };
  // Seen along z, a top or bottom: its bricks fitted of its own (see SurfaceTextureLayout.capBricks).
  // A projection without weight is not asked for (on a box's face two of three).
  return ((wx > 0 ? wx * along(0, y, z, 1) : 0) + (wy > 0 ? wy * along(1, x, z, 0) : 0) + (wz > 0 ? wz * along(2, x, y, 3) : 0)) / sum;
}

/**
 * A wall pattern's weights of the three projections all round: on a face leaning up to WALL_ALONE off an axis that axis'
 * projection alone, as the face is cut (see LEANING_FLAT). Further off, towards 45 degrees, it hands over smoothly to a
 * blend of the projections - none for an axis the normal leans more than 60 degrees from (|n| below a half), evenly where
 * it leans as far from all three - so a bent body (a ball, a dome) shows no step where its normal passes the limit.
 */
function wallWeights(nx: number, ny: number, nz: number): [number, number, number] {
  const n = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
  const most = Math.max(n[0], n[1], n[2]);
  const w = (a: number) => Math.max(0, a - 0.5) ** 2;
  const blend = n.map(w);
  const sum = blend[0] + blend[1] + blend[2] || 1;
  const t = clamp((most - LEANING_FLAT) / (WALL_ALONE - LEANING_FLAT), 0, 1);
  const alone = t * t * (3 - 2 * t);
  const k = n[0] === most ? 0 : n[1] === most ? 1 : 2;
  return [0, 1, 2].map((i) => (1 - alone) * (blend[i] / sum) + (i === k ? alone : 0)) as [number, number, number];
}

/** A wall pattern's face leaning less than 40 degrees off an axis takes that axis' projection alone (see wallWeights). */
const WALL_ALONE = Math.cos((40 * Math.PI) / 180);

/** Faces whose normal leans less than this from straight up or down (about 11 degrees) are level: their courses run along x. */
const ROOF_LEVEL = 0.2;
/** How high the line lies where two slopes of S-shaped tiles meet, as a share of the depth: about the middle of their profile. */
const RIDGE_HEIGHT = 0.5;

/**
 * A roof at a point with its normal: courses from the eave (the body's lowest point) up the slope of the face, level
 * along it, so every side of a gable or hip roof has its butts at the bottom. Up the slope is the height over the
 * slope's sine (the normal's share across z); along it, the distance level across the normal - or round the axis when
 * the pattern goes round a body standing upright (a tower's cone roof, a round hut), with a whole number of pieces round.
 */
function roofAt(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const eave = layout.roofEave ?? { z: 0, y: 0 };
  const xy = Math.hypot(nx, ny);
  const nl = Math.hypot(nx, ny, nz) || 1;
  const across = xy / nl;
  const projection = s.projection === "auto" ? layout.projection : s.projection;
  const round = projection === "cylinder" && s.axis === "z";
  const cone = across < ROOF_LEVEL ? null : wallSide([x, y, z], [nx, ny, nz], s, layout) > 0 ? layout.roofCone?.outside : layout.roofCone?.inside;
  let u: number, v: number;
  if (across < ROOF_LEVEL) {
    u = x;
    v = y - eave.y;
  } else if (cone) {
    // One slope for the whole cone, so the courses run level round one that is not round as well.
    u = aroundAngle(layout, x, y) * layout.radius;
    v = (z - eave.z) / cone.across;
  } else {
    u = round ? aroundAngle(layout, x, y) * layout.radius : (-ny * x + nx * y) / xy;
    v = (z - eave.z) / across;
  }
  const { W, count } = roofFit(s.roofType, s.spacing, s.roofWidth, round && across >= ROOF_LEVEL ? 2 * Math.PI * layout.radius : null);
  const value = roofValue(s.roofType, u, v, s.spacing, W, s.roofGap, count, s.seed, cone ? (j) => roofConeCourse(s.roofType, s.spacing, s.roofWidth, cone, j) : undefined);
  return s.direction === "inward" ? 1 - value : value;
}

type RoofConeSide = RoofCone & { across: number };
/** How far a cone's faces may miss its one tip, as a share of its largest radius, and what share of them may do so (an upright rim, a rounded edge). */
const ROOF_CONE_OFF = 0.02;
const ROOF_CONE_OTHERS = 0.1;
/** The largest flat side, as a share of all of them, of a cone the roof goes round by itself (see roofGoesRound). */
const ROOF_CONE_SIDE = 0.1;
/** A cone that narrows by less than this for every mm up is an upright wall, not quite straight only by rounding. */
const ROOF_CONE_TAPER = 0.01;

/** Whether these settings lay a roof that has its own number of pieces in every course of a cone. */
function takesRoofCone(s: SurfaceTextureSettings) {
  return s.pattern === "roof" && s.roofPerCourse && ROOF_CONE_KINDS.includes(s.roofType) && s.axis === "z";
}

/**
 * The cone a roof is laid round, outside and inside: every face's plane goes through one point of the axis, whether the
 * tip is there or cut off, and whether the cone is round or oval. A dome, a flared or a leaning cone and a tower of
 * several slopes have no such point, and neither has an upright wall: they keep the same number of pieces in every course.
 */
function fitRoofCone(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  const v = base.vertices, I = base.indices, eave = base.min[2], top = base.max[2];
  const normals = surfaceFaceNormals(base);
  const cosBottom = Math.cos((s.bottomFree * Math.PI) / 180), cosTop = Math.cos((s.topFree * Math.PI) / 180);
  const faces = [[], []] as { area: number; z: number; r: number; across: number; drop: number }[][];
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    if (!kept[a] || !kept[b] || !kept[c]) continue;
    const [nx, ny, nz] = [normals[t], normals[t + 1], normals[t + 2]];
    const across = Math.hypot(nx, ny);
    if (across < ROOF_LEVEL || (s.bottomFree > 0 && -nz >= cosBottom) || (s.topFree > 0 && nz >= cosTop)) continue;
    const middle = [0, 1, 2].map((k) => (v[a * 3 + k] + v[b * 3 + k] + v[c * 3 + k]) / 3);
    const inside = wallSide(middle, [nx, ny, nz], s, layout) < 0;
    if (inside ? !s.inside : !s.outside) continue;
    const [dx, dy] = [middle[0] - layout.center[0], middle[1] - layout.center[1]];
    faces[inside ? 1 : 0].push({ area: Math.hypot(...faceCross(v, a, b, c)) / 2, z: middle[2], r: Math.hypot(dx, dy), across, drop: nz === 0 ? Infinity : (dx * nx + dy * ny) / nz });
  }
  const [outside, inside] = faces.map((side): RoofConeSide | null => {
    // Where each face's plane meets the axis, the middle one by area.
    const sorted = side.map((f) => ({ ...f, tip: f.z + f.drop })).sort((p, q) => p.tip - q.tip);
    const area = sorted.reduce((sum, f) => sum + f.area, 0);
    let half = area / 2;
    const tip = sorted.find((f) => (half -= f.area) <= 0)?.tip ?? Infinity;
    if (!Number.isFinite(tip)) return null;
    const widest = Math.max(...[0], sorted.reduce((most, f) => Math.max(most, f.r), 0));
    // A plane that meets the axis `off` too high passes the cone by off times its slope.
    const on = sorted.filter((f) => Math.abs(f.tip - tip) * (f.r / Math.max(1e-9, Math.abs(tip - f.z))) <= ROOF_CONE_OFF * widest);
    const onArea = on.reduce((sum, f) => sum + f.area, 0);
    if (onArea < (1 - ROOF_CONE_OTHERS) * area) return null;
    const mean = (of: (f: (typeof on)[number]) => number) => on.reduce((sum, f) => sum + f.area * of(f), 0) / onArea;
    const slope = mean((f) => f.r) / mean((f) => tip - f.z);
    if (Math.abs(slope) < ROOF_CONE_TAPER) return null;
    const across = mean((f) => f.across);
    const cone = { radius: slope * (tip - eave), rise: -slope * across, across };
    // Too small for a single whole course: as before.
    for (let j = 0; j * s.spacing * across < top - eave; j += 1) if (roofConeCourse(s.roofType, s.spacing, s.roofWidth, cone, j)) return cone;
    return null;
  });
  if (outside || inside) layout.roofCone = { outside, inside };
}

/** A face seen along an axis, told apart from the others seen that way by where it lies along it (to a thousandth of a mm). */
function planeKey(at: number) {
  return Math.round(at * 1000);
}

/**
 * All round, the face a point lies on seen along an axis (see planeKey), `n` the share of its normal along it: a straight
 * face by where it lies, a leaning one (see LEANING_FLAT) by the side it faces alone - its points lie at many places
 * along the axis, and the head joints a border leaves as stubs are told by face (see brickJointsOff).
 */
function allRoundFace(at: number, n: number) {
  return Math.abs(n) >= STRAIGHT_FLAT ? planeKey(at) : n >= 0 ? LEANING_FACE : -LEANING_FACE;
}

/** The face key of a leaning face (see allRoundFace): beyond any place a straight face's key stands for. */
const LEANING_FACE = Number.MAX_SAFE_INTEGER;

/** Round the axis: 1 on a wall facing away from it, -1 on one facing it (a cup's inside). */
function wallSide(pos: number[], normal: number[], s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const [i1, i2] = acrossAxes(s.axis);
  return (pos[i1] - layout.center[0]) * normal[i1] + (pos[i2] - layout.center[1]) * normal[i2] >= 0 ? 1 : -1;
}

/**
 * Where a point lies in the bricks' plane, as surfaceTextureValueAt sees it: (u, v), the axis u runs along and the face
 * (see planeKey, wallSide) - all round in the projection its normal looks along most.
 */
function brickFrame(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const pos = [x, y, z], normal = [nx, ny, nz];
  const projection = s.projection === "auto" ? layout.projection : s.projection;
  if (projection === "cylinder") {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    if (layout.flatCaps && Math.abs(normal[ax]) > 0.8) return { u: pos[i1], v: pos[i2], axis: i1 + 3, face: planeKey(pos[ax]) };
    return { u: aroundAngle(layout, pos[i1], pos[i2]) * layout.radius, v: pos[ax], axis: -1, face: wallSide(pos, normal, s, layout) };
  }
  if (projection === "flat") {
    const [i1, i2] = acrossAxes(s.axis);
    return { u: pos[i1], v: pos[i2], axis: i1, face: planeKey(pos[AXIS_INDEX[s.axis]]) };
  }
  const k = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? 0 : Math.abs(ny) >= Math.abs(nz) ? 1 : 2;
  const face = allRoundFace(pos[k], normal[k] / (Math.hypot(nx, ny, nz) || 1));
  return k === 0 ? { u: y, v: z, axis: 1, face } : k === 1 ? { u: x, v: z, axis: 0, face } : { u: x, v: y, axis: 3, face };
}

/**
 * Bricks: the head joints a border would leave as stubs (reported in the Facebook group: short ticks along the top under
 * a roof, above the bottom and round windows). The courses are fitted from the body's bottom to its top (see
 * fitBrickCourses), but the pattern ends a border's width away from what stays smooth - the top and the bottom, a
 * window's lintel and sill, a picked face's edge (see weightsFor). A course the border cuts to less than BRICK_SLIVER of
 * its height there showed its head joints as ticks with no joint above them: those are not there, it stays a plain strip
 * beside the border, and the joint between the courses marks where the bricks end. Likewise a piece of a brick the border
 * leaves shorter than BRICK_SLIVER of the course's height (the ticks were the joints above and below it) keeps no head
 * joint towards the brick beside it, which runs on to the border; a longer piece stays as it is, as at a round top's rim.
 * Measured per head joint and per brick from the points the pattern reaches (`weights` of at least a half) and those it
 * does not; where it reaches all of them, nothing changes. Keys as headJointKey; `directions`: the normals the values are
 * taken with.
 */
function brickJointsOff(mesh: SurfaceMesh, weights: Float32Array | Float64Array, directions: Float64Array, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const v = mesh.vertices;
  const n = v.length / 3;
  /** Per head joint how far up the course the pattern reaches along it, and whether a border cuts it; per brick along it. */
  const joints = new Map<string, { cut: boolean; lo: number; hi: number; H: number }>();
  const bricks = new Map<string, { cut: boolean; lo: number; hi: number; brick: ReturnType<typeof brickAt>; frame: ReturnType<typeof brickFrame>; hw: number }>();
  const note = <T extends { cut: boolean; lo: number; hi: number }>(map: Map<string, T>, key: string, make: () => T, at: number, seen: boolean) => {
    let entry = map.get(key);
    if (!entry) map.set(key, (entry = make()));
    if (!seen) entry.cut = true;
    else {
      entry.lo = Math.min(entry.lo, at);
      entry.hi = Math.max(entry.hi, at);
    }
  };
  for (let i = 0; i < n; i += 1) {
    const frame = brickFrame(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], directions[i * 3], directions[i * 3 + 1], directions[i * 3 + 2], s, layout);
    const brick = brickAt(frame.u, frame.v, s, layout, frame.axis);
    const hw = brickJointHalf(s, layout, frame.axis);
    const seen = weights[i] >= 0.5;
    const up = clamp(frame.v, brick.cy - brick.hh, brick.cy + brick.hh);
    const make = () => ({ cut: false, lo: Infinity, hi: -Infinity, H: 2 * brick.hh });
    if (frame.u - (brick.cx - brick.hl) <= hw) note(joints, headJointKey(brick, false, frame.axis, frame.face), make, up, seen);
    if (brick.cx + brick.hl - frame.u <= hw) note(joints, headJointKey(brick, true, frame.axis, frame.face), make, up, seen);
    const along = clamp(frame.u, brick.cx - brick.hl, brick.cx + brick.hl);
    note(bricks, `${frame.axis}|${frame.face}|${brick.key}`, () => ({ cut: false, lo: Infinity, hi: -Infinity, brick, frame, hw }), along, seen);
  }
  const off = new Set<string>();
  joints.forEach((joint, key) => {
    if (joint.cut && joint.hi >= joint.lo && joint.hi - joint.lo < BRICK_SLIVER * joint.H) off.add(key);
  });
  bricks.forEach(({ cut, lo, hi, brick, frame, hw }) => {
    if (!cut || !(hi >= lo) || hi - lo >= BRICK_SLIVER * 2 * brick.hh) return;
    // The end the pattern reaches: the joint there goes, the brick beside running on into this piece.
    if (lo <= brick.cx - brick.hl + hw) off.add(headJointKey(brick, false, frame.axis, frame.face));
    else if (hi >= brick.cx + brick.hl - hw) off.add(headJointKey(brick, true, frame.axis, frame.face));
  });
  return off;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/**
 * Centre of a circle through weighted points (algebraic fit after Kasa), robust: points far off
 * the circle (a handle, a spout) lose their weight over three rounds - measured by the weighted
 * median of the deviation, at least 2 % of the radius, so a bulging or conical body (all points
 * deviate, but evenly) loses nothing. null when the points do not make a circle.
 */
function robustCircleCenter(x: number[], y: number[], w0: number[]): [number, number] | null {
  const m = x.length;
  let w = Float64Array.from(w0);
  let total = 0;
  for (let k = 0; k < m; k += 1) total += w0[k];
  let center: [number, number] | null = null;
  for (let iter = 0; iter < 3; iter += 1) {
    let W = 0, mx = 0, my = 0;
    for (let k = 0; k < m; k += 1) {
      W += w[k];
      mx += w[k] * x[k];
      my += w[k] * y[k];
    }
    if (!(W > 0.05 * total)) break;
    mx /= W;
    my /= W;
    // About the centroid the constant term drops out and a 2×2 system is left.
    let Sxx = 0, Sxy = 0, Syy = 0, Sxz = 0, Syz = 0;
    for (let k = 0; k < m; k += 1) {
      const dx = x[k] - mx, dy = y[k] - my, z = dx * dx + dy * dy;
      Sxx += w[k] * dx * dx;
      Sxy += w[k] * dx * dy;
      Syy += w[k] * dy * dy;
      Sxz += w[k] * dx * z;
      Syz += w[k] * dy * z;
    }
    const det = Sxx * Syy - Sxy * Sxy;
    if (!(det > 1e-9 * (Sxx + Syy) ** 2)) break;
    const D = (-Sxz * Syy + Syz * Sxy) / det;
    const E = (-Syz * Sxx + Sxz * Sxy) / det;
    const cx = mx - D / 2, cy = my - E / 2;
    center = [cx, cy];
    if (iter === 2) break;
    // Deviation from the circle per point; points far off fade out (Tukey).
    const r = new Float64Array(m);
    let R = 0;
    for (let k = 0; k < m; k += 1) {
      r[k] = Math.hypot(x[k] - cx, y[k] - cy);
      R += (w[k] / W) * r[k];
    }
    const order = Array.from({ length: m }, (_, k) => k).sort((a, b) => Math.abs(r[a] - R) - Math.abs(r[b] - R));
    let acc = 0, median = 0;
    for (const k of order) {
      acc += w[k];
      if (acc >= W / 2) {
        median = Math.abs(r[k] - R);
        break;
      }
    }
    const scale = 4.685 * Math.max(1.4826 * median, 0.02 * R);
    const next = new Float64Array(m);
    for (let k = 0; k < m; k += 1) {
      const e = Math.abs(r[k] - R) / scale;
      next[k] = e < 1 ? w0[k] * (1 - e * e) ** 2 : 0;
    }
    w = next;
  }
  return center;
}

/** Laid evenly round points on the surface (see SurfaceTextureLayout.sites): all but the contour lines, a land in space. */
function laidRoundSites(s: SurfaceTextureSettings) {
  return s.projection === "even" && s.pattern !== "topographic" && s.pattern !== "tufted";
}

/** A honeycomb's cells and bumps lie as evenly as they can, like staggered rows; cells and dents as they fall, by the seed. */
function evenStaggered(s: SurfaceTextureSettings) {
  return s.pattern === "honeycomb" || s.pattern === "bumps";
}

/** What the points of a pattern laid evenly depend on: while this stays, they stay (see evenSites). */
function evenSitesKey(s: SurfaceTextureSettings) {
  return JSON.stringify([evenStaggered(s) ? "staggered" : s.pattern, s.spacing, evenStaggered(s) ? 0 : s.seed]);
}

/**
 * The points a pattern laid evenly lies round: one for every cell of `spacing`, over the whole body - where the pattern
 * does not go (a top kept smooth, faces not picked) it is only not shown, so it does not shift when that changes.
 */
function evenSites(base: SurfaceBase, s: SurfaceTextureSettings): SurfaceSites {
  const staggered = evenStaggered(s);
  return surfaceSites(base, {
    area: s.spacing * s.spacing * (staggered ? SQRT3 / 2 : 1),
    seed: staggered ? 0 : s.seed,
    relax: staggered ? SITES_RELAX : 0,
    // A dent is looked for as far as the largest of them can be wide; the others to the next point.
    reach: s.pattern === "hammered" ? s.spacing * (HAMMER_SIZE + HAMMER_SIZE_WIDTH) * (1 + HAMMER_SIZE_SPREAD / 2) : s.spacing,
    neighbours: s.pattern === "hammered" ? 0 : SITES_NEIGHBOURS * s.spacing,
    maxSites: SITES_MAX,
  });
}

/**
 * Where the pattern goes on the body. Around a cylinder: u = arc length round on the radius of the
 * walls with the pattern, v = along the axis; spacing and groove count are rounded so the pattern
 * closes exactly at the seam.
 *
 * Axis: a circle fitted through the centroids of the side faces (weighted by area, outliers like
 * a handle faded out) - the middle of the box lay 11 mm off the axis on a cup with a handle.
 * Radius: area-weighted over the side faces that really get the pattern (outside or inside, not
 * bottom and top) - the mean over all points also counted inner walls, bottoms and densely
 * meshed roundings. `skipVertex`: points that stay smooth anyway and do not count.
 */
export function makeSurfaceTextureLayout(base: SurfaceBase, asked: SurfaceTextureSettings, skipVertex: Uint8Array | null = null, outline?: SurfaceOutline | null, sites: SurfaceSites | null = null): SurfaceTextureLayout {
  // Round a body (automatic or asked for): round a circle, or along an angular body's outline (see layout.outline) -
  // found here unless it comes along.
  let s = asked;
  let shape = asked.projection === "cylinder" ? (outline ?? null) : null;
  if (outline === undefined && (asked.projection === "auto" || asked.projection === "cylinder")) {
    const { round, domed } = roundBodyInfo(base, asked.axis);
    shape = round && s.pattern !== "tufted" ? null : cornered(surfaceTextureOutline(base, asked), round);
    if (asked.projection === "auto") s = { ...asked, projection: resolveAutoProjection(base, asked, round, domed, shape) };
    if (s.projection !== "cylinder") shape = null;
  }
  const [i1, i2] = acrossAxes(s.axis);
  const v = base.vertices;
  const I = base.indices;
  const n = v.length / 3;
  const kept = new Uint8Array(n);
  let anyKept = false;
  for (let i = 0; i < n; i += 1) {
    if (skipVertex && skipVertex[i]) continue;
    kept[i] = 1;
    anyKept = true;
  }
  if (!anyKept) kept.fill(1);
  let lo1 = Infinity, hi1 = -Infinity, lo2 = Infinity, hi2 = -Infinity;
  for (let i = 0; i < n; i += 1) {
    if (!kept[i]) continue;
    lo1 = Math.min(lo1, v[i * 3 + i1]);
    hi1 = Math.max(hi1, v[i * 3 + i1]);
    lo2 = Math.min(lo2, v[i * 3 + i2]);
    hi2 = Math.max(hi2, v[i * 3 + i2]);
  }
  // The middle of the box when nothing better is found (a single flat plate makes no circle).
  let c1 = (lo1 + hi1) / 2;
  let c2 = (lo2 + hi2) / 2;
  // Side faces: normal mostly across the axis, not bottom or top, all points kept.
  const cosBottom = Math.cos((s.bottomFree * Math.PI) / 180), cosTop = Math.cos((s.topFree * Math.PI) / 180);
  const sx: number[] = [], sy: number[] = [], sw: number[] = [], snx: number[] = [], sny: number[] = [];
  // Per side face from where to where along the axis it reaches, and whether it stands along it.
  const axial = AXIS_INDEX[s.axis], slow: number[] = [], shigh: number[] = [], supright: boolean[] = [];
  const baseNormals = surfaceFaceNormals(base);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (!kept[a] || !kept[b] || !kept[c]) continue;
    const [x, y, z] = faceCross(v, a, b, c);
    const l = Math.hypot(x, y, z);
    if (l === 0) continue;
    const fn = [baseNormals[t], baseNormals[t + 1], baseNormals[t + 2]];
    if ((s.bottomFree > 0 && -fn[2] >= cosBottom) || (s.topFree > 0 && fn[2] >= cosTop)) continue;
    const h = Math.hypot(fn[i1], fn[i2]);
    if (h < 0.5) continue;
    sx.push((v[a * 3 + i1] + v[b * 3 + i1] + v[c * 3 + i1]) / 3);
    sy.push((v[a * 3 + i2] + v[b * 3 + i2] + v[c * 3 + i2]) / 3);
    sw.push(l / 2);
    const along = [v[a * 3 + axial], v[b * 3 + axial], v[c * 3 + axial]];
    slow.push(Math.min(...along));
    shigh.push(Math.max(...along));
    supright.push(h > 0.99);
    snx.push(fn[i1] / h);
    sny.push(fn[i2] / h);
  }
  const fit = sx.length >= 3 ? robustCircleCenter(sx, sy, sw) : null;
  if (fit) [c1, c2] = fit;
  let areaSum = 0, rSum = 0, rMin = Infinity, rMax = 0;
  // From where to where along the axis the side with the pattern reaches: its upright faces, a chamfer or a cone where it has none.
  let sideFrom = Infinity, sideTo = -Infinity, upright = false;
  for (let k = 0; k < sx.length; k += 1) {
    const dx = sx[k] - c1, dy = sy[k] - c2;
    const rl = Math.hypot(dx, dy);
    if (rl < 1e-6) continue;
    const isInside = (snx[k] * dx + sny[k] * dy) / rl < -0.3;
    if (isInside ? !s.inside : !s.outside) continue;
    if (supright[k] && !upright) {
      upright = true;
      [sideFrom, sideTo] = [Infinity, -Infinity];
    }
    if (supright[k] || !upright) {
      sideFrom = Math.min(sideFrom, slow[k]);
      sideTo = Math.max(sideTo, shigh[k]);
    }
    areaSum += sw[k];
    rSum += sw[k] * rl;
    rMin = Math.min(rMin, rl);
    rMax = Math.max(rMax, rl);
  }
  let radius: number;
  if (areaSum > 0) radius = rSum / areaSum;
  else {
    // No side face gets the pattern: the mean over the points.
    let sum = 0, count = 0;
    for (let i = 0; i < n; i += 1) {
      if (!kept[i]) continue;
      const r = Math.hypot(v[i * 3 + i1] - c1, v[i * 3 + i2] - c2);
      if (r > 1e-6) {
        sum += r;
        count += 1;
      }
    }
    radius = count ? sum / count : 1;
    rMin = rMax = radius;
  }
  if (shape) {
    // Along the outline: its length is the circle's, the same spacing on every side.
    [c1, c2] = shape.center;
    radius = rMin = rMax = shape.loops[shape.main].length / (2 * Math.PI);
  }
  const layout: SurfaceTextureLayout = { projection: s.projection as SurfaceTextureLayout["projection"], period: s.spacing, cell: s.spacing, around: null, angle: s.angle, center: [c1, c2], radius, rMin, rMax, outline: shape };
  if (s.pattern === "image") layout.image = textureImage(s);
  if (s.pattern === "bricks") fitBrickCourses(base, s, kept, layout);
  if (s.pattern === "siding") {
    // The boards are counted along the axis round a body, upwards all round, and along the second axis seen flat.
    const rows = s.projection === "cylinder" ? AXIS_INDEX[s.axis] : s.projection === "allRound" ? 2 : acrossAxes(s.axis)[1];
    layout.sidingRows = { axis: rows, origin: base.min[rows] };
  }
  if (s.pattern === "knurl" && s.projection === "cylinder" && !madeBefore(s) && sideTo > sideFrom) {
    const bottom = base.min[AXIS_INDEX[s.axis]], size = base.max[AXIS_INDEX[s.axis]] - bottom;
    const [from, to] = s.axis === "z" ? [Math.max(sideFrom, bottom + (size * s.zoneFrom) / 100), Math.min(sideTo, bottom + (size * s.zoneTo) / 100)] : [sideFrom, sideTo];
    if (to > from) layout.knurlMiddle = (from + to) / 2;
  }
  if (s.pattern === "roof") {
    layout.roofEave = { z: base.min[2], y: base.min[1] };
    if (takesRoofCone(s) && s.projection === "cylinder") fitRoofCone(base, s, kept, layout);
  }
  if (tilePattern(s)) fitTiles(base, s, kept, layout);
  if (s.pattern === "timber") fitTimber(base, s, kept, layout);
  if (s.pattern === "stones") fitStones(base, s, kept, layout);
  if (s.pattern === "tufted") fitTufts(base, s, kept, layout);
  if (s.pattern === "wood" || s.pattern === "bark") {
    const cut = s.pattern === "wood" ? s.woodCut : "log";
    layout.wood = woodFrame(cut, AXIS_INDEX[s.axis], [c1, c2], base.min, base.max, s.ringWidth, s.pattern === "wood" ? s.woodKnots : 0, s.seed);
  }
  const tileHeight = () => (s.tileHeight > 0 ? s.tileHeight : layout.image ? (layout.cell * layout.image.height) / layout.image.width : layout.cell);
  // Laid evenly: the points the pattern lies round - found here unless they come along (the session keeps them).
  if (laidRoundSites(s)) {
    layout.sites = sites ?? evenSites(base, s);
    // The spacing as made: a cell's area is the surface's share of a point (a hexagon's is √3/2 of its spacing squared).
    layout.cell = Math.sqrt(layout.sites.area / (evenStaggered(s) ? SQRT3 / 2 : 1));
  }
  if (s.projection !== "cylinder") {
    layout.tileHeight = tileHeight();
    return layout;
  }
  const C = 2 * Math.PI * radius;
  if (striped(s)) {
    const cos = Math.abs(Math.cos((s.angle * Math.PI) / 180));
    if (cos > 0.05) {
      const k = Math.max(1, Math.round((C * cos) / s.spacing));
      layout.period = (C * cos) / k;
      layout.around = k;
    } else {
      // Almost level: after one round the groove must meet a groove, or a seam stays. The spacing
      // stays and the slant is adjusted a little (k = 0: level rings).
      const k = Math.round((C * cos) / s.spacing);
      layout.angle = ((s.angle < 0 ? -1 : 1) * (Math.acos(Math.min(1, (k * s.spacing) / C)) * 180)) / Math.PI;
    }
  } else if (s.pattern === "timber" && layout.timber) {
    // Fitted with the posts (see fitTimber): a whole number of fields round, as the bracing needs.
    layout.cell = layout.timber.around.cell;
    layout.around = layout.timber.around.count;
  } else if (s.pattern === "bricks") {
    // A whole number of the bond's repeats goes round, so the courses close at the seam.
    const repeat = BRICK_PERIOD[s.brickBond];
    const k = Math.max(1, Math.round(C / (repeat * s.spacing)));
    layout.cell = C / (repeat * k);
    layout.around = k;
  } else if (ROUND_PATTERNS.includes(s.pattern)) {
    // Weave: an even number of stakes, or two weavers "over" would meet at the seam; carbon: a whole number of its
    // repeats, or the twill's diagonal would break there.
    const repeat = s.pattern === "weave" ? 2 : s.pattern === "carbon" ? CARBON_FLOATS[s.carbonWeave][0] + CARBON_FLOATS[s.carbonWeave][1] : 1;
    const k = Math.max(repeat, repeat * Math.round(C / (repeat * s.spacing)));
    layout.cell = C / k;
    layout.around = k;
  }
  layout.tileHeight = tileHeight();
  return layout;
}

/**
 * Bricks: the courses fitted to the height the texture covers along their axis (round a cylinder its axis, flat the
 * second axis across it, all round z), so whole courses go from its bottom to its top - the course height rounded as the
 * spacing is round a cylinder. The height band counts when the courses run up z. Flat and all round, the bricks' length
 * is fitted the same way along every axis (round a cylinder: see makeSurfaceTextureLayout), so a box's side holds whole
 * bricks, not a sliver of one. A top or bottom gets bricks of its own (see SurfaceTextureLayout.capBricks), fitted to its
 * size the same way: with the sides' length and courses, its joints ran along its edges.
 *
 * At every edge a brick ends, its joint just beyond the edge, as at a wall's corner. A joint along the edge was cut in
 * there: next to a smooth face it ran out in a slope along the whole edge, next to a face with bricks it was a notch the
 * other face slid into (see edgeRounding), in splinters over its coarse brick faces.
 */
function fitBrickCourses(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  const along = s.projection === "cylinder" ? AXIS_INDEX[s.axis] : s.projection === "flat" ? acrossAxes(s.axis)[1] : 2;
  const v = base.vertices;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < kept.length; i += 1) {
    if (!kept[i]) continue;
    lo = Math.min(lo, v[i * 3 + along]);
    hi = Math.max(hi, v[i * 3 + along]);
  }
  if (along === 2 && Number.isFinite(lo)) {
    const zH = base.size[2] || 1;
    lo = Math.max(lo, base.min[2] + (s.zoneFrom / 100) * zH);
    hi = Math.min(hi, base.min[2] + (s.zoneTo / 100) * zH);
  }
  // Half a joint (see brickJointHalf), as the courses will come out about: how far beyond an edge a joint lies.
  const half = Math.min(s.brickJoint / 2, 0.45 * Math.min(s.brickHeight, BRICK_SHORTEST[s.brickBond] * s.spacing));
  const repeat = BRICK_PERIOD[s.brickBond] * s.spacing;
  /** Along axis k: where the kept points begin, widened by a joint's half at both ends; null without a width. */
  const range = (k: number) => {
    let from = Infinity, to = -Infinity;
    for (let i = 0; i < kept.length; i += 1) {
      if (!kept[i]) continue;
      from = Math.min(from, v[i * 3 + k]);
      to = Math.max(to, v[i * 3 + k]);
    }
    return to - from > 1e-6 ? { from: from - half, to: to + half } : null;
  };
  const bricksAlong = (r: { from: number; to: number }) => {
    const width = r.to - r.from;
    return { origin: r.from, cell: (width / Math.max(1, Math.round(width / repeat)) / repeat) * s.spacing };
  };
  if (s.projection !== "cylinder") {
    layout.brickAxes = [0, 1, 2].map((k) => {
      const r = range(k);
      return r ? bricksAlong(r) : { origin: 0, cell: s.spacing };
    });
  }
  if (!(hi - lo > 1e-6)) {
    layout.rowHeight = s.brickHeight;
    layout.rowOrigin = Number.isFinite(lo) ? lo : 0;
    layout.rows = 1;
    return;
  }
  lo -= half;
  hi += half;
  const rows = Math.max(1, Math.round((hi - lo) / s.brickHeight));
  layout.rows = rows;
  layout.rowHeight = (hi - lo) / rows;
  layout.rowOrigin = lo;
  if (s.projection !== "allRound" && s.projection !== "cylinder") return;
  // A top or bottom: seen along z all round, along the axis round a body.
  const [u, w] = acrossAxes(s.projection === "allRound" ? "z" : s.axis);
  const across = range(u), up = range(w);
  if (!across || !up) return;
  const courses = Math.max(1, Math.round((up.to - up.from) / s.brickHeight));
  layout.capBricks = { along: bricksAlong(across), rowHeight: (up.to - up.from) / courses, rowOrigin: up.from };
}

/**
 * Squares and triangles: their gap and where their grid begins (see SurfaceTextureLayout.tiles). Size and gap stay as
 * set, unlike a brick's, which is fitted to the edges: tiles are made to a size, often a printer's line width (3.2 mm
 * squares 3.2 mm apart are eight lines of a 0.4 mm nozzle). The grid is centred on what gets the pattern along every
 * axis - a square or an upward triangle in the middle of each side of a box, the tiles cut alike at both its edges, round
 * a body a square in front. With tileFromBottom the first row starts at the bottom of it instead: round a body along its
 * axis, all round up z (the bottom of the height band when that lies higher), flat along the second axis across. Round
 * a body a whole number goes round: the size stays and the gap is rounded, to no less than half of it - along the axis
 * as well, so every gap is the same. `kept`: the points that count.
 */
function fitTiles(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  const triangles = s.pattern === "triangles";
  let t = tilesOf(s);
  if (s.projection === "cylinder") {
    const C = 2 * Math.PI * layout.radius;
    const gapFor = (k: number) => (triangles ? (C / k - s.spacing) / SQRT3 : C / k - s.spacing);
    let k = Math.max(1, Math.round(C / t.period));
    if (k > 1 && gapFor(k) < s.tileGap / 2) k -= 1;
    // A checkerboard closes at the seam only with an even number round: the nearer even one whose gap still holds.
    // One round a thin body has no even one below it: it goes up to two where that still holds a gap, else it stays.
    if (!triangles && s.tileChecker > 0 && k % 2 === 1) {
      if (C / t.period > k && gapFor(k + 1) >= s.tileGap / 2) k += 1;
      else if (k > 1) k -= 1;
    }
    // A body too thin for a single tile and half a gap round it keeps the gap as set, with a seam.
    if (gapFor(k) >= s.tileGap / 2) {
      t = tilesOf(s, gapFor(k));
      layout.around = k;
      layout.cell = t.period;
    }
  }
  const v = base.vertices;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < kept.length; i += 1) {
    if (!kept[i]) continue;
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], v[i * 3 + k]);
      hi[k] = Math.max(hi[k], v[i * 3 + k]);
    }
  }
  // The height band up z, where it counts (not with picked faces, see weightsFor).
  if (!placePicked(s) && Number.isFinite(lo[2])) {
    const zH = base.size[2] || 1;
    lo[2] = Math.max(lo[2], base.min[2] + (s.zoneFrom / 100) * zH);
    hi[2] = Math.max(lo[2], Math.min(hi[2], base.min[2] + (s.zoneTo / 100) * zH));
  }
  const middle = (k: number) => (Number.isFinite(lo[k]) ? (lo[k] + hi[k]) / 2 : 0);
  // From the middle of a square or of an upward triangle's row to where the grid begins along a row, and across.
  const alongRow = triangles ? t.period / 2 : t.size / 2;
  const acrossRow = triangles ? t.rowHeight / 2 : t.size / 2;
  t.u = [0, 1, 2].map((k) => middle(k) - alongRow);
  t.v = [0, 1, 2].map((k) => middle(k) - acrossRow);
  if (s.tileFromBottom) {
    const up = s.projection === "cylinder" ? AXIS_INDEX[s.axis] : s.projection === "flat" ? acrossAxes(s.axis)[1] : 2;
    // An upward triangle's base lies half a gap above its lattice line.
    if (Number.isFinite(lo[up])) t.v[up] = lo[up] - (triangles ? t.gap / 2 : 0);
  }
  if (s.projection === "cylinder") {
    const [front] = TEXT_FRONT[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const [c1, c2] = layout.center;
    t.around = aroundAngle(layout, c1 + front[i1] * layout.radius, c2 + front[i2] * layout.radius) * layout.radius - alongRow;
  }
  layout.tiles = t;
}

/**
 * Per axis x, y, z: from where to where the `kept` points reach, z within the height band where it counts (no picked
 * faces). Half-timbering and stone walls stand out, and run out over the fade next to what stays smooth (see weightsFor):
 * the ranges end the fade and margin short of it - up the walls at a top and bottom kept smooth, the height band's
 * ends, and every edge where sharp edges stay smooth - so a sill, a plate and the stones there stay whole. At least
 * `least` short of it (see fitTimber).
 */
function keptRanges(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, least = 0): [number, number][] {
  const v = base.vertices;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < kept.length; i += 1) {
    if (!kept[i]) continue;
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], v[i * 3 + k]);
      hi[k] = Math.max(hi[k], v[i * 3 + k]);
    }
  }
  if (!placePicked(s) && Number.isFinite(lo[2])) {
    const zH = base.size[2] || 1;
    lo[2] = Math.max(lo[2], base.min[2] + (s.zoneFrom / 100) * zH);
    hi[2] = Math.max(lo[2], Math.min(hi[2], base.min[2] + (s.zoneTo / 100) * zH));
  }
  const reach = Math.max(s.fade + s.margin, least);
  const up = s.projection === "cylinder" ? AXIS_INDEX[s.axis] : s.projection === "flat" ? acrossAxes(s.axis)[1] : 2;
  const picked = placePicked(s);
  return [0, 1, 2].map((k) => {
    if (!Number.isFinite(lo[k])) return [0, 0] as [number, number];
    const below = s.keepEdges || (k === up && ((s.bottomFree > 0 && !picked) || s.zoneFrom > 0));
    const above = s.keepEdges || (k === up && ((s.topFree > 0 && !picked) || s.zoneTo < 100));
    const from = lo[k] + (below ? reach : 0), to = hi[k] - (above ? reach : 0);
    return (to > from ? [from, to] : [lo[k], hi[k]]) as [number, number];
  });
}

/** Lattices of one size that are cut together (see tuftCuts): one of them, and by number whether one is among them. */
type TuftGroup = { chart: number; has: Uint8Array };

/** Where SurfaceTextureLayout.tufts holds the lattice round the axis; before it those of `axis` 0 to 5 (see patternValue). */
const TUFT_ROUND = 6;

/** What tufting's lattices need besides where they lie: the buttons' image, and the plain frame's wall. */
function dressTufts(frames: TuftFrame[], s: SurfaceTextureSettings) {
  const image = s.tuftButton !== "none" && s.tuftButtonSurface === "image" ? textureImage({ ...s, imageTiling: "once" }) : null;
  if (image) {
    const a = (s.imageTurn * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), ratio = image.height / image.width;
    const grey = (tu: number, tv: number) => {
      // Turned round its middle, in the image's own proportions.
      const x = tu - 0.5, y = (tv - 0.5) * ratio;
      const value = sampleGreyImage(image, x * c + y * n + 0.5, (y * c - x * n) / ratio + 0.5, true);
      return s.imageInvert ? 1 - value : value;
    };
    for (const frame of frames) Object.assign(frame, { image: grey, imageRatio: ratio });
  }
  const wall = tuftWall(s);
  if (wall > 0) for (const frame of frames) frame.wall = wall;
}

/** Tufted evenly: the ball the kept faces are laid on (none for a body that is not like one), its middle on the axis. */
function fitTuftBall(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  layout.tuftBall = layout.tufts = undefined;
  const ax = AXIS_INDEX[s.axis], [i1, i2] = acrossAxes(s.axis);
  const v = base.vertices, I = base.indices;
  const [c1, c2] = layout.center;
  const triangles = new Float64Array(I.length * 3), faces = new Uint8Array(I.length / 3);
  let bottom = Infinity, top = -Infinity, far = 0;
  for (let k = 0; k < I.length; k += 1) {
    const i = I[k] * 3;
    triangles[k * 3] = v[i + i1] - c1;
    triangles[k * 3 + 1] = v[i + i2] - c2;
    triangles[k * 3 + 2] = v[i + ax];
  }
  for (let f = 0; f < faces.length; f += 1) {
    faces[f] = kept[I[f * 3]] && kept[I[f * 3 + 1]] && kept[I[f * 3 + 2]] ? 1 : 0;
    for (let k = f * 9; faces[f] && k < f * 9 + 9; k += 3) {
      far = Math.max(far, Math.hypot(triangles[k], triangles[k + 1]));
      bottom = Math.min(bottom, triangles[k + 2]);
      top = Math.max(top, triangles[k + 2]);
    }
  }
  if (!(top > bottom)) return;
  // The widest height; where it is as wide over a stretch, the middle of that.
  let lowest = Infinity, highest = -Infinity;
  for (let k = 0; k < triangles.length; k += 3) {
    if (!faces[Math.floor(k / 9)] || Math.hypot(triangles[k], triangles[k + 1]) < 0.998 * far) continue;
    lowest = Math.min(lowest, triangles[k + 2]);
    highest = Math.max(highest, triangles[k + 2]);
  }
  const [front] = TEXT_FRONT[s.axis];
  const short = s.fade + s.margin + tuftWall(s);
  const band = ax === 2 && !placePicked(s) && (s.zoneFrom > 0 || s.zoneTo < 100);
  const ball = tuftBall({ triangles, kept: faces, bottom, top, widest: (lowest + highest) / 2, low: band ? base.min[2] + (s.zoneFrom / 100) * base.size[2] : -Infinity, high: band ? base.min[2] + (s.zoneTo / 100) * base.size[2] : Infinity, front: Math.atan2(front[i2], front[i1]), shortTop: short, shortBottom: short }, tuftBallKind(s.tuftStyle), s.spacing);
  if (!ball) return;
  layout.tuftBall = ball;
  layout.tufts = tuftBallFrames(ball);
  layout.cell = ball.W;
  dressTufts(layout.tufts, s);
}

/** Tufted evenly: take a point, and the chart of the ball it lies in. */
function aimTuftBall(ball: TuftBall, pos: ArrayLike<number>, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const [i1, i2] = acrossAxes(s.axis);
  ball.aim(pos[i1] - layout.center[0], pos[i2] - layout.center[1], pos[AXIS_INDEX[s.axis]]);
  return ball.chart();
}

/** Whether a face is seen from behind in the plane (u, v) of `axis` (see patternValue), for a normal towards `normal` along the third axis, or away from the axis. */
function tuftMirrored(axis: number, normal: number, s: SurfaceTextureSettings) {
  // x and z seen along y turn the other way than y and z along x, and x and y along z; so does the way round y.
  const turned = axis < 0 || s.projection === "flat" || s.projection === "cylinder" || s.projection === "even" ? s.axis === "y" : axis === 0;
  return normal < 0 !== turned;
}

/** How wide the wall of the plain frame round tufting sunk into the body is, mm (0: it stands out and has none). */
function tuftWall(s: SurfaceTextureSettings) {
  return s.direction === "outward" ? 0 : Math.max(TUFT_FRAME_WALL, s.direction === "both" ? s.depth / 2 : s.depth);
}

/** A flat top or bottom by where it lies along the axis and the way it faces (see SurfaceTextureLayout.tuftCaps). */
function capKey(at: number, normal: number) {
  return `${normal < 0 ? "-" : "+"}${planeKey(at)}`;
}

/** A flat side of a body: its plane (the normal and how far along it), and how far inside its outline the place (u, v) of the plane it is seen in along axis k lies, mm. */
type TuftSide = { normal: [number, number, number]; at: number; edge: (k: number, u: number, v: number) => number };

/** Tufted all round: the outline of the flat side a point lies on, if its lattices have to know it, for what is asked about next. */
function aimTuftSides(x: number, y: number, z: number, nx: number, ny: number, nz: number, layout: SurfaceTextureLayout) {
  let best: TuftSide | null = null, least = 0.5;
  for (const side of layout.tuftSides!) {
    const [a, b, c] = side.normal;
    if (Math.abs(a * x + b * y + c * z - side.at) > 2e-3) continue;
    // On an edge, whose normal lies between: the side it leans to most.
    const along = a * nx + b * ny + c * nz;
    if (along > least) [best, least] = [side, along];
  }
  const side = best;
  for (const [k, chart] of [[0, 1], [1, 0], [2, 3]]) layout.tufts![chart].point.edge = side && Math.abs(side.normal[k]) > 0.1 ? (u, v) => side.edge(k, u, v) : null;
}

/** Tufted round the axis: what a lattice has to know of the point asked about next (see TuftPoint), at (a, b) across the axis and `h` along it. */
function aimTufts(axis: number, a: number, b: number, h: number, normal: number, layout: SurfaceTextureLayout) {
  const { point } = layout.tufts![axis];
  if (axis !== TUFT_ROUND) point.edge = layout.tuftCaps?.get(capKey(h, normal)) ?? null;
  else if (!layout.outline) point.squeeze = Math.hypot(a - layout.center[0], b - layout.center[1]) / (layout.radius || 1);
}

/** How far up the wall a height along the axis lies (see SurfaceTextureLayout.tuftUp). */
function tuftUpAt(h: number, layout: SurfaceTextureLayout) {
  const way = layout.tuftUp;
  if (!way) return h;
  const at = clamp((h - way.from) / way.step, 0, way.up.length - 1);
  const k = Math.min(way.up.length - 2, Math.floor(at));
  return way.up[k] + (at - k) * (way.up[k + 1] - way.up[k]);
}

/** With more flat sides than this a body is no longer seen side by side (see tuftSideEdges). */
const TUFT_SIDES_MOST = 48;

/** In as many strips along the axis a wall's slope is taken for tuftUp; a wall flatter than this (its normal's share across the axis) counts as this steep. */
const TUFT_UP_STRIPS = 256;
const TUFT_UP_LEAST = 0.15;

/** Round the axis: the way up the wall, or null where it stands upright all over (see SurfaceTextureLayout.tuftUp). */
function tuftWayUp(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  const ax = AXIS_INDEX[s.axis], [i1, i2] = acrossAxes(s.axis);
  const v = base.vertices, I = base.indices, normals = surfaceFaceNormals(base);
  const from = base.min[ax], step = (base.size[ax] || 1) / TUFT_UP_STRIPS;
  const sum = new Float64Array(TUFT_UP_STRIPS), weight = new Float64Array(TUFT_UP_STRIPS);
  // How far out the wall stands at most at the height between two strips.
  const wide = new Float64Array(TUFT_UP_STRIPS + 1);
  const [c1, c2] = layout.center;
  const widen = (a: number, b: number) => {
    const ha = v[a * 3 + ax], hb = v[b * 3 + ax];
    if (ha > hb) return;
    const first = clamp(Math.ceil((ha - from) / step - 1e-6), 0, TUFT_UP_STRIPS), last = clamp(Math.floor((hb - from) / step + 1e-6), 0, TUFT_UP_STRIPS);
    for (let k = first; k <= last; k += 1) {
      const t = hb > ha ? clamp((from + k * step - ha) / (hb - ha), 0, 1) : 0;
      const p = v[a * 3 + i1] + t * (v[b * 3 + i1] - v[a * 3 + i1]) - c1, q = v[a * 3 + i2] + t * (v[b * 3 + i2] - v[a * 3 + i2]) - c2;
      wide[k] = Math.max(wide[k], Math.sqrt(p * p + q * q));
    }
  };
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
    if (!kept[a] || !kept[b] || !kept[c]) continue;
    const across = Math.hypot(normals[t + i1], normals[t + i2]);
    if (across < TUFT_UP_LEAST / 2) continue;
    const middle = [0, 1, 2].map((k) => (v[a * 3 + k] + v[b * 3 + k] + v[c * 3 + k]) / 3);
    if (wallSide(middle, [normals[t], normals[t + 1], normals[t + 2]], s, layout) > 0 ? !s.outside : s.outside) continue;
    const lo = Math.min(v[a * 3 + ax], v[b * 3 + ax], v[c * 3 + ax]), hi = Math.max(v[a * 3 + ax], v[b * 3 + ax], v[c * 3 + ax]);
    const first = clamp(Math.floor((lo - from) / step), 0, TUFT_UP_STRIPS - 1), last = clamp(Math.ceil((hi - from) / step) - 1, first, TUFT_UP_STRIPS - 1);
    const share = Math.hypot(...faceCross(v, a, b, c)) / (last - first + 1);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      widen(p, q);
      widen(q, p);
    }
    for (let k = first; k <= last; k += 1) {
      sum[k] += share / Math.max(TUFT_UP_LEAST, across);
      weight[k] += share;
    }
  }
  const up = new Float64Array(TUFT_UP_STRIPS + 1);
  up[0] = from;
  let leans = false;
  for (let k = 0; k < TUFT_UP_STRIPS; k += 1) {
    const way = weight[k] > 0 ? sum[k] / weight[k] : 1;
    if (way > 1.01) leans = true;
    up[k + 1] = up[k] + way * step;
  }
  return leans ? { from, step, up, wide } : null;
}

/** How wide a body that narrows is for its mean width, by how far up its wall (see TuftFrame.narrow); null for one that stands upright. */
function tuftNarrow(layout: SurfaceTextureLayout) {
  const way = layout.tuftUp;
  if (!way || layout.outline) return null;
  return (v: number) => {
    let lo = 0, hi = way.up.length - 1;
    while (hi - lo > 1) {
      const middle = (lo + hi) >> 1;
      if (way.up[middle] <= v) lo = middle;
      else hi = middle;
    }
    const t = clamp((v - way.up[lo]) / (way.up[hi] - way.up[lo] || 1), 0, 1);
    return (way.wide[lo] + t * (way.wide[hi] - way.wide[lo])) / (layout.radius || 1);
  };
}

/**
 * Tufted: its lattice fitted to what gets it, per plane it is seen in and round the axis (see tuftFrame). It ends where
 * the slope or wall next to what stays smooth begins (see keptRanges), so the outermost cushions are whole too, with a
 * plain frame round them. A top or bottom round the axis is not fitted: a cushion in its middle, cut off by the rim.
 */
function fitTufts(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  if (s.projection === "even") {
    fitTuftBall(base, s, kept, layout);
    return;
  }
  // Sunk in, the plain frame's wall leans at 45 degrees: upright, the one at the top hung over the cushions like a ledge.
  const wall = tuftWall(s);
  const ranges = keptRanges(base, { ...s, margin: s.margin + wall }, kept);
  if (wall > 0 && !s.keepEdges) {
    // It runs along every edge, also those not kept smooth: two sides sunk in right up to their corner folded over there.
    const walled = keptRanges(base, { ...s, keepEdges: true, fade: 0, margin: wall }, kept);
    for (let k = 0; k < 3; k += 1) ranges[k] = [Math.max(ranges[k][0], walled[k][0]), Math.min(ranges[k][1], walled[k][1])];
  }
  const round = s.projection === "cylinder";
  const [i1, i2] = acrossAxes(s.axis);
  layout.tuftUp = round ? tuftWayUp(base, s, kept, layout) : null;
  const frames: TuftFrame[] = [];
  for (let axis = 0; axis < 6; axis += 1) {
    const u = axis % 3;
    const v = round || s.projection === "flat" ? (u === i1 ? i2 : i1) : axis < 3 ? 2 : 1;
    frames.push(round || u === v ? tuftFrame(s, null, null, [layout.center[0], layout.center[1]], null) : tuftFrame(s, ranges[u], ranges[v], [0, 0], null));
  }
  const [front] = TEXT_FRONT[s.axis];
  const [c1, c2] = layout.center;
  const length = 2 * Math.PI * layout.radius;
  const [low, high] = ranges[AXIS_INDEX[s.axis]];
  frames.push(tuftFrame(s, null, [tuftUpAt(low, layout), tuftUpAt(high, layout)], [0, 0], round ? { length, front: aroundAngle(layout, c1 + front[i1] * layout.radius, c2 + front[i2] * layout.radius) * layout.radius } : null));
  dressTufts(frames, s);
  if (wall > 0) for (const frame of frames) frame.wall = wall;
  frames[TUFT_ROUND].narrow = tuftNarrow(layout);
  layout.tufts = frames;
  if (round) {
    layout.around = frames[TUFT_ROUND].around;
    layout.cell = frames[TUFT_ROUND].W;
  }
}

/**
 * Half-timbering: its posts and storeys fitted as bricks' courses are (see fitBrickCourses). Along every axis whole fields
 * from edge to edge, a post's outer face on each edge - on a box a post on both sides of every corner, as on a house -
 * the width rounded to the nearest whole number of fields; up every axis whole storeys from the bottom edge, the sill on
 * the bottom edge and the plate on the top one. Round a body a whole number of fields goes round: an even number for
 * braces, which lean against each other in pairs there, four in turn for mixed (see timberStyle).
 *
 * Next to what stays smooth the frame ends at least a beam's wall short of it, even with no fade: a sill or plate whose
 * outer face lay on the rim of a top or bottom kept smooth stood up from the rim's points, which do not move, to
 * whichever points of the wall lay nearest - some a hundredth of a millimetre below, some half a millimetre - and its
 * top came out in a saw-tooth fringe all along the rim. A wall's width short of it, the beam ends in its own steep wall
 * there, cut straight along the rim as everywhere else in the frame.
 */
function fitTimber(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  const ranges = keptRanges(base, s, kept, Math.min(TIMBER_WALL, 0.1 * s.timberBeam));
  const t = timberOf(s);
  const half = s.timberBeam / 2;
  const fill = ([lo, hi]: [number, number], size: number) => {
    const span = hi - lo - 2 * half;
    if (!(span > 1e-6)) return { origin: (lo + hi) / 2, cell: size, count: 1 };
    const count = Math.max(1, Math.round(span / size));
    return { origin: lo + half, cell: span / count, count };
  };
  t.posts = ranges.map((range) => fill(range, s.spacing));
  t.storeys = ranges.map((range) => {
    const { origin, cell, count } = fill(range, s.timberHeight);
    return { origin, height: cell, count };
  });
  if (s.projection === "cylinder") {
    const C = 2 * Math.PI * layout.radius;
    const step = s.timberBracing === "mixed" ? 4 : s.timberBracing === "braces" ? 2 : 1;
    const count = Math.max(step, step * Math.round(C / (step * s.spacing)));
    t.around = { origin: 0, cell: C / count, count };
  }
  layout.timber = t;
}

/** Half-timbering as made, for the stats: the storeys up the walls and a panel's width (see SurfaceTextureStats.timber). */
function timberStats(s: SurfaceTextureSettings, t: SurfaceTimber) {
  const up = t.storeys[s.projection === "cylinder" ? AXIS_INDEX[s.axis] : s.projection === "flat" ? acrossAxes(s.axis)[1] : 2];
  const panel = s.projection === "cylinder" ? t.around.cell : t.posts[s.projection === "flat" ? acrossAxes(s.axis)[0] : 0].cell;
  return { storeys: up.count, height: up.height, panel };
}

/** A natural stone wall: per axis from where to where the faces reach that get it; its courses and stones are laid from that (see stoneWallFor). */
function fitStones(base: SurfaceBase, s: SurfaceTextureSettings, kept: Uint8Array, layout: SurfaceTextureLayout) {
  layout.stones = { ranges: keptRanges(base, s, kept), walls: new Map() };
}

/**
 * Whether a body is round about `axis` and whether either end along `axis` closes towards the axis in a curved dome
 * (sphere, half sphere, ellipsoid, paraboloid, capsule end) instead of ending in a flat face, an opening or a pointed
 * cone.
 *
 * Roundness: on side faces the normal points away from the fitted axis at every corner of the triangle (within 25
 * degrees on three quarters of the side area).
 * Dome: at the top and/or bottom end, faces pointing towards that end reach near the axis (ruling out tubes, rings and
 * tori), are mostly curved rather than a flat cap (ruling out cylinders, cups and filleted flat caps), and curve flatter
 * towards the axis than further out (ruling out pointed cones whose slope is constant).
 */
function roundBodyInfo(base: SurfaceBase, axis: SurfaceTextureAxis): { round: boolean; domed: boolean } {
  const layout = makeSurfaceTextureLayout(base, { ...SURFACE_TEXTURE_DEFAULTS, projection: "cylinder", axis, outside: true, inside: true }, null, null);
  const ax = AXIS_INDEX[axis];
  const [i1, i2] = acrossAxes(axis);
  const [c1, c2] = layout.center;
  const v = base.vertices, I = base.indices;
  const cosLimit = Math.cos((25 * Math.PI) / 180);
  let rMax = 0;
  for (let i = 0; i < v.length; i += 3) {
    const r = Math.hypot(v[i + i1] - c1, v[i + i2] - c2);
    if (r > rMax) rMax = r;
  }
  let side = 0, round = 0;
  const end = [
    { minAxisR: Infinity, capProj: 0, flatProj: 0, innerProj: 0, innerS: 0, outerProj: 0, outerS: 0 },
    { minAxisR: Infinity, capProj: 0, flatProj: 0, innerProj: 0, innerS: 0, outerProj: 0, outerS: 0 },
  ];
  const baseNormals = surfaceFaceNormals(base);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const [x, y, z] = faceCross(v, a, b, c);
    const l = Math.hypot(x, y, z);
    if (l === 0) continue;
    const n = [baseNormals[t], baseNormals[t + 1], baseNormals[t + 2]];
    const h = Math.hypot(n[i1], n[i2]);
    if (h >= 0.5) {
      side += l;
      let ok = true;
      for (let k = 0; k < 3 && ok; k += 1) {
        const p = I[t + k];
        const dx = v[p * 3 + i1] - c1, dy = v[p * 3 + i2] - c2;
        const r = Math.hypot(dx, dy);
        // A corner on the axis (a cone's tip) says nothing.
        if (r < 1e-6) continue;
        if (Math.abs(n[i1] * dx + n[i2] * dy) / (h * r) < cosLimit) ok = false;
      }
      if (ok) round += l;
    }
    const s = Math.abs(n[ax]);
    if (s > 0.15 && rMax > 1e-6) {
      const e = end[n[ax] > 0 ? 1 : 0];
      const proj = (l / 2) * s;
      e.capProj += proj;
      if (s > 0.995) e.flatProj += proj;
      if (s > 0.5) {
        const rMinTri = Math.min(
          Math.hypot(v[a * 3 + i1] - c1, v[a * 3 + i2] - c2),
          Math.hypot(v[b * 3 + i1] - c1, v[b * 3 + i2] - c2),
          Math.hypot(v[c * 3 + i1] - c1, v[c * 3 + i2] - c2),
        );
        if (rMinTri < e.minAxisR) e.minAxisR = rMinTri;
      }
      // Only curved faces (not flat caps) enter the inner/outer slope comparison, so a frustum or filleted flat cap
      // cannot imitate a dome.
      if (s <= 0.995) {
        const rCent = Math.hypot(
          (v[a * 3 + i1] + v[b * 3 + i1] + v[c * 3 + i1]) / 3 - c1,
          (v[a * 3 + i2] + v[b * 3 + i2] + v[c * 3 + i2]) / 3 - c2,
        );
        if (rCent < 0.45 * rMax) {
          e.innerProj += proj;
          e.innerS += proj * s;
        } else if (rCent > 0.6 * rMax) {
          e.outerProj += proj;
          e.outerS += proj * s;
        }
      }
    }
  }
  const isRound = side > 0 && round >= 0.75 * side;
  if (!isRound || rMax <= 1e-6) return { round: false, domed: false };
  const isDomeEnd = (e: (typeof end)[number]) => {
    if (e.capProj <= 0 || e.innerProj <= 0 || e.outerProj <= 0) return false;
    if (e.minAxisR > 0.15 * rMax) return false;
    if (e.flatProj > 0.4 * e.capProj) return false;
    const innerMean = e.innerS / e.innerProj;
    const outerMean = e.outerS / e.outerProj;
    return innerMean > 0.7 && innerMean - outerMean > 0.12;
  };
  return { round: true, domed: isDomeEnd(end[0]) || isDomeEnd(end[1]) };
}

/** Tufting with what only cushions round the axis can have: a height of their own, bent seams. */
function asksTuftsRound(s: SurfaceTextureSettings) {
  return s.pattern === "tufted" && (s.tuftHeight > 0 || s.tuftCurve > 0);
}
/** Left to the program a body is tufted evenly only where the largest cushion comes out at most this many times as wide as the smallest. */
const TUFT_BALL_UNEVEN = 1.75;

/**
 * Resolves `projection: "auto"` for one body and settings:
 * - round about the axis with a curved domed end and a direction-free pattern -> "even" (avoids a squeezed pole);
 * - round about the axis otherwise -> "cylinder";
 * - angular body standing along the axis with a wrapping pattern -> "cylinder";
 * - an oval or a low cone with a roof of its own number of pieces in every course -> "cylinder";
 * - everything else -> "allRound".
 */
function resolveAutoProjection(
  base: SurfaceBase,
  asked: SurfaceTextureSettings,
  round: boolean,
  domed: boolean,
  outline: SurfaceOutline | null,
): Exclude<SurfaceTextureProjection, "auto"> {
  if (round) return domed && surfaceTextureLiesEvenly(asked) && !asksTuftsRound(asked) ? "even" : "cylinder";
  return (outline && wrapsOutline(asked, outline)) || roofGoesRound(base, asked) ? "cylinder" : "allRound";
}

/**
 * Whether a roof goes round a body that does not count as round: a cone too oval for that or too low (its faces look up
 * more than aside), where all round has the joints run across each other or leaves them out. Not one of a few flat sides,
 * as a hexagonal tower's roof: each of them is a slope by itself.
 */
function roofGoesRound(base: SurfaceBase, s: SurfaceTextureSettings) {
  if (!takesRoofCone(s) || !makeSurfaceTextureLayout(base, { ...s, projection: "cylinder" }, null, null).roofCone) return false;
  const v = base.vertices, I = base.indices, normals = surfaceFaceNormals(base);
  const sides = new Map<string, number>();
  let area = 0;
  for (let t = 0; t < I.length; t += 3) {
    if (Math.hypot(normals[t], normals[t + 1]) < ROOF_LEVEL) continue;
    const size = Math.hypot(...faceCross(v, I[t], I[t + 1], I[t + 2]));
    const key = [0, 1, 2].map((k) => Math.round(normals[t + k] * 100)).join();
    sides.set(key, (sides.get(key) ?? 0) + size);
    area += size;
  }
  return Math.max(...sides.values()) < ROOF_CONE_SIDE * area;
}

/**
 * Whether a body is round about `axis`: on its side faces the normal points away from the fitted axis at every corner of
 * the triangle (a cylinder of 16 segments: 11 degrees off; an octagon 22, a hexagon 30, a cube's face 45 at its corners).
 * Round when that holds within 25 degrees on three quarters of the side area. A body without side faces (a plate lying
 * flat) is not round.
 */
export function isRoundBody(base: SurfaceBase, axis: SurfaceTextureAxis) {
  return roundBodyInfo(base, axis).round;
}

/** An angular body standing along the settings' axis (a box, a prism): its outline (see surfaceTextureOutline.ts), or null. */
export function surfaceTextureOutline(base: SurfaceBase, s: SurfaceTextureSettings) {
  const [i1, i2] = acrossAxes(s.axis);
  return prismOutline(base, AXIS_INDEX[s.axis], i1, i2, s.edgeAngle);
}

/**
 * A body as good as round but with sharp corners (an octagon): cushions bend round them along its outline - moved out from
 * the axis, as round a cylinder, each stood out at the corner in two flat faces. Without such corners it has no outline.
 */
function cornered(outline: SurfaceOutline | null, round: boolean) {
  return round && !outline?.corners.length ? null : outline;
}

/** Patterns laid round an angular body along its outline when the projection is automatic; the others go all round there. */
function wrapsOutline(s: SurfaceTextureSettings, outline: SurfaceOutline) {
  // Bricks are fitted to each face's edges (see fitBrickCourses) - where the sides face along x and y, as a box's do.
  // Any other side (a hexagon's slanted ones) saw them projected from aside, stretched, and their joints cut in teeth:
  // there they go round the outline. Bark and wood belong to a log or a board.
  // Squares and triangles likewise: each side of a box holds them in its own plane, as set.
  // Half-timbering and stone walls too: posts on both sides of a box's corners, stones that end at them.
  // Tufted cushions are fitted to each face as well, a plain frame round them where sharp edges stay smooth.
  if (s.pattern === "bricks" || s.pattern === "timber" || s.pattern === "stones" || s.pattern === "tufted" || tilePattern(s)) return !sidesAlongAxes(outline);
  return !stuckOn(s) && !["cracks", "grain", "wrinkle", "bark", "wood"].includes(s.pattern);
}

/** Whether every side of an outline runs along one of the two axes across (within about 2 degrees). */
function sidesAlongAxes(outline: SurfaceOutline) {
  return outline.loops.every(({ points }) => {
    const m = points.length / 2;
    for (let k = 0; k < m; k += 1) {
      const dx = points[((k + 1) % m) * 2] - points[k * 2], dy = points[((k + 1) % m) * 2 + 1] - points[k * 2 + 1];
      const l = Math.hypot(dx, dy);
      if (l > 1e-9 && Math.min(Math.abs(dx), Math.abs(dy)) > 0.035 * l) return false;
    }
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Refining for the pattern                                            */
/* ------------------------------------------------------------------ */

/**
 * All round: the input faces that look straight along an axis (|normal| within 2 degrees of it, like a box's sides),
 * by axis (0, 1, 2) - there the pattern is that axis' flat projection alone and can be cut like a flat one. 255 for the
 * rest and for faces that stay smooth; null when no face is straight. `within`: the least share of the normal along the
 * axis - a wall pattern takes faces leaning further too (see LEANING_FLAT).
 */
function straightFaces(base: SurfaceBase, smoothFace: Uint8Array, within = STRAIGHT_FLAT) {
  const I = base.indices;
  const normals = surfaceFaceNormals(base);
  const axisOf = new Uint8Array(I.length / 3).fill(255);
  let any = false;
  for (let t = 0; t < I.length; t += 3) {
    if (smoothFace[t / 3]) continue;
    for (let k = 0; k < 3; k += 1) {
      if (Math.abs(normals[t + k]) >= within) {
        axisOf[t / 3] = k;
        any = true;
      }
    }
  }
  return any ? axisOf : null;
}

/** The straight faces along axis `ax` (a cylinder's top and bottom), as straightFaces gives them; null when there is none. */
function capFaces(base: SurfaceBase, smoothFace: Uint8Array, ax: number) {
  const all = straightFaces(base, smoothFace);
  if (!all) return null;
  const caps = all.map((k) => (k === ax ? k : 255));
  return caps.includes(ax) ? caps : null;
}

/** Whether the pattern stands out of the body and so runs out right up to the edge (see RUN_OUT_STEPS); bumps are left off whole at a border instead. */
function standsOut(s: SurfaceTextureSettings) {
  return s.direction !== "inward" && s.pattern !== "bumps" && !stuckOn(s) && s.pattern !== "cracks";
}

/**
 * How far a pattern pressed in fades out next to what stays smooth where it ends at a border with a wall (see BORDER_WALL):
 * the fade, and with none at least BORDER_LEAST. At 0 the wall had no width: the pattern went to its full depth at
 * whichever points lay nearest the rim - a groove's end hung from the rim in fans, knurling's in splinters, a brick's
 * head joint at a box's bottom edge in needles. A pattern standing out runs out over the fade as it is (see RUN_OUT_STEPS).
 */
function borderFade(s: SurfaceTextureSettings) {
  return standsOut(s) && !endsInSlope(s) ? s.fade : Math.max(s.fade, BORDER_LEAST);
}

/** Whether the pattern goes on a place picked for it - faces, or a region drawn on one - which goes before what stays smooth. */
function placePicked(s: Pick<SurfaceTextureSettings, "faces" | "region">) {
  return s.faces.length > 0 || s.region !== null;
}

/** An image pressed on a single time (its tiles "once"): it goes where it is put, as a text does, and nowhere else. */
export function imageOnce(s: Pick<SurfaceTextureSettings, "pattern" | "imageTiling">) {
  return s.pattern === "image" && s.imageTiling === "once";
}

/** Stuck on at one place - a text, an image once: the surface round an anchor is rolled out, the pattern laid onto it. */
export function stuckOn(s: Pick<SurfaceTextureSettings, "pattern" | "imageTiling">) {
  return s.pattern === "text" || imageOnce(s);
}

/** How a stuck-on pattern is turned on the surface, degrees: a text by its own turn, an image by the image's. */
function stuckTurn(s: SurfaceTextureSettings) {
  return imageOnce(s) ? s.imageTurn : s.textTurn;
}

/** An image once: its width and height on the surface (mm), the height as the image's proportions ask unless set. */
function onceSize(s: SurfaceTextureSettings, image: GreyImage | null | undefined) {
  const width = s.spacing;
  const height = s.tileHeight > 0 ? s.tileHeight : image ? (width * image.height) / image.width : width;
  return { width, height };
}

/**
 * An image once that is cut along outlines (a drawing's, see SurfaceTextureOwnImage.outline): the rings in mm on the
 * plane of the surface, centred on the image's middle as a text's are, and null for an image that goes by its grey
 * values. Inverted, a ring round the image's box turns inside and outside over (even-odd).
 */
export function onceOutline(s: SurfaceTextureSettings, size: { width: number; height: number }): number[][] | null {
  if (!imageOnce(s) || s.image !== "own" || !s.imageOwn?.outline?.length) return null;
  const rings = s.imageOwn.outline.map((ring) => ring.map((value, k) => (value / SURFACE_IMAGE_OUTLINE_UNITS - 0.5) * (k % 2 === 0 ? size.width : size.height)));
  if (s.imageInvert) {
    const w = size.width / 2, h = size.height / 2;
    rings.push([-w, -h, w, -h, w, h, -w, h]);
  }
  return rings;
}

/**
 * An image once at the points of a mesh rolled out round its anchor: its grey value inside the image's box, 0 outside it
 * (the surface stays smooth there), and whether the point lies in the box.
 */
function onceValues(U: Float64Array, V: Float64Array, s: SurfaceTextureSettings, image: GreyImage, size: { width: number; height: number }) {
  const a = (s.imageTurn * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  const values = new Float32Array(U.length);
  const inside = new Uint8Array(U.length);
  for (let i = 0; i < U.length; i += 1) {
    if (!Number.isFinite(U[i])) continue;
    const x = U[i] * c + V[i] * sn, y = -U[i] * sn + V[i] * c;
    const tu = x / size.width + 0.5, tv = y / size.height + 0.5;
    if (tu < 0 || tu > 1 || tv < 0 || tv > 1) continue;
    inside[i] = 1;
    const grey = sampleGreyImage(image, tu, tv, true);
    values[i] = s.imageInvert ? 1 - grey : grey;
  }
  return { values, inside };
}

/**
 * Whether the image once changes by ONCE_JUMP along the edge from point a to point b of the rolled-out surface, seen
 * about every point of the image: a line drawn thinner than the edge crosses it with both ends on the ground.
 */
function onceJumpsAlong(U: Float64Array, V: Float64Array, a: number, b: number, from: number, s: SurfaceTextureSettings, image: GreyImage, size: { width: number; height: number }) {
  if (!Number.isFinite(U[a]) || !Number.isFinite(U[b])) return false;
  const du = U[b] - U[a], dv = V[b] - V[a];
  const steps = Math.min(32, Math.ceil(Math.hypot((du / size.width) * image.width, (dv / size.height) * image.height)));
  if (steps < 2) return false;
  const ang = (s.imageTurn * Math.PI) / 180, c = Math.cos(ang), sn = Math.sin(ang);
  for (let k = 1; k < steps; k += 1) {
    const u = U[a] + (du * k) / steps, v = V[a] + (dv * k) / steps;
    const x = u * c + v * sn, y = -u * sn + v * c;
    const tu = x / size.width + 0.5, tv = y / size.height + 0.5;
    if (tu < 0 || tu > 1 || tv < 0 || tv > 1) continue;
    const grey = sampleGreyImage(image, tu, tv, true);
    if (Math.abs((s.imageInvert ? 1 - grey : grey) - from) >= ONCE_JUMP) return true;
  }
  return false;
}

/**
 * Grooves and knurling cut in round a body (a cylinder, along an angular body's outline) end at a border with a short
 * wall too (see BORDER_WALL), as on the straight faces of a body all round: faded out over the fade, a V groove's end
 * was a ramp of two twisted halves, and came out as a crooked arrow. So does an image cut in: its dark places ran out
 * at the rim over the grid's triangles, in notches with teeth along their top. Honeycomb, cells and a weave pressed in
 * likewise (see WALLED_ROUND): their row of cells cut by a box's top rim faded out over the grid's triangles, in broken
 * pieces along the rim and round its rounded corners (Discussion #2281).
 */
function endsInWall(s: SurfaceTextureSettings) {
  return !standsOut(s) && s.projection === "cylinder" && (striped(s) || s.pattern === "image" || WALLED_ROUND.includes(s.pattern));
}

/**
 * A pattern standing out of a body, or centred: up to the edge it stops under a slope rising from it over the fade, as a
 * chamfer cuts a turned knurl. Its height eased down over the fade instead, each small triangle there leaned another way,
 * and the pattern ended in a frayed band.
 */
function endsInSlope(s: SurfaceTextureSettings) {
  return standsOut(s) && !s.easedRunOut && (!s.asIn1213 || slopedIn1213(s));
}

/**
 * Grooves, knurling, honeycomb and cells cut in round a body stop under the wall at their border (see endsInWall) as those
 * standing out stop under a slope: cut off by one flat wall, along the line where they meet it. Eased down to the wall's
 * foot instead, each small triangle of the wall leaned another way, and the border looked frayed (PR #2758).
 */
function endsUnderWall(s: SurfaceTextureSettings) {
  return !madeBefore(s) && endsInWall(s) && (s.pattern === "grooves" || s.pattern === "knurl" || s.pattern === "honeycomb" || s.pattern === "cells");
}

/** How far the surface may move where nearly flat points are merged away (see mergeNearlyFlat), mm - no printer shows it - and as a share of the depth at most. */
const NEARLY_FLAT: Record<SurfaceTextureDetail, number> = { coarse: 0.02, medium: 0.02, fine: 0.005 };
const NEARLY_FLAT_DEPTH = 0.05;

/** Grooves, knurling, honeycomb and cells cut along their lines: their faces are flat, and need no more points than that (see mergeNearlyFlat). */
function mergesNearlyFlat(s: SurfaceTextureSettings) {
  return !madeBefore(s) && s.projection === "cylinder" && (s.pattern === "grooves" || s.pattern === "knurl" || s.pattern === "honeycomb" || s.pattern === "cells");
}

/** From how far off the edge what a pattern stops under rises, and over how many mm: the slope (see endsInSlope), or the wall (see endsUnderWall). */
function slopeSpan(s: SurfaceTextureSettings) {
  const fade = borderFade(s);
  if (standsOut(s)) return { from: s.margin, over: fade };
  const over = Math.min(BORDER_WALL, fade);
  return { from: s.margin + fade - over, over };
}

/** Grooves, knurling and honeycomb as made in 1.213.0, cut along their lines (see stripesAreCut, cellsAreCut): under a slope then already (see cutUnderSlope). */
function slopedIn1213(s: SurfaceTextureSettings) {
  return s.asIn1213 && (((s.pattern === "grooves" || s.pattern === "knurl") && stripesAreCut(s)) || (s.pattern === "honeycomb" && cellsAreCut(s)));
}

/**
 * As FADE_BEYOND, for these meshes: their longest edge outside what stays smooth, where that is less. Finely cut ones have
 * thousands of points within 10 mm of a border, and following the distance out to all of them took longer than the rest.
 */
function longestIntoFade(v: ArrayLike<number>, indices: Uint32Array, w0: Uint8Array) {
  let longest = 0;
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      if (w0[a] || w0[b]) longest = Math.max(longest, (v[a * 3] - v[b * 3]) ** 2 + (v[a * 3 + 1] - v[b * 3 + 1]) ** 2 + (v[a * 3 + 2] - v[b * 3 + 2]) ** 2);
    }
  }
  return Math.min(FADE_BEYOND, Math.sqrt(longest) + 1e-3);
}

/** Cut at `levels` of `field` where `sliced` says so (see sliceByField), the triangles away from it passed by: a dense mesh is cut in a narrow band only. */
function sliceNear(mesh: SurfaceMesh, field: Float64Array, levels: number[], sliced: Uint8Array): SurfaceMesh {
  const I = mesh.indices;
  const near = new Uint8Array(mesh.vertices.length / 3);
  for (let t = 0; t < I.length; t += 1) if (sliced[(t - (t % 3)) / 3]) near[I[t]] = 1;
  // An edge that is cut has both its ends there.
  const takes = new Uint8Array(sliced.length);
  let taken = 0;
  for (let f = 0; f < takes.length; f += 1) if (sliced[f] || near[I[f * 3]] + near[I[f * 3 + 1]] + near[I[f * 3 + 2]] > 1) {
    takes[f] = 1;
    taken += 1;
  }
  const pick = (which: number, count: number) => {
    const faces = new Uint32Array(count), indices = new Uint32Array(count * 3), parents = new Uint32Array(count);
    let k = 0;
    for (let f = 0; f < takes.length; f += 1) {
      if (takes[f] !== which) continue;
      faces[k] = f;
      parents[k] = mesh.parents[f];
      indices[k * 3] = I[f * 3];
      indices[k * 3 + 1] = I[f * 3 + 1];
      indices[k * 3 + 2] = I[f * 3 + 2];
      k += 1;
    }
    return { faces, indices, parents };
  };
  const band = pick(1, taken), rest = pick(0, takes.length - taken);
  const cut = sliceByField({ vertices: mesh.vertices, indices: band.indices, parents: band.parents }, field, (i, j) => field[j] - field[i], 1e6, levels, Uint8Array.from(band.faces, (f) => sliced[f]));
  const indices = new Uint32Array(rest.indices.length + cut.indices.length), parents = new Uint32Array(rest.parents.length + cut.parents.length);
  indices.set(rest.indices);
  indices.set(cut.indices, rest.indices.length);
  parents.set(rest.parents);
  parents.set(cut.parents, rest.parents.length);
  return { vertices: cut.vertices, indices, parents };
}

/** A texture as it was made up to 1.217.0 or before (see SurfaceTextureSettings.asIn1217): what was so earlier was so then as well. */
function madeBefore(s: SurfaceTextureSettings) {
  return s.asIn1217 || asOnce(s) || s.knurlLines;
}

/** A texture as it was made up to 1.213.0, laid on again by itself (see surfaceTextureAsMade). */
function asOnce(s: SurfaceTextureSettings) {
  return s.asIn1213 || s.easedRunOut;
}

/**
 * Whether the inside faces of a hole stay smooth (see holeInsideFaces): under a pattern out of the body or centred, which
 * bulged into the hole there in small crumpled pieces. Not where they were asked for: faces picked, the inner walls, or
 * all round chosen as the placement (`asked`, not as "auto" decided it).
 */
function holesStaySmooth(s: SurfaceTextureSettings, asked: SurfaceTextureProjection) {
  return s.direction !== "inward" && !asOnce(s) && !s.inside && asked !== "allRound" && !placePicked(s) && !stuckOn(s) && s.pattern !== "cracks";
}

/** Triangles split where `pointOn` gives a point on an edge (its number, -1: none), the same for the edge either way round and from both its triangles (`f`). */
function splitTriangles(part: SurfaceMesh, pointOn: (i: number, j: number, f: number) => number) {
  const I = part.indices;
  const indices: number[] = [], parents: number[] = [];
  for (let f = 0; f < part.parents.length; f += 1) {
    const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2], parent = part.parents[f];
    const ab = pointOn(a, b, f), bc = pointOn(b, c, f), ca = pointOn(c, a, f);
    const count = (ab >= 0 ? 1 : 0) + (bc >= 0 ? 1 : 0) + (ca >= 0 ? 1 : 0);
    if (count === 0) indices.push(a, b, c);
    else if (count === 3) indices.push(ab, bc, ca, a, ab, ca, b, bc, ab, c, ca, bc);
    else {
      // Turned so that the only split edge is the first, or the only whole one the last.
      const k = count === 1 ? (ab >= 0 ? 0 : bc >= 0 ? 1 : 2) : ab < 0 ? 1 : bc < 0 ? 2 : 0;
      const p = k === 0 ? a : k === 1 ? b : c, q = k === 0 ? b : k === 1 ? c : a, r = k === 0 ? c : k === 1 ? a : b;
      const pq = k === 0 ? ab : k === 1 ? bc : ca, qr = k === 0 ? bc : k === 1 ? ca : ab;
      if (count === 1) indices.push(p, pq, r, pq, q, r);
      else indices.push(pq, q, qr, p, pq, qr, p, qr, r);
    }
    for (let k = 0; k <= count; k += 1) parents.push(parent);
  }
  return { indices, parents };
}

/** How far a pattern under that slope moves for a depth of 1; `room`: how high the slope is there, 0 to 1. */
function underSlope(value: number, room: number, s: SurfaceTextureSettings) {
  return s.direction !== "both" ? Math.min(value, room) : clamp(value - 0.5, -room / 2, room / 2);
}

/** Patterns cut along their joints round a body that end at a border with a wall when pressed in (see endsInWall). */
const WALLED_ROUND: readonly SurfaceTexturePattern[] = ["honeycomb", "cells", "weave"];

/** Grooves and knurling around a cylinder or flat are cut into strips along the grooves (see sliceStripes). */
function stripesAreCut(s: SurfaceTextureSettings) {
  return striped(s) && s.projection !== "allRound";
}

/**
 * What else shapes the pattern and so its refining: the cells' and the grain's seed, the image and its tiles, the carbon's
 * weave and crossing bands, the bricks' bond, joint and courses (not how unevenly they lie: that only moves their faces).
 */
function patternExtras(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (s.pattern === "cells" || s.pattern === "grain" || s.pattern === "wrinkle" || s.pattern === "hammered") return [s.seed];
  if (s.pattern === "topographic") return [s.seed, s.topoStyle];
  if (s.pattern === "knurl") return [layout.knurlMiddle ?? null];
  if (s.pattern === "bumps") return [s.bumpGrid];
  if (s.pattern === "carbon") return [s.carbonWeave, s.carbonCross];
  if (s.pattern === "siding") return [s.sidingLap, s.sidingGap, s.direction === "inward", layout.sidingRows ?? null];
  if (s.pattern === "bricks") return [s.brickBond, s.brickJoint, layout.rowHeight ?? s.brickHeight, layout.rowOrigin ?? 0, layout.brickAxes ?? null, layout.capBricks ?? null];
  if (tilePattern(s)) return [s.tileGap, s.tileFromBottom, s.pattern === "squares" ? s.tileChecker : 0, layout.tiles ?? null];
  if (s.pattern === "tufted") {
    // The mesh is cut along its seams and buttons, whose own shape it does not follow: what moves points alone is left out.
    return [s.tuftStyle, s.tuftHeight, s.tuftCurve, s.tuftPuff > 0, s.tuftSeam, s.tuftSeamWidth, s.tuftFolds > 0, s.tuftSurface, s.tuftSurfaceSize, s.tuftButton, s.tuftButtonSize, s.tuftButtonSurface, s.tuftButtonSurfaceSize, s.direction === "outward",
      layout.tufts?.map((f) => [f.W, f.H, f.u0, f.v0, f.rangeU, f.rangeV, f.wall]) ?? null, layout.tuftUp ? Array.from(layout.tuftUp.up) : null, s.fade, s.margin, s.keepEdges, layout.tuftSides?.length ?? 0, layout.tuftBall ? [layout.tuftBall.W, layout.tuftBall.count, layout.tuftBall.least, layout.tuftBall.uneven] : null];
  }
  if (s.pattern === "timber") return [s.timberHeight, s.timberBeam, s.timberRails, s.timberBracing, s.timberGrain, s.patternPart, layout.timber ?? null];
  if (s.pattern === "stones") return [s.seed, s.stoneVary, s.stoneRound, s.stoneJoint, layout.stones?.ranges ?? null];
  if (s.pattern === "roof") return [s.roofType, s.roofWidth, s.roofGap, s.seed, s.direction === "inward", layout.roofEave ?? null, layout.roofCone ?? null];
  if (s.pattern === "bark") return [s.barkType, s.seed, s.ringWidth];
  if (s.pattern === "wood") return [s.woodType, s.woodCut, s.ringWidth, s.woodKnots, s.woodWobble, s.seed];
  if (s.pattern === "image") return [s.image === "own" && s.imageOwn ? ownImageKey(s.imageOwn) : s.image, s.tileHeight, s.imageTurn, s.imageInvert, s.imageBlur, s.imageTiling];
  return null;
}

/** Edge length at which the pattern is cleanly resolved. */
function targetEdge(s: SurfaceTextureSettings) {
  // Honeycomb, cells and bumps that are cut (see sliceCells) get their detail from the cuts: the grid only has to follow
  // the body's roundness (a 1.2 mm chord on 30 mm radius: 0.006 mm). Bricks' faces are flat: their cuts are all they
  // need, and so are the faces of squares and triangles.
  if (cellsAreCut(s) || (sitesAreCut(s) && s.pattern !== "bumps")) return s.pattern === "bricks" || tilePattern(s) ? 10 : s.pattern === "timber" ? timberEdge(s) : s.spacing / 2.5;
  const steps = DETAIL_STEPS[s.detail];
  // Half-timbering not cut (all round, off the straight faces): its beams refined after (see refineFlanks).
  if (s.pattern === "timber") return Math.min(timberEdge(s), s.timberBeam);
  if (s.pattern === "tufted") return tuftEdge(s);
  // An image: about 14 points per tile and step of detail (its tile has 256 image points and more).
  if (s.pattern === "image") return Math.min(s.spacing, s.tileHeight > 0 ? s.tileHeight : s.spacing) / (steps * 14);
  // Squares and triangles not cut (all round, off the straight faces): half the narrower of tile and gap, their walls
  // refined after (see refineFlanks). Finer, the estimate of the budget counted a box's straight faces too, which are cut
  // and not refined, and called a box's top coarser than asked.
  if (tilePattern(s)) return Math.min(s.spacing, s.tileGap) / 2;
  // A roof: the narrower of a course and a piece, its butts and joints refined after (see refineFlanks).
  if (s.pattern === "roof") return Math.min(s.spacing, roofFit(s.roofType, s.spacing, s.roofWidth, null).W) / (1.5 * steps);
  const narrow = s.width < 0.35 && s.pattern !== "grain" && s.pattern !== "bricks" && s.pattern !== "bark" && s.pattern !== "wood" ? 0.65 : 1;
  // Knitting: a stitch has two loops of about a quarter of its width each; a rope's strands, the weave's rows and a carbon
  // band's edges are narrower than the spacing too (round the axis those are cut along, see carbonCuts).
  // Bark: its marks are a share of its size (a birch's lenticels are thin); wood: a ring (flanks refined after).
  // A stone wall: its faces' bulge and lumps a quarter of a stone at medium detail; the edges are refined and cut after
  // (see stoneCuts), finer, every grid triangle cost as many more there.
  // Hammered dents: their rims and the ridges between them run across the grid at every angle; at a third of a dent
  // across they ran over the grid's triangles in a zigzag that showed as teeth along every rim.
  // Wrinkle paint: a ridge's foot is `width` of the noise's cell wide and runs across the grid at every angle: five points
  // across it at medium detail, and no flanks refined after (see refineFlanks) - its ridges are flanks nearly everywhere,
  // and refining them spent the budget before a round body was done, its ridges there coming out in blocks.
  // Topographic: a line is a share of the spacing wide and runs across the grid at every angle: about four points
  // across it at medium detail, or it ran over the grid's triangles in steps.
  const size = s.pattern === "stones" ? s.spacing / 0.8 : s.pattern === "bricks" ? Math.min(s.spacing, s.brickHeight) : s.pattern === "bark" ? s.spacing / BARK_STARTS[s.barkType].detail : s.pattern === "wood" ? s.ringWidth : s.pattern === "grain" ? s.spacing / 2 : s.pattern === "wrinkle" ? s.spacing * clamp(s.width, 0.15, 1) : s.pattern === "knit" ? s.spacing / 2.2 : s.pattern === "rope" ? s.spacing / 1.5 : s.pattern === "weave" ? s.spacing / 2 : s.pattern === "hammered" ? s.spacing / 2.2 : s.pattern === "topographic" ? s.spacing * clamp(s.width, 0.15, 1) * 1.9 : s.pattern === "carbon" ? Math.min(s.spacing, s.carbonCross || s.spacing) * (s.projection === "cylinder" ? 2 : 0.5) : s.spacing;
  return (size / steps) * narrow;
}

/** The squares tufting's flat faces are cut into before they are refined are at most this large, mm (see squareStart). */
const SQUARE_START = 6;

/** The grid's finest edge for tufting, mm: no nozzle draws finer. */
const TUFT_MIN_EDGE = 0.12;

/** Edges this short, mm, are pulled together in tufting: the crossings of its cuts left splinters. */
const TUFT_SHORT_EDGE = 0.05;

/**
 * Tufting's triangles as they came out of its cuts put in order: the shortest edges pulled together - to the lower of their
 * two points, as a seam's floor and a button's foot are the lines to keep, the body's own edges staying as they are - and
 * the others turned to lie along the swell, not across it.
 */
function combTufts(flat: Float64Array, out: Float64Array, indices: Uint32Array) {
  const rank = new Float64Array(flat.length / 3);
  const normals = new Float64Array(flat.length);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t] * 3, indices[t + 1] * 3, indices[t + 2] * 3];
    const ux = flat[b] - flat[a], uy = flat[b + 1] - flat[a + 1], uz = flat[b + 2] - flat[a + 2], wx = flat[c] - flat[a], wy = flat[c + 1] - flat[a + 1], wz = flat[c + 2] - flat[a + 2];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-12) continue;
    for (const p of [a, b, c]) {
      // Two faces not in one plane: a point on the body's own edge.
      const known = normals[p] || normals[p + 1] || normals[p + 2];
      if (known && (normals[p] * n[0] + normals[p + 1] * n[1] + normals[p + 2] * n[2]) / l < 0.97) rank[p / 3] = RANK_FIXED;
      else if (!known) for (let k = 0; k < 3; k += 1) normals[p + k] = n[k] / l;
    }
  }
  for (let i = 0; i < rank.length; i += 1) {
    if (rank[i] !== RANK_FIXED) for (let k = i * 3; k < i * 3 + 3; k += 1) rank[i] -= (out[k] - flat[k]) * normals[k];
  }
  let next = indices;
  for (let pass = 0; pass < 2; pass += 1) {
    next = collapseShortEdges(out, next, TUFT_SHORT_EDGE, rank).indices;
    next = flipSmoother(flat, out, next);
  }
  return next;
}

/** Whether only tufting's buttons become the part of their own, not its cushions too. */
function buttonsApart(s: SurfaceTextureSettings) {
  return s.pattern === "tufted" && s.tuftButtonPart && s.tuftButton !== "none";
}

/**
 * Tufting's grid before its seams and buttons are refined and cut (see tuftCuts): a cushion is a smooth swell, 2.2 points
 * across it per step of detail; its folds are narrower, and what it is covered with asks for its own size.
 */
function tuftEdge(s: SurfaceTextureSettings) {
  const steps = DETAIL_STEPS[s.detail];
  const size = Math.min(...tuftAsked(s));
  let edge = Math.min(s.spacing, 1.5 * size) / (steps * (s.tuftFolds > 0 ? (s.tuftStyle === "puffer" ? 7 : 4) : 1.8));
  if (s.tuftSurface !== "smooth") edge = Math.min(edge, s.tuftSurfaceSize / (0.8 * steps));
  return Math.max(TUFT_MIN_EDGE, edge);
}

/** The grid takes at most this share of the budget once its buttons are refined, or they are refined less: the rest is for the cuts. */
const TUFT_GRID_SHARE = 0.72;

/** The grid on tufting's buttons, mm: as round as they are, and as fine as their own surface asks for. */
function tuftButtonEdge(s: SurfaceTextureSettings, radius: number) {
  const steps = DETAIL_STEPS[s.detail];
  const own = s.tuftButtonSurface === "smooth" ? Infinity : s.tuftButtonSurface === "image" ? radius / (3.2 * steps) : s.tuftButtonSurface === "holes" ? radius / (2.6 * steps) : s.tuftButtonSurfaceSize / (1.1 * steps);
  return Math.max(0.75 * TUFT_MIN_EDGE, Math.min(radius / (0.45 * steps), own));
}

/**
 * Half-timbering's grid before its beams are cut (see sliceTimber): as fine as the plaster's lumps (TIMBER_PLASTER_SIZE)
 * and the grain's coming and going need, 1.2 points a field's width per step of detail (2 mm for a 12 mm field) - finer,
 * every cut line through it cost as many triangles more; with neither (the grain off, the pattern as a part of its
 * own) as coarse as bricks', its faces flat.
 */
function timberEdge(s: SurfaceTextureSettings) {
  if (s.patternPart && !(s.timberGrain > 0)) return 10;
  return Math.min(s.spacing, s.timberHeight) / (0.6 * DETAIL_STEPS[s.detail]);
}

function cellsAreCut(s: SurfaceTextureSettings) {
  return CELL_PATTERNS.includes(s.pattern) && s.projection !== "allRound" && s.projection !== "even";
}

/**
 * The groove measure per point: across (as stripe() measures it) and along (turned by 90
 * degrees), with functions for the difference between two points that bring the angle round
 * back within half a turn first - so the difference holds across the seam too.
 */
function stripeFields(mesh: { vertices: Float64Array }, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const cyl = s.projection === "cylinder";
  const iv = cyl ? ax : i2;
  const a = (layout.angle * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const R = layout.radius;
  const [c1, c2] = layout.center;
  const v = mesh.vertices;
  const n0 = v.length / 3;
  // Siding's level boards are counted from the body's bottom (see SurfaceTextureLayout.sidingRows): the cuts as its value.
  // Knurling round a body from the middle of its side (see SurfaceTextureLayout.knurlMiddle).
  const v0 = s.pattern === "siding" && layout.sidingRows?.axis === iv ? layout.sidingRows.origin : s.pattern === "knurl" && cyl ? layout.knurlMiddle ?? 0 : 0;
  const U = new Float64Array(n0), V = new Float64Array(n0), cross = new Float64Array(n0), along = new Float64Array(n0);
  // Points on the axis have no angle: triangles at them are not cut.
  const pole = new Uint8Array(n0);
  for (let i = 0; i < n0; i += 1) {
    if (cyl && !layout.outline && Math.hypot(v[i * 3 + i2] - c2, v[i * 3 + i1] - c1) < 1e-6) pole[i] = 1;
    if (cyl) {
      U[i] = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]);
      V[i] = v[i * 3 + iv];
    } else [U[i], V[i]] = turnOnFace(v[i * 3 + i1], v[i * 3 + i2], s, layout);
    const u = cyl ? U[i] * R : U[i];
    cross[i] = u * ca - (V[i] - v0) * sa;
    along[i] = u * sa + (V[i] - (s.pattern === "knurl" ? v0 : 0)) * ca;
  }
  const du = (i: number, j: number) => {
    if (!cyl) return U[j] - U[i];
    let d = U[j] - U[i];
    if (d > Math.PI) d -= 2 * Math.PI;
    else if (d < -Math.PI) d += 2 * Math.PI;
    return d * R;
  };
  return {
    cross,
    along,
    pole,
    crossDiff: (i: number, j: number) => du(i, j) * ca - (V[j] - V[i]) * sa,
    alongDiff: (i: number, j: number) => du(i, j) * sa + (V[j] - V[i]) * ca,
  };
}

/**
 * Places on the profile, as t (0 in the middle of a groove or joint, 1 at its edge), where the
 * mesh needs a line of points for the profile to come out exactly: the V of "pointed" is straight
 * from its middle to its edge and "flat" only bends where its floor ends, so one or two lines
 * are exact; "round" gets `steps` lines per flank.
 */
function profileLevels(profile: SurfaceTextureProfile, steps: number) {
  if (profile === "pointed") return [1];
  if (profile === "flat") return [0.75, 1];
  const count = Math.max(1, Math.round(steps));
  // A half circle is steep at its edge: the levels lie closer there (equal steps of the angle).
  if (profile === "dome") return Array.from({ length: count }, (_, j) => Math.sin(((j + 1) / count) * (Math.PI / 2)));
  return Array.from({ length: count }, (_, j) => (j + 1) / count);
}

/**
 * Grooves: every triangle cut along the groove into thin strips whose borders lie on fixed places
 * of the groove profile (its middle, its edges and the places between, see profileLevels) - fine
 * across, along as coarse as the mesh. Triangles of faces that surely stay smooth (`smoothFace`)
 * stay whole.
 */
function sliceStripes(mesh: SurfaceMesh & { field?: Float64Array }, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, smoothFace: Uint8Array, first: SurfaceTextureLayout | null = null, withField = false) {
  const P = layout.period;
  const F = stripeFields(mesh, s, layout);
  const offsets = stripeOffsets(P, s, steps);
  const I = mesh.indices;
  const sliced = new Uint8Array(I.length / 3);
  for (let f = 0; f < sliced.length; f += 1) sliced[f] = smoothFace[mesh.parents[f]] || F.pole[I[f * 3]] || F.pole[I[f * 3 + 1]] || F.pole[I[f * 3 + 2]] ? 0 : 1;
  // Knurling's second family: two triangles over an edge along the first one's lines stay apart, or the quad's new
  // triangles reached across a line of the first family (its profile bent inside them: lumps in the diamonds).
  // Whether a point lies on such a line is taken from the first cut (`mesh.field`, see withField), not measured again:
  // round a cylinder a point cut on a facet lies on its chord, and measured again by its angle round the axis it lay off
  // its line - up to 0.06 mm on 20 facets 200 mm across - and a grid point closer to a line than the cut's snap (see
  // sliceByField) took the line's place without lying on it. With only exact edges kept, a planter came out with
  // crumpled diamonds here and there (Facebook group). Two points on lines are on the same one when they lie closer
  // together across than half the narrowest step between two lines.
  const A = first ? stripeFields(mesh, s, first) : null;
  let keep: ((p: number, q: number) => boolean) | null = null;
  if (A) {
    const level = mesh.field ?? A.cross;
    const snap = Math.min(SURFACE_MIN_EDGE, P / 4) + 1e-9;
    let gap = P - offsets[offsets.length - 1] + offsets[0];
    for (let k = 1; k < offsets.length; k += 1) gap = Math.min(gap, offsets[k] - offsets[k - 1]);
    const onLine = (p: number) => {
      const x = level[p] - P * Math.floor(level[p] / P);
      return offsets.some((o) => Math.abs(x - o) <= snap || Math.abs(x - o - P) <= snap || Math.abs(x - o + P) <= snap);
    };
    keep = (p, q) => {
      const d = Math.abs(A.crossDiff(p, q));
      return d < 1e-6 || (d < gap / 2 && onLine(p) && onLine(q));
    };
  }
  return sliceByField(mesh, F.cross, F.crossDiff, P, offsets, sliced, F.alongDiff, withField, keep);
}

/**
 * A pointed body round the axis (a cone) has the tip as a corner of every triangle of its side, and a triangle with a
 * corner on the axis has no place round it, so it is not cut: the whole side stayed smooth. Cut each of those sides
 * round the tip first: a small plain tip, and the rest like any other side. The ring lies at least the pattern's depth
 * (and 0.5 mm) off the axis, or a groove cut in near the tip met itself from the other side; on a very small cone it
 * lies half way down. Both triangles of a cut edge get the same point, so the body stays closed. Flat tops and bottoms
 * (a fan round a middle) are left as they are.
 */
function openTips(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, smoothFace: Uint8Array): SurfaceMesh {
  if (s.projection !== "cylinder" || layout.outline) return mesh;
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const [c1, c2] = layout.center;
  const ring = Math.max(s.depth, 0.5);
  const v = mesh.vertices, I = mesh.indices, T = I.length / 3;
  const onAxis = (p: number) => Math.hypot(v[p * 3 + i1] - c1, v[p * 3 + i2] - c2) < 1e-6;
  const verts = Array.from(v);
  const cuts = new Map<string, number>();
  const key = (p: number, q: number) => (p < q ? `${p}:${q}` : `${q}:${p}`);
  for (let f = 0; f < T; f += 1) {
    if (smoothFace[mesh.parents[f]]) continue;
    const corners = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
    const tips = corners.filter(onAxis);
    if (tips.length !== 1) continue;
    const n = faceCross(v, corners[0], corners[1], corners[2]);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l === 0 || Math.abs(n[ax]) / l > 0.99) continue;
    const tip = tips[0];
    for (const q of corners) {
      if (q === tip || cuts.has(key(tip, q))) continue;
      const out = Math.hypot(v[q * 3 + i1] - c1, v[q * 3 + i2] - c2);
      if (out < 1e-6) continue;
      const t = Math.min(0.5, ring / out);
      cuts.set(key(tip, q), verts.length / 3);
      for (let k = 0; k < 3; k += 1) verts.push(v[tip * 3 + k] + t * (v[q * 3 + k] - v[tip * 3 + k]));
    }
  }
  if (!cuts.size) return mesh;
  const out: number[] = [], parents: number[] = [];
  const put = (a: number, b: number, c: number, parent: number) => {
    out.push(a, b, c);
    parents.push(parent);
  };
  const d2 = (a: number, b: number) => (verts[a * 3] - verts[b * 3]) ** 2 + (verts[a * 3 + 1] - verts[b * 3 + 1]) ** 2 + (verts[a * 3 + 2] - verts[b * 3 + 2]) ** 2;
  for (let f = 0; f < T; f += 1) {
    const parent = mesh.parents[f];
    // The triangle's outline with the cut points in place, then ears off it at the cuts.
    const ring: number[] = [], added: boolean[] = [];
    for (let k = 0; k < 3; k += 1) {
      const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
      ring.push(p);
      added.push(false);
      const cut = cuts.get(key(p, q));
      if (cut !== undefined) {
        ring.push(cut);
        added.push(true);
      }
    }
    const count = ring.length - 3;
    if (count === 0) put(ring[0], ring[1], ring[2], parent);
    else if (count === 1) {
      const at = added.indexOf(true);
      const [a, x, b, c] = [0, 1, 2, 3].map((k) => ring[(at - 1 + k + 4) % 4]);
      put(c, a, x, parent);
      put(c, x, b, parent);
    } else if (count === 2) {
      // The corner between the two cuts lies alone on its side; the quad opposite over its shorter diagonal.
      const at = [0, 1, 2, 3, 4].find((k) => added[(k + 4) % 5] && added[(k + 1) % 5])!;
      const [r0, r1, r2, r3, r4] = [0, 1, 2, 3, 4].map((k) => ring[(at + k) % 5]);
      put(r0, r1, r4, parent);
      if (d2(r1, r3) <= d2(r2, r4)) {
        put(r1, r2, r3, parent);
        put(r1, r3, r4, parent);
      } else {
        put(r1, r2, r4, parent);
        put(r2, r3, r4, parent);
      }
    } else {
      const middle = verts.length / 3;
      for (let k = 0; k < 3; k += 1) verts.push((verts[I[f * 3] * 3 + k] + verts[I[f * 3 + 1] * 3 + k] + verts[I[f * 3 + 2] * 3 + k]) / 3);
      for (let k = 0; k < 6; k += 1) put(middle, ring[k], ring[(k + 1) % 6], parent);
    }
  }
  return { vertices: Float64Array.from(verts), indices: Uint32Array.from(out), parents: Uint32Array.from(parents), limited: Boolean(mesh.limited) };
}

/** A groove's places of the profile within a period P: its middle at P/2 (stripe: |x - floor(x) - 0.5|), edges at P/2 ± w P/2. */
function stripeOffsets(P: number, s: SurfaceTextureSettings, steps: number) {
  if (s.pattern === "siding") {
    // A board's places: where its joint ends, its face begins and its step down begins; the step ends at the period's start.
    const { wall, gap } = sidingBoard(P, s);
    return [0, gap, gap + wall, P - wall].filter((o, k, all) => o < P - 1e-9 * P && all.findIndex((known) => Math.abs(known - o) < 1e-9 * P) === k).sort((a, b) => a - b);
  }
  const w = clamp(s.width, 0.05, 1);
  const offsets: number[] = [];
  [0, ...profileLevels(s.profile, steps)].forEach((t) => {
    [P * (0.5 - (t * w) / 2), P * (0.5 + (t * w) / 2)].forEach((o) => {
      if (o >= 0 && o < P - 1e-9 * P && !offsets.some((known) => Math.abs(known - o) < 1e-9 * P)) offsets.push(o);
    });
  });
  return offsets.sort((a, b) => a - b);
}

/** Along an edge on a round top, the distance to the middle may stray from a straight line by this share of the spacing. */
const RING_STRAY = 0.01;
/** Within a triangle of a top following an outline, the distance to it may stray from a plane by this share of the spacing. */
const OUTLINE_STRAY = 0.05;

/**
 * Halve the triangles not in `skip` until the distance to the outline is about linear in each: it bends where the nearest
 * side changes (along the corners' bisectors), also inside a triangle whose corners all lie on the outline - a box's top of
 * two triangles has distance 0 at every corner. A triangle whose distance strays from a plane by more than `tolerance` at
 * its middle or the middles of its edges gets its longest edge halved, round by round.
 */
function refineOutlineDistance(mesh: SurfaceMesh, outline: SurfaceOutline, i1: number, i2: number, skip: Uint8Array, tolerance: number, maxTriangles: number): SurfaceMesh {
  let cur = mesh;
  const near = (x: number, y: number) => nearestOnOutline(outline, x, y).distance;
  for (let round = 0; round < 40 && !cur.limited; round += 1) {
    const v = cur.vertices, I = cur.indices;
    const known = new Float64Array(v.length / 3).fill(NaN);
    const at = (i: number) => (Number.isNaN(known[i]) ? (known[i] = near(v[i * 3 + i1], v[i * 3 + i2])) : known[i]);
    const marks = new EdgeTable(1024);
    for (let f = 0; f < I.length / 3; f += 1) {
      if (skip[cur.parents[f]]) continue;
      const c = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
      const x = c.map((i) => v[i * 3 + i1]), y = c.map((i) => v[i * 3 + i2]), d = c.map(at);
      let worst = Math.abs(near((x[0] + x[1] + x[2]) / 3, (y[0] + y[1] + y[2]) / 3) - (d[0] + d[1] + d[2]) / 3);
      let longest = -1, length = 0;
      for (let k = 0; k < 3; k += 1) {
        const j = (k + 1) % 3;
        worst = Math.max(worst, Math.abs(near((x[k] + x[j]) / 2, (y[k] + y[j]) / 2) - (d[k] + d[j]) / 2));
        const l = Math.hypot(x[j] - x[k], y[j] - y[k]);
        if (l > length) [length, longest] = [l, k];
      }
      if (worst > tolerance && length > tolerance) marks.set(c[longest], c[(longest + 1) % 3], 1);
    }
    if (!marks.size) break;
    const split = subdivide(cur, 0, maxTriangles, null, null, (_, a, b) => marks.has(a, b));
    if (split.indices.length === I.length) break;
    const before = cur;
    cur = { vertices: split.vertices, indices: split.indices, parents: Uint32Array.from(split.parents, (f) => before.parents[f]), limited: Boolean(before.limited || split.limited) };
  }
  return cur;
}

/**
 * Halve the triangles `inside` says until `field` (of the place across the axis) is about linear in each: a triangle whose
 * field strays from a plane by more than `tolerance` at its middle or the middles of its edges gets its longest edge
 * halved, round by round. A field that jumps by `wrap` (round the axis) is compared across the jump.
 */
function refineLinear(mesh: SurfaceMesh, field: (a: number, b: number) => number, wrap: number, i1: number, i2: number, inside: (f: number, corners: number[], m: SurfaceMesh) => boolean, tolerance: number, maxTriangles: number): SurfaceMesh {
  let cur = mesh;
  const diff = (from: number, to: number) => (wrap ? to - from - wrap * Math.round((to - from) / wrap) : to - from);
  for (let round = 0; round < 40 && !cur.limited; round += 1) {
    const v = cur.vertices, I = cur.indices;
    const known = new Float64Array(v.length / 3).fill(NaN);
    const at = (i: number) => (Number.isNaN(known[i]) ? (known[i] = field(v[i * 3 + i1], v[i * 3 + i2])) : known[i]);
    const marks = new EdgeTable(1024);
    for (let f = 0; f < I.length / 3; f += 1) {
      const c = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
      if (!inside(f, c, cur)) continue;
      const x = c.map((i) => v[i * 3 + i1]), y = c.map((i) => v[i * 3 + i2]), d = c.map(at);
      const d1 = diff(d[0], d[1]), d2 = diff(d[0], d[2]);
      let worst = Math.abs(diff(d[0], field((x[0] + x[1] + x[2]) / 3, (y[0] + y[1] + y[2]) / 3)) - (d1 + d2) / 3);
      let longest = -1, length = 0;
      for (let k = 0; k < 3; k += 1) {
        const j = (k + 1) % 3;
        worst = Math.max(worst, Math.abs(diff(d[k], field((x[k] + x[j]) / 2, (y[k] + y[j]) / 2)) - diff(d[k], d[j]) / 2));
        const l = Math.hypot(x[j] - x[k], y[j] - y[k]);
        if (l > length) [length, longest] = [l, k];
      }
      if (worst > tolerance && length > SURFACE_MIN_EDGE * 4) marks.set(c[longest], c[(longest + 1) % 3], 1);
    }
    if (!marks.size) break;
    const split = subdivide(cur, 0, maxTriangles, null, null, (_, a, b) => marks.has(a, b));
    if (split.indices.length === I.length) break;
    const before = cur;
    cur = { vertices: split.vertices, indices: split.indices, parents: Uint32Array.from(split.parents, (f) => before.parents[f]), limited: Boolean(before.limited || split.limited) };
  }
  return cur;
}

/**
 * Rings on a top or bottom (see ringValue) cut along their lines, at `m P + offset`: the grooves' places of the profile
 * (as sliceStripes), the joints between rings of rope. Round a circle the field is the distance to the middle, which is
 * not linear along an edge - a chord across the middle has the same distance at both ends - so edges where it strays from
 * a straight line by more than RING_STRAY of P are halved first (only on the faces cut: not `skip`). Following an outline
 * it is the distance to the outline, linear but for edges reaching from one side's nearest to another's: those are halved.
 * The cuts are straight chords between the edges. With `band` (from - to of the field) only triangles reaching into it
 * are cut; `scale` (the spacing's stead for the tolerance and the shaping, when P is no spacing) - see beadCuts.
 */
function sliceRings(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, P: number, offsets: number[], skip: Uint8Array, maxTriangles: number, band: [number, number] | null = null, scale = P): SurfaceMesh {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const [c1, c2] = layout.center;
  const outline = layout.outline ?? null;
  const tolerance = RING_STRAY * scale;
  // Long strips across the top (as CAD gives it) made into well-shaped triangles about a spacing long first.
  const free = Uint8Array.from(skip, (k) => (k ? 0 : 1));
  const shaped = !band && hasNeedles(mesh, free) ? refinePlanar(mesh, free, scale, maxTriangles) : mesh;
  const n0 = shaped.vertices.length / 3;
  const onFace = new Uint8Array(n0);
  for (let f = 0; f < shaped.indices.length / 3; f += 1) {
    if (skip[shaped.parents[f]]) continue;
    for (let k = 0; k < 3; k += 1) onFace[shaped.indices[f * 3 + k]] = 1;
  }
  // New points come from edges halved here, so they lie on such faces too.
  const strays = (verts: ArrayLike<number>, a: number, b: number) => {
    if ((a < n0 && !onFace[a]) || (b < n0 && !onFace[b]) || Math.abs(verts[a * 3 + ax] - verts[b * 3 + ax]) > 1e-6) return false;
    const pu = verts[a * 3 + i1] - c1, pv = verts[a * 3 + i2] - c2;
    const du = verts[b * 3 + i1] - verts[a * 3 + i1], dv = verts[b * 3 + i2] - verts[a * 3 + i2];
    const l2 = du * du + dv * dv;
    if (l2 === 0) return false;
    // The place nearest the middle is where the distance strays most.
    const t = clamp(-(pu * du + pv * dv) / l2, 0, 1);
    const ra = Math.hypot(pu, pv), rb = Math.hypot(pu + du, pv + dv);
    return ra + t * (rb - ra) - Math.hypot(pu + t * du, pv + t * dv) > tolerance;
  };
  let fine: SurfaceMesh;
  if (outline) fine = refineOutlineDistance(shaped, outline, i1, i2, skip, OUTLINE_STRAY * scale, maxTriangles);
  else {
    const split = subdivide(shaped, tolerance, maxTriangles, null, null, strays);
    fine = { vertices: split.vertices, indices: split.indices, parents: Uint32Array.from(split.parents, (f) => shaped.parents[f]), limited: Boolean(shaped.limited || split.limited) };
  }
  const v = fine.vertices;
  const r = new Float64Array(v.length / 3);
  for (let i = 0; i < r.length; i += 1) r[i] = outline ? nearestOnOutline(outline, v[i * 3 + i1], v[i * 3 + i2]).distance : Math.hypot(v[i * 3 + i1] - c1, v[i * 3 + i2] - c2);
  const I = fine.indices;
  const sliced = Uint8Array.from({ length: I.length / 3 }, (_, f) => {
    if (skip[fine.parents[f]]) return 0;
    if (!band) return 1;
    const a = r[I[f * 3]], b = r[I[f * 3 + 1]], c = r[I[f * 3 + 2]];
    return Math.max(a, b, c) >= band[0] && Math.min(a, b, c) <= band[1] ? 1 : 0;
  });
  const cut = sliceByField(fine, r, (i, j) => r[j] - r[i], P, offsets, sliced);
  return { ...cut, limited: Boolean(fine.limited || cut.indices.length / 3 > maxTriangles) };
}

/**
 * Knurling is the higher of two groove families, so after both are cut into strips the surface
 * still folds where the two are equally deep - along lines through every diamond. Cut there too:
 * then the pattern is linear in every triangle and a pointed profile comes out exact. The field
 * is the difference of the two values in mm across (value × half the groove width).
 */
function sliceKnurlCrease(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, smoothFace: Uint8Array) {
  const A = stripeFields(mesh, s, layout);
  const B = stripeFields(mesh, s, { ...layout, angle: -layout.angle });
  const n = mesh.vertices.length / 3;
  const halfWidth = (layout.period * s.width) / 2;
  const value = (cross: number) => {
    const x = cross / layout.period;
    return surfaceFalloff(Math.abs(x - Math.floor(x) - 0.5) / (s.width / 2), s.profile);
  };
  const h = new Float64Array(n);
  for (let i = 0; i < n; i += 1) h[i] = (value(A.cross[i]) - value(B.cross[i])) * halfWidth;
  const I = mesh.indices;
  const sliced = new Uint8Array(I.length / 3);
  for (let f = 0; f < sliced.length; f += 1) sliced[f] = smoothFace[mesh.parents[f]] || A.pole[I[f * 3]] || A.pole[I[f * 3 + 1]] || A.pole[I[f * 3 + 2]] ? 0 : 1;
  return sliceByField(mesh, h, (i, j) => h[j] - h[i], 1e6, [0], sliced);
}

/** Cuts closer than this (mm) to a point fall onto it. */
const SNAP = 0.05;
/** The same for a bump's rim, which has to stay round (short edges there are pulled together afterwards). */
const RIM_SNAP = 0.004;
/**
 * A point this close to its bump's circle (mm, either side) is a rim point itself: the edges at it are not cut again.
 * Cut 0.02 mm beside a grid point 0.005 mm outside, the sliver between them counted as inside on both sides of the
 * point - the rim touched itself there, and the bump kept its cut grid.
 */
const RIM_NEAR = 1.5 * RIM_SNAP;

/** Bumps: points on a rim per radius, and rings inwards (fewer for a cone and a flat top, see sliceBumps). */
const BUMP_RIM_STEPS: Record<SurfaceTextureDetail, number> = { coarse: 1.6, medium: 2, fine: 3 };
/** Points on a bump's outer ring at most (the rim keeps all of its own). */
const BUMP_RING_POINTS: Record<SurfaceTextureDetail, number> = { coarse: 20, medium: 32, fine: 48 };
const BUMP_RINGS: Record<SurfaceTextureDetail, number> = { coarse: 3, medium: 5, fine: 8 };

/** Whether cutting this many honeycomb cells, cells or bumps goes far beyond the budget (see CELL_COST). */
function tooManyCells(s: SurfaceTextureSettings, cells: number, maxTriangles: number) {
  return cells * (CELL_COST[s.pattern] ?? 0) > CELL_CUT_LIMIT * maxTriangles;
}

/**
 * What one side of a body may add in triangles when its sides are cut one after the other (see sliceCells): its part of
 * the budget by its area, so like sides come out alike however many were cut before. `room` is what bumps plan with.
 */
type CutShare = { grow: number; room: number };

/** The area of the faces sliceCells would cut. `skipBase` as there. */
function cutArea(mesh: SurfaceMesh, s: SurfaceTextureSettings, skipBase: Uint8Array) {
  const ax = AXIS_INDEX[s.axis];
  let area = 0;
  for (let f = 0; f < mesh.indices.length / 3; f += 1) {
    if (skipBase[mesh.parents[f]]) continue;
    const n = faceCross(mesh.vertices, mesh.indices[f * 3], mesh.indices[f * 3 + 1], mesh.indices[f * 3 + 2]);
    const l = Math.hypot(n[0], n[1], n[2]);
    if (!(s.projection === "cylinder" && Math.abs(n[ax]) > 0.8 * l)) area += l / 2;
  }
  return area;
}

/** Whether this area holds far more cells than the budget (see tooManyCells). */
function tooFineToCut(area: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number) {
  const cellArea = layout.cell * layout.cell * (s.pattern === "cells" || (s.pattern === "bumps" && s.bumpGrid === "straight") ? 1 : SQRT3 / 2);
  return tooManyCells(s, area / cellArea, maxTriangles);
}

/**
 * Honeycomb, cells and bumps: cut instead of refining evenly - otherwise the triangles lie at any slant to
 * the joint and their edges look jagged (flat shaded in a slicer even more). Bumps: after the cell
 * borders (step 1 below), straight spokes through every bump's middle - there they meet, so the tip
 * of a cone or a ball is a point of the mesh - and rings at the profile levels, each point exactly on
 * its circle. Then every bump is a fan of facets round its middle, as round as its spokes. In a cell the distance
 * to the joint is the smallest of a few distances that are linear in the unrolled surface (one per
 * side of a hexagon; for cells, one per neighbour cell: the border halfway to its point). So, in three steps:
 * 1. Cut at the cell borders (between two cell middles, the middle of the joint). Then every
 *    triangle lies in one cell.
 * 2. Cut at the corner lines, where next to the joint the nearest side changes. Then the
 *    distance is linear in every triangle.
 * 3. Cut at the profile levels (see profileLevels; a round profile gets `steps` of them, fewer
 *    down to 2 when the triangles would not fit `maxTriangles` - counted before cutting, since
 *    the cut is the dear part). Every flank gets rows of points exactly on its contour lines.
 * `skipBase`: input triangles that surely stay smooth. Parents point at the input mesh.
 * `share`: one of several sides, and whether to cut them at all was decided for all of them together.
 */
function sliceCells(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, maxTriangles: number, skipBase: Uint8Array, share: CutShare | null = null): { mesh: SurfaceMesh; reduced: boolean; fixed?: Float32Array | null } {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const cyl = s.projection === "cylinder";
  const R = layout.radius, [c1, c2] = layout.center;
  const period = cyl ? 2 * Math.PI * R : 0;
  const cell = layout.cell;
  const hw = (cell / 2) * clamp(s.width, 0.02, 1);
  // Cells (Voronoi): the joint lies on the borders between irregular cell points instead of a hexagon's sides.
  const voronoi = s.pattern === "cells";
  // The same grid as the values (see cellEdge): a top of a body the cells run round takes them from there too, and the
  // half of it left of the middle (u below 0) lay in other cells than its cuts.
  const around = layout.around;
  // Per point ten numbers: distance to the joint, cell key, nearest side (honeycomb: 0 to 5; cells: the key of the cell
  // behind it), cell middle u and v, the point's own u, v and whether it lies on the axis (1), and - cells - the point of
  // the cell behind the nearest border, u and v.
  const REC = 10;
  const describe = (u: number, v: number, rec: Float64Array, o: number) => {
    if (voronoi) {
      const { n, k1 } = cellSites(u, v, cell, around, s.seed);
      const sx = CELL_PTS[k1 * 2], sy = CELL_PTS[k1 * 2 + 1];
      let best = Infinity, kb = 0;
      for (let k = 0; k < n; k += 1) {
        if (k === k1) continue;
        const d = (CELL_D[k] - CELL_D[k1]) / (2 * (Math.hypot(CELL_PTS[k * 2] - sx, CELL_PTS[k * 2 + 1] - sy) || 1));
        if (d < best) {
          best = d;
          kb = k;
        }
      }
      rec[o] = best;
      rec[o + 1] = CELL_KEY[k1];
      rec[o + 2] = CELL_KEY[kb];
      rec[o + 3] = sx;
      rec[o + 4] = sy;
      rec[o + 8] = CELL_PTS[kb * 2];
      rec[o + 9] = CELL_PTS[kb * 2 + 1];
      return;
    }
    if (s.pattern === "bumps" && s.bumpGrid === "straight") {
      // Straight rows: square cells, the border the nearer of their sides (bumps need no more of a cell than that).
      const c = bumpSite(u, v, cell, "straight");
      rec[o] = cell / 2 - Math.max(Math.abs(u - c.x), Math.abs(v - c.y));
      rec[o + 1] = c.key;
      rec[o + 2] = 0;
      rec[o + 3] = c.x;
      rec[o + 4] = c.y;
      return;
    }
    const c = hexSite(u, v, cell);
    let lo = Infinity, kb = 0;
    for (let k = 0; k < 6; k += 1) {
      const d = cell / 2 - HEX_NORMALS[k * 2] * (u - c.x) - HEX_NORMALS[k * 2 + 1] * (v - c.y);
      if (d < lo) {
        lo = d;
        kb = k;
      }
    }
    rec[o] = lo;
    rec[o + 1] = c.key;
    rec[o + 2] = kb;
    rec[o + 3] = c.x;
    rec[o + 4] = c.y;
  };
  // Distance to the joint at (x, y) over a border of the cell with middle (sx, sy): its side k (honeycomb), or the border
  // towards the cell point (bx, by) (cells).
  const g = (sx: number, sy: number, k: number, bx: number, by: number, x: number, y: number) =>
    voronoi ? bisectorDistance(sx, sy, bx, by, x, y) : cell / 2 - HEX_NORMALS[k * 2] * (x - sx) - HEX_NORMALS[k * 2 + 1] * (y - sy);
  const uvOf = (verts: ArrayLike<number>, i: number): [number, number, boolean] => {
    const pos = [verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]];
    if (!cyl) return [...turnOnFace(pos[i1], pos[i2], s, layout), false];
    const r = Math.hypot(pos[i1] - c1, pos[i2] - c2);
    return [aroundAngle(layout, pos[i1], pos[i2]) * R, pos[ax], !layout.outline && r < 1e-6];
  };
  const unwrap = (u: number, ref: number) => (period ? u + Math.round((ref - u) / period) * period : u);
  // Not cut: faces that surely stay smooth, triangles at the axis and - around a cylinder - top and bottom.
  const skipOf = (verts: Float64Array, rec: Float64Array, I: Uint32Array, parents: Uint32Array) => {
    const T = I.length / 3;
    const skip = new Uint8Array(T);
    for (let f = 0; f < T; f += 1) {
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      if (skipBase[parents[f]]) {
        skip[f] = 1;
        continue;
      }
      if (cyl && (rec[a * REC + 7] || rec[b * REC + 7] || rec[c * REC + 7])) {
        skip[f] = 1;
        continue;
      }
      const fn = faceCross(verts, a, b, c);
      const l = Math.hypot(fn[0], fn[1], fn[2]);
      if (l === 0 || (cyl && Math.abs(fn[ax]) / l > 0.8)) skip[f] = 1;
    }
    return skip;
  };
  const recordsOf = (v: Float64Array) => {
    const n = v.length / 3;
    const rec = new Float64Array(n * REC);
    for (let i = 0; i < n; i += 1) {
      const [u, w, pole] = uvOf(v, i);
      describe(u, w, rec, i * REC);
      rec[i * REC + 5] = u;
      rec[i * REC + 6] = w;
      rec[i * REC + 7] = pole ? 1 : 0;
    }
    return rec;
  };
  type CutAt = (rec: Float64Array, a: number, b: number, ua: number, va: number, ub: number, vb: number, shift: number) => number;
  type Meet = (rec: Float64Array, A: number, B: number, C: number) => [number, number, number] | null;
  // Cut edges where `cutT` gives a share t (0 to 1, else -1) - once per edge, the same for both triangles - then lay every
  // triangle anew (one, two or three cuts). `shift`: how far b lies off its own record in the unrolled surface (across the
  // seam). With three cuts the middle point goes where `meet` puts it (shares of the corners), else into the middle of the cuts.
  const split = (cur: SurfaceMesh, cutT: CutAt, meet: Meet | null = null, snap = SNAP): SurfaceMesh => {
    const v = cur.vertices, I = cur.indices, T = I.length / 3;
    const rec = recordsOf(v);
    const skip = skipOf(v, rec, I, cur.parents);
    const verts = Array.from(v);
    const cuts = new EdgeTable(T * 2);
    const cutOn = (p: number, q: number) => {
      const a = Math.min(p, q), b = Math.max(p, q);
      if (cuts.has(a, b)) return;
      const ua = rec[a * REC + 5], va = rec[a * REC + 6];
      const ub0 = rec[b * REC + 5], vb = rec[b * REC + 6];
      const ub = unwrap(ub0, ua);
      const t = cutT(rec, a, b, ua, va, ub, vb, ub - ub0);
      let id = -1;
      // Closer than `snap` (mm) to an end: the end counts as on the line - no slivers, no short edges.
      const len = Math.hypot(v[a * 3] - v[b * 3], v[a * 3 + 1] - v[b * 3 + 1], v[a * 3 + 2] - v[b * 3 + 2]);
      if (t >= 0 && t * len > snap && (1 - t) * len > snap) {
        id = verts.length / 3;
        verts.push(v[a * 3] + t * (v[b * 3] - v[a * 3]), v[a * 3 + 1] + t * (v[b * 3 + 1] - v[a * 3 + 1]), v[a * 3 + 2] + t * (v[b * 3 + 2] - v[a * 3 + 2]));
      }
      cuts.set(a, b, id);
    };
    for (let f = 0; f < T; f += 1) {
      if (skip[f]) continue;
      for (let k = 0; k < 3; k += 1) cutOn(I[f * 3 + k], I[f * 3 + ((k + 1) % 3)]);
    }
    const known = (p: number, q: number) => cuts.get(p, q);
    const out: number[] = [], outParents: number[] = [];
    const put = (a: number, b: number, c: number, parent: number) => {
      out.push(a, b, c);
      outParents.push(parent);
    };
    const d2 = (a: number, b: number) => (verts[a * 3] - verts[b * 3]) ** 2 + (verts[a * 3 + 1] - verts[b * 3 + 1]) ** 2 + (verts[a * 3 + 2] - verts[b * 3 + 2]) ** 2;
    for (let f = 0; f < T; f += 1) {
      const A = I[f * 3], B = I[f * 3 + 1], C = I[f * 3 + 2], parent = cur.parents[f];
      const X = known(A, B), Y = known(B, C), Z = known(C, A);
      const n = (X >= 0 ? 1 : 0) + (Y >= 0 ? 1 : 0) + (Z >= 0 ? 1 : 0);
      if (n === 0) put(A, B, C, parent);
      else if (n === 1) {
        // A fan from the corner opposite the cut edge.
        if (X >= 0) {
          put(C, A, X, parent);
          put(C, X, B, parent);
        } else if (Y >= 0) {
          put(A, B, Y, parent);
          put(A, Y, C, parent);
        } else {
          put(B, C, Z, parent);
          put(B, Z, A, parent);
        }
      } else if (n === 2) {
        // The corner between the two cuts lies alone on its side; the quad opposite over its shorter diagonal.
        const [r0, r1, r2, r3, r4] = Y < 0 ? [A, X, B, C, Z] : Z < 0 ? [B, Y, C, A, X] : [C, Z, A, B, Y];
        put(r0, r1, r4, parent);
        if (d2(r1, r3) <= d2(r2, r4)) {
          put(r1, r2, r3, parent);
          put(r1, r3, r4, parent);
        } else {
          put(r1, r2, r4, parent);
          put(r2, r3, r4, parent);
        }
      } else {
        // Three sides cut in one triangle: a point in the middle of the three cuts, fanned all round.
        const G = verts.length / 3;
        const w = meet ? meet(rec, A, B, C) : null;
        if (w) for (let k = 0; k < 3; k += 1) verts.push(w[0] * v[A * 3 + k] + w[1] * v[B * 3 + k] + w[2] * v[C * 3 + k]);
        else verts.push((verts[X * 3] + verts[Y * 3] + verts[Z * 3]) / 3, (verts[X * 3 + 1] + verts[Y * 3 + 1] + verts[Z * 3 + 1]) / 3, (verts[X * 3 + 2] + verts[Y * 3 + 2] + verts[Z * 3 + 2]) / 3);
        const ring = [A, X, B, Y, C, Z];
        for (let k = 0; k < 6; k += 1) put(G, ring[k], ring[(k + 1) % 6], parent);
      }
    }
    return { vertices: Float64Array.from(verts), indices: Uint32Array.from(out), parents: Uint32Array.from(outParents), limited: Boolean(mesh.limited) };
  };
  // Far more cells than the budget holds are not cut at all, as with tiles: the grid stays as it is, coarse.
  if (!share && tooFineToCut(cutArea(mesh, s, skipBase), s, layout, maxTriangles)) return { mesh: { ...mesh, limited: true }, reduced: true, fixed: null };
  // 1. Cell borders: the cut lies on the line halfway between the two cell middles. Twice: an edge across two borders
  // (near a corner of three cells) was cut at the wrong one in the first round; its pieces then lie right.
  const border: CutAt = (rec, a, b, ua, va, ub, vb, shift) => {
    const oa = a * REC, ob = b * REC;
    if (rec[oa + 1] === rec[ob + 1]) return -1;
    // An edge only reaches over a border when both ends together are not further from it than it is long.
    if (rec[oa] + rec[ob] > Math.hypot(ub - ua, vb - va) * 1.001 + 1e-9) return -1;
    const Ax = rec[oa + 3], Ay = rec[oa + 4], Bx = rec[ob + 3] + shift, By = rec[ob + 4];
    const fa = (ua - Bx) ** 2 + (va - By) ** 2 - (ua - Ax) ** 2 - (va - Ay) ** 2;
    const fb = (ub - Bx) ** 2 + (vb - By) ** 2 - (ub - Ax) ** 2 - (vb - Ay) ** 2;
    const t = fa / (fa - fb);
    return t > 0.02 && t < 0.98 ? t : -1;
  };
  // Three cells in one triangle: the middle point on their common corner (circumcentre of the cell middles), when it lies inside.
  const triple: Meet = (rec, A, B, C) => {
    const oa = A * REC, ob = B * REC, oc = C * REC;
    if (rec[oa + 1] === rec[ob + 1] || rec[ob + 1] === rec[oc + 1] || rec[oa + 1] === rec[oc + 1]) return null;
    const ua = rec[oa + 5], va = rec[oa + 6], ub0 = rec[ob + 5], vb = rec[ob + 6], uc0 = rec[oc + 5], vc = rec[oc + 6];
    const ub = unwrap(ub0, ua), uc = unwrap(uc0, ua);
    const px = rec[oa + 3], py = rec[oa + 4], qx = rec[ob + 3] + ub - ub0, qy = rec[ob + 4], rx = rec[oc + 3] + uc - uc0, ry = rec[oc + 4];
    const D = 2 * (px * (qy - ry) + qx * (ry - py) + rx * (py - qy));
    if (Math.abs(D) < 1e-12) return null;
    const P2 = px * px + py * py, Q2 = qx * qx + qy * qy, R2 = rx * rx + ry * ry;
    const ox = (P2 * (qy - ry) + Q2 * (ry - py) + R2 * (py - qy)) / D;
    const oy = (P2 * (rx - qx) + Q2 * (px - rx) + R2 * (qx - px)) / D;
    const det = (vb - vc) * (ua - uc) + (uc - ub) * (va - vc);
    if (Math.abs(det) < 1e-12) return null;
    const wa = ((vb - vc) * (ox - uc) + (uc - ub) * (oy - vc)) / det;
    const wb = ((vc - va) * (ox - uc) + (ua - uc) * (oy - vc)) / det;
    const wc = 1 - wa - wb;
    return wa > 0.01 && wb > 0.01 && wc > 0.01 ? [wa, wb, wc] : null;
  };
  // Bumps after the borders. Every bump is cut out along its rim - each point exactly on the circle - and its inside laid
  // anew: rings round a point in its middle at the levels of the profile, joined in even strips. The triangles that were
  // inside only tell where on the body a new point lies. So the tip of a cone or a ball is a point of the mesh, and no
  // sliver of the grid runs over the steep rim of a half ball. The new points carry their value (the rim 0, the middle 1).
  function sliceBumps(start: SurfaceMesh): { mesh: SurfaceMesh; reduced: boolean; fixed: Float32Array | null } {
    const own = new Float64Array(REC);
    const middleOf = (rec: Float64Array, a: number, b: number, ua: number, va: number, ub: number, vb: number): [number, number] => {
      if (rec[a * REC + 1] === rec[b * REC + 1]) return [rec[a * REC + 3], rec[a * REC + 4]];
      describe((ua + ub) / 2, (va + vb) / 2, own, 0);
      return [own[3], own[4]];
    };
    // The rim: where an edge crosses the circle, exactly (not where the distance would cross it in a straight line). An
    // edge running through the circle with both ends outside is cut in the middle of its chord first, in a pass of its
    // own; its halves then cross once each. (Both in one pass, a triangle could be cut on all three sides, and its middle
    // point would land off the circle.)
    const rim = (chords: boolean): CutAt => (rec, a, b, ua, va, ub, vb) => {
      const [cx, cy] = middleOf(rec, a, b, ua, va, ub, vb);
      const px = ua - cx, py = va - cy, dx = ub - ua, dy = vb - va;
      const fa = px * px + py * py - hw * hw, fb = (px + dx) ** 2 + (py + dy) ** 2 - hw * hw;
      const offA = Math.hypot(px, py) - hw, offB = Math.hypot(px + dx, py + dy) - hw;
      const A = dx * dx + dy * dy, B = 2 * (px * dx + py * dy);
      const disc = B * B - 4 * A * fa;
      if (Math.abs(offA) < RIM_NEAR || Math.abs(offB) < RIM_NEAR) {
        // From a rim point to one outside, an edge almost along the rim may dip in and leave the circle again further on
        // (a cylinder's facet edge 0.014 mm inside a bump's rim): it is cut there too, or the sliver between it and the
        // rim is left out and the bump touches itself at the rim point - and keeps its grid (issue #1030).
        if (chords || !(A > 0) || disc <= 0 || Math.abs(offA) < RIM_NEAR === Math.abs(offB) < RIM_NEAR) return -1;
        if (Math.max(offA, offB) <= RIM_NEAR) return -1;
        const root = Math.sqrt(disc);
        const t1 = (-B - root) / (2 * A), t2 = (-B + root) / (2 * A);
        // The crossing away from the rim point, far enough from it not to be the same one.
        const t = Math.abs(offA) < RIM_NEAR ? t2 : t1;
        const from = Math.abs(offA) < RIM_NEAR ? 0 : 1;
        return t > 0 && t < 1 && Math.abs(t - from) * Math.sqrt(A) > 4 * RIM_SNAP ? t : -1;
      }
      if (!(A > 0) || disc <= 0) return -1;
      const root = Math.sqrt(disc);
      const t1 = (-B - root) / (2 * A), t2 = (-B + root) / (2 * A);
      let t: number;
      if (!chords && (fa > 0) !== (fb > 0)) t = t1 >= 0 && t1 <= 1 ? t1 : t2;
      else if (chords && fa > 0 && fb > 0 && t1 > 0 && t2 < 1) t = (t1 + t2) / 2;
      else return -1;
      return t > 0 && t < 1 ? t : -1;
    };
    // How many bumps (the cells the texturable triangles reach) and what they may cost: a rim of B points and rings
    // of fewer points inwards make about 2 B (1 + sum of the levels) triangles.
    const rec0 = recordsOf(start.vertices);
    const skip0 = skipOf(start.vertices, rec0, start.indices, start.parents);
    const cells = new Set<number>();
    for (let f = 0; f < skip0.length; f += 1) if (!skip0[f]) cells.add(rec0[start.indices[f * 3] * REC + 1]);
    // The grid left between the bumps counts twice, as its cuts add to it; faces without bumps once.
    const room = share ? share.room : Math.max(0, maxTriangles - start.indices.length / 3 - skip0.reduce((sum, off) => sum + 1 - off, 0));
    const wanted = s.profile === "pointed" ? 1 : s.profile === "flat" ? 2 : steps;
    let rings = wanted;
    let rimEdge = hw / BUMP_RIM_STEPS[s.detail];
    const cost = () => {
      const levels = profileLevels(s.profile, rings);
      return cells.size * 2 * ((2 * Math.PI * hw) / rimEdge) * (1 + levels.reduce((sum, t) => sum + t, 0) - 1) * 1.3;
    };
    while (cost() > room && rings > Math.min(2, wanted)) rings -= 1;
    while (cost() > room && rimEdge < hw) rimEdge *= 1.4;
    // 1. Finer near the rims, so a rim gets its points: edges whose middle lies near one, at most rimEdge long - only on
    // faces a bump can be laid anew on (not smooth, not turned away from the projection). New points come from such
    // edges, so they count as such too.
    const n0 = start.vertices.length / 3;
    const open = new Uint8Array(n0);
    for (let f = 0; f < skip0.length; f += 1) {
      if (skip0[f]) continue;
      const a = start.indices[f * 3], b = start.indices[f * 3 + 1], c = start.indices[f * 3 + 2];
      const n = faceCross(start.vertices, a, b, c);
      const ox = (start.vertices[a * 3 + i1] + start.vertices[b * 3 + i1] + start.vertices[c * 3 + i1]) / 3 - c1;
      const oy = (start.vertices[a * 3 + i2] + start.vertices[b * 3 + i2] + start.vertices[c * 3 + i2]) / 3 - c2;
      const facing = cyl ? (n[i1] * ox + n[i2] * oy) / (Math.hypot(ox, oy) || 1) : n[ax];
      if (Math.abs(facing) < 0.5 * Math.hypot(n[0], n[1], n[2])) continue;
      open[a] = 1;
      open[b] = 1;
      open[c] = 1;
    }
    const nearRim = (verts: ArrayLike<number>, p: number, q: number) => {
      const a = Math.min(p, q), b = Math.max(p, q);
      if ((a < n0 && !open[a]) || (b < n0 && !open[b])) return false;
      const [ua, va] = uvOf(verts, a);
      const [ub0, vb] = uvOf(verts, b);
      const ub = unwrap(ub0, ua);
      const mu = (ua + ub) / 2, mv = (va + vb) / 2;
      describe(mu, mv, own, 0);
      return Math.abs(Math.hypot(mu - own[3], mv - own[4]) - hw) < 0.25 * hw;
    };
    const fine = subdivide(start, rimEdge, share ? start.indices.length / 3 + share.grow : maxTriangles, null, null, nearRim);
    let cur: SurfaceMesh = { vertices: fine.vertices, indices: fine.indices, parents: Uint32Array.from(fine.parents, (f) => start.parents[f]), limited: Boolean(fine.limited) };
    // 2. The rims (chords first, see rim). Cut finely: a rim point snapped onto a grid line flattened the rim
    // there, and the next ring inwards stuck out of it.
    cur = split(cur, rim(true), null, RIM_SNAP);
    cur = split(cur, rim(false), null, RIM_SNAP);
    // 3. Every bump's inside anew.
    const v = cur.vertices, I = cur.indices, T = I.length / 3;
    const rec = recordsOf(v);
    const skip = skipOf(v, rec, I, cur.parents);
    // A rim point may lie this far off its circle (see RIM_NEAR); the ring inwards keeps more room than that.
    const near = RIM_NEAR;
    type Bump = { cx: number; cy: number; faces: number[]; bad: boolean; at: number[] };
    // Triangles squeezed to a line face no way: they go to the bump on their side of the body afterwards.
    const flat: [number, number][] = [];
    const bumps = new Map<number, Bump>();
    const uvAt = (i: number, ref: number): [number, number] => [unwrap(rec[i * REC + 5], ref), rec[i * REC + 6]];
    for (let f = 0; f < T; f += 1) {
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      const ref = rec[a * REC + 5];
      const [ua, va] = uvAt(a, ref), [ub, vb] = uvAt(b, ref), [uc, vc] = uvAt(c, ref);
      describe((ua + ub + uc) / 3, (va + vb + vc) / 3, own, 0);
      let cx = own[3];
      const cy = own[4];
      if (Math.hypot((ua + ub + uc) / 3 - cx, (va + vb + vc) / 3 - cy) >= hw) continue;
      // Around a cylinder a bump on the seam is one bump from both sides: named by its middle brought round to the front.
      if (period) {
        const front = cx - period * Math.round(cx / period);
        if (front !== cx) {
          describe(front, cy, own, 0);
          cx = own[3];
        }
      }
      // Two walls on the same place of the unrolled surface (a box's opposite sides, a cup's inner and outer wall) are
      // told apart by the way they face.
      const n = faceCross(v, a, b, c);
      const size = Math.hypot(n[0], n[1], n[2]);
      const ox = (v[a * 3 + i1] + v[b * 3 + i1] + v[c * 3 + i1]) / 3 - c1, oy = (v[a * 3 + i2] + v[b * 3 + i2] + v[c * 3 + i2]) / 3 - c2;
      const facing = cyl ? (n[i1] * ox + n[i2] * oy) / (Math.hypot(ox, oy) || 1) : n[ax];
      const longest = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => (v[p * 3] - v[q * 3]) ** 2 + (v[p * 3 + 1] - v[q * 3 + 1]) ** 2 + (v[p * 3 + 2] - v[q * 3 + 2]) ** 2));
      if (size < 1e-6 * longest) {
        flat.push([f, own[1]]);
        continue;
      }
      const key = own[1] * 2 + (facing > 0 ? 1 : 0);
      // A face turned away from the projection (the side of a cylinder seen flat from above) unrolls into a sliver: the
      // bump there keeps its cut grid.
      const steep = Math.abs(facing) < 0.5 * size;
      let bump = bumps.get(key);
      const at = [0, 1, 2].map((k) => (v[a * 3 + k] + v[b * 3 + k] + v[c * 3 + k]) / 3);
      if (!bump) bumps.set(key, (bump = { cx, cy, faces: [], bad: false, at }));
      // A bump reaching a face that stays smooth (or the axis) keeps its cut grid. A triangle between two rim points and one point just outside lies outside: only the rim's bulge puts its middle
      // in. One reaching from well inside to outside was not cut - the bump keeps its grid.
      // Measured from the middle brought to the front, the corners brought along (round a box's outline u runs from 0 to
      // the whole way round: the far half of its bumps found no triangle of their own and kept their grid).
      const off = [[ua, va], [ub, vb], [uc, vc]].map(([u, w]) => Math.hypot(unwrap(u, cx) - cx, w - cy) - hw);
      if (skip[f] || steep || (Math.max(...off) > near && Math.min(...off) < -near)) bump.bad = true;
      else if (Math.max(...off) <= near) bump.faces.push(f);
    }
    for (const [f, cell] of flat) {
      // The bump of that cell on this side: the nearer of the two walls (a box's opposite sides share their cells).
      const centre = [0, 1, 2].map((k) => (v[I[f * 3] * 3 + k] + v[I[f * 3 + 1] * 3 + k] + v[I[f * 3 + 2] * 3 + k]) / 3);
      const options = [bumps.get(cell * 2), bumps.get(cell * 2 + 1)].filter((b): b is Bump => Boolean(b));
      if (!options.length) continue;
      const dist = (b: Bump) => Math.hypot(b.at[0] - centre[0], b.at[1] - centre[1], b.at[2] - centre[2]);
      const bump = options.reduce((x, y) => (dist(y) < dist(x) ? y : x));
      const [ua, va] = uvAt(I[f * 3], bump.cx), [ub, vb] = uvAt(I[f * 3 + 1], bump.cx), [uc, vc] = uvAt(I[f * 3 + 2], bump.cx);
      const off = [[ua, va], [ub, vb], [uc, vc]].map(([u, w]) => Math.hypot(u - bump.cx, w - bump.cy) - hw);
      if (skip[f] || (Math.max(...off) > near && Math.min(...off) < -near)) bump.bad = true;
      else if (Math.max(...off) <= near) bump.faces.push(f);
    }
    const verts = Array.from(v);
    const fixed: number[] = new Array(v.length / 3).fill(NaN);
    const drop = new Uint8Array(T);
    const out: number[] = [], outParents: number[] = [];
    const levels = profileLevels(s.profile, rings).filter((t) => t < 1 - 1e-9);
    for (const bump of bumps.values()) {
      if (bump.bad || bump.faces.length < 3) continue;
      const { cx, cy, faces } = bump;
      // The rim as one closed loop of edges that only one of the bump's triangles has.
      const edges = new Map<string, [number, number]>();
      for (const f of faces) for (let k = 0; k < 3; k += 1) edges.set(`${I[f * 3 + k]},${I[f * 3 + ((k + 1) % 3)]}`, [I[f * 3 + k], I[f * 3 + ((k + 1) % 3)]]);
      const next = new Map<number, number>();
      let ok = true;
      for (const [a, b] of edges.values()) {
        if (edges.has(`${b},${a}`)) continue;
        // Two rim edges from one point: the bump touches itself there (half on a face kept smooth) - it keeps its grid.
        if (next.has(a)) ok = false;
        next.set(a, b);
      }
      if (!ok || next.size < 6) continue;
      const loop: number[] = [];
      const first = next.keys().next().value as number;
      for (let p = first; loop.length <= next.size; ) {
        loop.push(p);
        const q = next.get(p);
        if (q === undefined) break;
        p = q;
        if (p === first) break;
      }
      if (loop.length !== next.size || next.get(loop[loop.length - 1]) !== first) continue;
      const rimUv = loop.map((p) => uvAt(p, cx));
      // A rim that leaves its circle runs over the body's edge (half a bump at the top or the bottom): it keeps its grid.
      if (rimUv.some(([u, w]) => Math.abs(Math.hypot(u - cx, w - cy) - hw) > near)) continue;
      // Which way round the loop runs in the unrolled surface; angles are counted that way.
      let area = 0;
      for (let k = 0; k < loop.length; k += 1) {
        const [u0, w0] = rimUv[k], [u1, w1] = rimUv[(k + 1) % loop.length];
        area += u0 * w1 - u1 * w0;
      }
      const dir = area > 0 ? 1 : -1;
      const rimAngle: number[] = [];
      for (let k = 0; k < loop.length; k += 1) {
        let a = dir * Math.atan2(rimUv[k][1] - cy, rimUv[k][0] - cx);
        // A point a hair behind the one before (snapped onto the rim) counts as level with it.
        if (k > 0) {
          while (a < rimAngle[k - 1] - 0.2) a += 2 * Math.PI;
          a = Math.max(a, rimAngle[k - 1]);
        }
        rimAngle.push(a);
      }
      // Not around the middle once (a rim folded back): leave it as cut.
      if (rimAngle[rimAngle.length - 1] - rimAngle[0] >= 2 * Math.PI) continue;
      // Where on the body a point of the unrolled surface lies: in one of the old triangles (the one it lies in, or the
      // nearest when it lies on a border). Its place there and the old triangle's own triangle of the body.
      const corners = faces.map((f) => [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]].map((p) => uvAt(p, cx)));
      const find = (u: number, w: number): [number, number[]] => {
        let best = 0, bestScore = -Infinity, bw: number[] = [1, 0, 0];
        for (let k = 0; k < faces.length; k += 1) {
          const [[u0, w0], [u1, w1], [u2, w2]] = corners[k];
          const det = (w1 - w2) * (u0 - u2) + (u2 - u1) * (w0 - w2);
          // A triangle squeezed to a line (where cuts met) holds no place: a point "in" it would land on the line.
          const longest = Math.max((u1 - u0) ** 2 + (w1 - w0) ** 2, (u2 - u1) ** 2 + (w2 - w1) ** 2, (u0 - u2) ** 2 + (w0 - w2) ** 2);
          if (Math.abs(det) < 1e-6 * longest) continue;
          const l0 = ((w1 - w2) * (u - u2) + (u2 - u1) * (w - w2)) / det;
          const l1 = ((w2 - w0) * (u - u2) + (u0 - u2) * (w - w2)) / det;
          const l2 = 1 - l0 - l1;
          const score = Math.min(l0, l1, l2);
          if (score > bestScore) {
            bestScore = score;
            best = k;
            bw = [l0, l1, l2].map((x) => Math.max(0, x));
          }
          if (score >= 0) break;
        }
        return [best, bw];
      };
      // The unrolled place of every point of the new bump, for the triangles' own old triangle below.
      const uvOfPoint = new Map<number, [number, number]>();
      loop.forEach((p, k) => uvOfPoint.set(p, rimUv[k]));
      const place = (u: number, w: number): number => {
        const [k, bw] = find(u, w);
        const total = bw[0] + bw[1] + bw[2] || 1;
        const f = faces[k];
        const id = verts.length / 3;
        for (let axis = 0; axis < 3; axis += 1) {
          let x = 0;
          for (let j = 0; j < 3; j += 1) x += (bw[j] / total) * v[I[f * 3 + j] * 3 + axis];
          verts.push(x);
        }
        uvOfPoint.set(id, [u, w]);
        return id;
      };
      // A coarse rim (few points, to stay within the triangle budget) cuts into its circle with its chords: a ring further
      // out than the nearest chord would poke through the rim. Such rings go; the rim takes their place.
      let chord = hw;
      for (let k = 0; k < loop.length; k += 1) {
        const [u0, w0] = rimUv[k], [u1, w1] = rimUv[(k + 1) % loop.length];
        const du = u1 - u0, dw = w1 - w0, l = Math.hypot(du, dw);
        if (l > 0) chord = Math.min(chord, Math.abs(du * (cy - w0) - dw * (cx - u0)) / l);
      }
      // Rings inwards: as many points as keep their spacing, at least six; the first point at the angle of the rim's first.
      const ringsIn = levels.filter((t) => t * hw < chord - near).reverse().map((t) => {
        const count = Math.max(6, Math.round(Math.min(loop.length, BUMP_RING_POINTS[s.detail]) * t));
        const ids: number[] = [], angles: number[] = [];
        for (let k = 0; k < count; k += 1) {
          const a = rimAngle[0] + (2 * Math.PI * k) / count;
          const real = dir * a;
          ids.push(place(cx + t * hw * Math.cos(real), cy + t * hw * Math.sin(real)));
          angles.push(a);
          fixed.push(surfaceFalloff(t, s.profile));
        }
        return { ids, angles };
      });
      const middle = place(cx, cy);
      fixed.push(1);
      // A new triangle belongs to the triangle of the body its middle lies on: the direction each point moves along is
      // interpolated over it (on a cylinder of 64 sides the neighbour's is 6 degrees off).
      const tri = (a: number, b: number, c: number) => {
        out.push(a, b, c);
        const [ua, wa] = uvOfPoint.get(a)!, [ub, wb] = uvOfPoint.get(b)!, [uc, wc] = uvOfPoint.get(c)!;
        outParents.push(cur.parents[faces[find((ua + ub + uc) / 3, (wa + wb + wc) / 3)[0]]]);
      };
      const zip = (O: number[], oa: number[], In: number[], ia: number[]) => {
        const m = O.length, n = In.length;
        const angO = (k: number) => oa[k % m] + 2 * Math.PI * Math.floor(k / m);
        const angI = (k: number) => ia[k % n] + 2 * Math.PI * Math.floor(k / n);
        // Whether a new triangle runs the loop's way round in the unrolled surface (is not turned over).
        const upright = (a: number, b: number, c: number) => {
          const [ua, wa] = uvOfPoint.get(a)!, [ub, wb] = uvOfPoint.get(b)!, [uc, wc] = uvOfPoint.get(c)!;
          return dir * ((ub - ua) * (wc - wa) - (uc - ua) * (wb - wa)) > 0;
        };
        let i = 0, j = 0;
        while (i < m || j < n) {
          let outward = j >= n || (i < m && angO(i + 1) <= angI(j + 1));
          // Across a wide gap of a coarse rim, a fan from one rim point to the ring turned its last triangle over: the
          // edge it made in the flat side counted as a sharp one, and the bumps round it were left out. Then the other
          // way on.
          if (i < m && j < n) {
            const alongRim = upright(O[i % m], O[(i + 1) % m], In[j % n]);
            if (alongRim !== upright(O[i % m], In[(j + 1) % n], In[j % n])) outward = alongRim;
          }
          if (outward) {
            tri(O[i % m], O[(i + 1) % m], In[j % n]);
            i += 1;
          } else {
            tri(O[i % m], In[(j + 1) % n], In[j % n]);
            j += 1;
          }
        }
      };
      let outer = loop, outerAngles = rimAngle;
      for (const ring of ringsIn) {
        zip(outer, outerAngles, ring.ids, ring.angles);
        outer = ring.ids;
        outerAngles = ring.angles;
      }
      for (let k = 0; k < outer.length; k += 1) tri(outer[k], outer[(k + 1) % outer.length], middle);
      for (const p of loop) fixed[p] = 0;
      for (const f of faces) drop[f] = 1;
    }
    for (let f = 0; f < T; f += 1) {
      if (drop[f]) continue;
      out.push(I[f * 3], I[f * 3 + 1], I[f * 3 + 2]);
      outParents.push(cur.parents[f]);
    }
    let result: SurfaceMesh = { vertices: Float64Array.from(verts), indices: Uint32Array.from(out), parents: Uint32Array.from(outParents) };
    for (let pass = 0; pass < 12; pass += 1) {
      const c = collapseShortEdges(result.vertices, result.indices, SURFACE_MIN_EDGE);
      if (c.merged === 0 || !c.faces) break;
      const parents = result.parents;
      result = { vertices: result.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
    }
    result.limited = Boolean(mesh.limited || cur.limited);
    return { mesh: result, reduced: rings < wanted || rimEdge > hw / BUMP_RIM_STEPS[s.detail], fixed: Float32Array.from(fixed) };
  }
  // 2. Corner lines: edges whose ends are nearest to different sides are cut exactly where both are equally far, when an
  // end lies in the joint - also where that place lies in the cell's flat middle: an edge from one arm of a joint's corner
  // to the other ran over the middle uncut, and its triangles bent (up to a quarter of the depth). An end on the cell
  // border may count to the neighbour cell; then (rarely) it is measured again in the cell of the edge's middle.
  const scratch = new Float64Array(REC * 3);
  const kink: CutAt = (rec, a, b, ua, va, ub, vb, shift) => {
    let oa = a * REC, ob = b * REC;
    if (rec[oa] >= hw * 1.02 && rec[ob] >= hw * 1.02) return -1;
    if (rec[oa + 1] === rec[ob + 1] && rec[oa + 2] === rec[ob + 2]) return -1;
    let R0 = rec;
    // b's cell point behind its border lies in b's own unrolled place: across the seam it is brought round.
    let sh = shift;
    if (rec[oa + 1] !== rec[ob + 1]) {
      describe((ua + ub) / 2, (va + vb) / 2, scratch, 0);
      const sx = scratch[3], sy = scratch[4];
      const relabel = (u: number, v: number, o: number) => {
        let lo = Infinity;
        if (voronoi) {
          // The nearest border of this cell, its point fixed (as describe, the cell given).
          const { n } = cellSites(u, v, cell, around, s.seed);
          for (let k = 0; k < n; k += 1) {
            const px = CELL_PTS[k * 2], py = CELL_PTS[k * 2 + 1];
            if (Math.abs(px - sx) < 1e-9 && Math.abs(py - sy) < 1e-9) continue;
            const d = bisectorDistance(sx, sy, px, py, u, v);
            if (d < lo) {
              lo = d;
              scratch[o + 2] = CELL_KEY[k];
              scratch[o + 8] = px;
              scratch[o + 9] = py;
            }
          }
        } else {
          for (let k = 0; k < 6; k += 1) {
            const d = g(sx, sy, k, 0, 0, u, v);
            if (d < lo) {
              lo = d;
              scratch[o + 2] = k;
            }
          }
        }
        scratch[o] = lo;
        scratch[o + 3] = sx;
        scratch[o + 4] = sy;
      };
      relabel(ua, va, REC);
      relabel(ub, vb, REC * 2);
      R0 = scratch;
      oa = REC;
      ob = REC * 2;
      sh = 0;
      if (scratch[oa + 2] === scratch[ob + 2]) return -1;
    }
    const sx = R0[oa + 3], sy = R0[oa + 4];
    const ka = R0[oa + 2], kb = R0[ob + 2];
    const gA = (x: number, y: number) => g(sx, sy, ka, R0[oa + 8], R0[oa + 9], x, y);
    const gB = (x: number, y: number) => g(sx, sy, kb, R0[ob + 8] + sh, R0[ob + 9], x, y);
    const ha = gA(ua, va) - gB(ua, va), hb = gA(ub, vb) - gB(ub, vb);
    const t = ha / (ha - hb);
    return t > 0.02 && t < 0.98 ? t : -1;
  };
  let cur = split(mesh, border, triple);
  cur = split(cur, border, triple);
  if (s.pattern === "bumps") return sliceBumps(cur);
  cur = split(cur, kink);
  cur = split(cur, kink);
  // 3. Profile levels. Points just off a level count as on it (a fifth of the gap between levels, at most SNAP): otherwise
  // cuts would lie close to them - many short edges and slivers that would have to be merged again.
  const v = cur.vertices, n = v.length / 3;
  const rec = recordsOf(v);
  const I = cur.indices;
  const T = I.length / 3;
  const skip = skipOf(v, rec, I, cur.parents);
  const levelsFor = (count: number) => profileLevels(s.profile, count).map((t) => t * hw);
  // A triangle crossing c levels becomes a strip of about 2c + 1 triangles.
  const estimate = (levels: number[]) => {
    let count = 0;
    for (let f = 0; f < T; f += 1) {
      const da = rec[I[f * 3] * REC], db = rec[I[f * 3 + 1] * REC], dc = rec[I[f * 3 + 2] * REC];
      const lo = Math.min(da, db, dc), hi = Math.max(da, db, dc);
      let crossings = 0;
      if (!skip[f]) for (const level of levels) if (level > lo && level < hi) crossings += 1;
      count += 1 + 2 * crossings;
    }
    return count;
  };
  let count = Math.max(2, steps);
  let levels = levelsFor(count);
  while (s.profile === "round" && count > 2 && estimate(levels) > (share ? mesh.indices.length / 3 + share.grow : maxTriangles)) levels = levelsFor((count -= 1));
  let gap = levels[0];
  for (let k = 1; k < levels.length; k += 1) gap = Math.min(gap, levels[k] - levels[k - 1]);
  const snap = Math.min(0.2 * gap, SNAP);
  const dField = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const d = rec[i * REC];
    dField[i] = d;
    for (const level of levels) {
      if (Math.abs(d - level) < snap) {
        dField[i] = level;
        break;
      }
    }
  }
  const sliced = new Uint8Array(T);
  for (let f = 0; f < T; f += 1) {
    if (skip[f]) continue;
    if (Math.min(dField[I[f * 3]], dField[I[f * 3 + 1]], dField[I[f * 3 + 2]]) < hw * 1.001) sliced[f] = 1;
  }
  const cut = sliceByField(cur, dField, (i, j) => dField[j] - dField[i], 1e6, levels, sliced, null, true);
  let out: SurfaceMesh = cut;
  // A point on a level takes that level's value, not its own: a point just off a level counts as on it, and the new
  // points on the edges from it are placed along the field as snapped, so they lie a few thousandths of a mm off the
  // joint too (Discussion #1771). Just inside the joint's edge such a point was moved a little, every large flat
  // triangle of the cell round it sank towards it in a spike, and the pattern as a part of its own reached across
  // them. Only points whose triangles were all cut here: on a face left smooth or seen along another axis the point's
  // value is not this cut's.
  const fixed = new Float32Array(out.vertices.length / 3).fill(NaN);
  const onLevel = cut.field;
  if (onLevel) {
    const outRec = recordsOf(out.vertices);
    const outSkip = skipOf(out.vertices, outRec, out.indices, out.parents);
    const touchesSkipped = new Uint8Array(fixed.length);
    for (let f = 0; f < outSkip.length; f += 1) if (outSkip[f]) for (let k = 0; k < 3; k += 1) touchesSkipped[out.indices[f * 3 + k]] = 1;
    for (let i = 0; i < fixed.length; i += 1) if (!touchesSkipped[i] && levels.includes(onLevel[i])) fixed[i] = surfaceFalloff(onLevel[i] / hw, s.profile);
  }
  // Short edges (levels close to a corner, narrow triangles at border and corner line) are pulled together here
  // already, once for all depths - otherwise the output would do it again after every move.
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited);
  return { mesh: out, reduced: count < Math.max(2, steps), fixed };
}

/**
 * Laid evenly, a honeycomb and cells are cut along their joints and bumps round their rims (see sliceSiteCells); dents
 * and lines are refined.
 */
function sitesAreCut(s: SurfaceTextureSettings) {
  return s.projection === "even" && (s.pattern === "honeycomb" || s.pattern === "cells" || s.pattern === "bumps");
}

/**
 * Honeycomb and cells laid evenly (see SurfaceTextureLayout.sites): cut as sliceCells cuts them in the pattern's plane,
 * but in space. The border between two cells is the plane halfway between their points, and the distance to it is linear
 * along any straight line, so the same three steps hold on every triangle as it lies on the body:
 * 1. Cut at the cell borders. Then every triangle lies in one cell.
 * 2. Cut at the corner lines, where next to the joint the nearest border changes.
 * 3. Cut at the profile's levels, each point exactly on its contour line.
 * Bumps are only cut round their rims (a flat top round its border too), each new point exactly as far from the bump's
 * middle as the rim is. That comes last, through flanks refined already (see refineFlanks); in the plane sliceCells
 * lays a bump's inside anew instead.
 * `skipBase`: input triangles that surely stay smooth. Parents point at the input mesh.
 */
function sliceSiteCells(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, maxTriangles: number, skipBase: Uint8Array): { mesh: SurfaceMesh; reduced: boolean; fixed: Float32Array | null } {
  const sites = layout.sites;
  if (!sites || sites.count < 2) return { mesh, reduced: false, fixed: null };
  // Far more cells than the budget holds are not cut at all (see sliceCells).
  if (tooManyCells(s, sites.count, maxTriangles)) return { mesh: { ...mesh, limited: true }, reduced: true, fixed: null };
  const P = sites.points;
  const hw = (layout.cell / 2) * clamp(s.width, 0.02, 1);
  // Per point three numbers: the distance to the joint's middle, its cell (the nearest point, -1 for none) and the cell
  // behind the nearest border.
  const REC = 3;
  const own: [number, number] = [0, 0];
  /** In the cell of point `a`: the nearest border at a place and the cell behind it, into `own`. */
  const borderOf = (a: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    own[0] = siteBorder(sites, a, x, y, z, nx, ny, nz);
    own[1] = SITE_BEHIND[0];
  };
  /** A point's normal: the mean of its triangles', by their area (only to tell a wall's two sides apart, see FACING). */
  const normalsOf = (v: Float64Array, I: Uint32Array) => {
    const out = new Float64Array(v.length);
    for (let t = 0; t < I.length; t += 3) {
      const n = faceCross(v, I[t], I[t + 1], I[t + 2]);
      for (let k = 0; k < 3; k += 1) {
        out[I[t + k] * 3] += n[0];
        out[I[t + k] * 3 + 1] += n[1];
        out[I[t + k] * 3 + 2] += n[2];
      }
    }
    for (let i = 0; i < out.length; i += 3) {
      const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
      out[i] /= l;
      out[i + 1] /= l;
      out[i + 2] /= l;
    }
    return out;
  };
  const recordsOf = (v: Float64Array, normals: Float64Array) => {
    const n = v.length / 3;
    const rec = new Float64Array(n * REC);
    for (let i = 0; i < n; i += 1) {
      const a = nearestSite(sites, v[i * 3], v[i * 3 + 1], v[i * 3 + 2], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2], SITE_WITHIN * sites.size);
      rec[i * REC + 1] = a;
      if (a < 0) {
        rec[i * REC] = Infinity;
        rec[i * REC + 2] = -1;
        continue;
      }
      borderOf(a, v[i * 3], v[i * 3 + 1], v[i * 3 + 2], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
      rec[i * REC] = own[0];
      rec[i * REC + 2] = own[1];
    }
    return rec;
  };
  const skipOf = (I: Uint32Array, parents: Uint32Array) => Uint8Array.from({ length: I.length / 3 }, (_, f) => (skipBase[parents[f]] ? 1 : 0));
  type State = { v: Float64Array; normals: Float64Array; rec: Float64Array };
  type CutAt = (st: State, a: number, b: number) => number;
  type Meet = (st: State, A: number, B: number, C: number) => [number, number, number] | null;
  // Cut edges where `cutT` gives a share t (0 to 1, else -1) - once per edge, the same for both triangles - then lay every
  // triangle anew, as sliceCells does.
  const split = (cur: SurfaceMesh, cutT: CutAt, meet: Meet | null = null, snap = SNAP): SurfaceMesh => {
    const v = cur.vertices, I = cur.indices, T = I.length / 3;
    const normals = normalsOf(v, I);
    const st: State = { v, normals, rec: recordsOf(v, normals) };
    const skip = skipOf(I, cur.parents);
    const verts = Array.from(v);
    const cuts = new EdgeTable(T * 2);
    const cutOn = (p: number, q: number) => {
      const a = Math.min(p, q), b = Math.max(p, q);
      if (cuts.has(a, b)) return;
      const t = cutT(st, a, b);
      let id = -1;
      // Closer than `snap` (mm) to an end: the end counts as on the line - no slivers, no short edges.
      const len = Math.hypot(v[a * 3] - v[b * 3], v[a * 3 + 1] - v[b * 3 + 1], v[a * 3 + 2] - v[b * 3 + 2]);
      if (t >= 0 && t * len > snap && (1 - t) * len > snap) {
        id = verts.length / 3;
        verts.push(v[a * 3] + t * (v[b * 3] - v[a * 3]), v[a * 3 + 1] + t * (v[b * 3 + 1] - v[a * 3 + 1]), v[a * 3 + 2] + t * (v[b * 3 + 2] - v[a * 3 + 2]));
      }
      cuts.set(a, b, id);
    };
    for (let f = 0; f < T; f += 1) {
      if (skip[f]) continue;
      for (let k = 0; k < 3; k += 1) cutOn(I[f * 3 + k], I[f * 3 + ((k + 1) % 3)]);
    }
    const known = (p: number, q: number) => cuts.get(p, q);
    const out: number[] = [], outParents: number[] = [];
    const put = (a: number, b: number, c: number, parent: number) => {
      out.push(a, b, c);
      outParents.push(parent);
    };
    const d2 = (a: number, b: number) => (verts[a * 3] - verts[b * 3]) ** 2 + (verts[a * 3 + 1] - verts[b * 3 + 1]) ** 2 + (verts[a * 3 + 2] - verts[b * 3 + 2]) ** 2;
    for (let f = 0; f < T; f += 1) {
      const A = I[f * 3], B = I[f * 3 + 1], C = I[f * 3 + 2], parent = cur.parents[f];
      const X = known(A, B), Y = known(B, C), Z = known(C, A);
      const n = (X >= 0 ? 1 : 0) + (Y >= 0 ? 1 : 0) + (Z >= 0 ? 1 : 0);
      if (n === 0) put(A, B, C, parent);
      else if (n === 1) {
        // A fan from the corner opposite the cut edge.
        if (X >= 0) {
          put(C, A, X, parent);
          put(C, X, B, parent);
        } else if (Y >= 0) {
          put(A, B, Y, parent);
          put(A, Y, C, parent);
        } else {
          put(B, C, Z, parent);
          put(B, Z, A, parent);
        }
      } else if (n === 2) {
        // The corner between the two cuts lies alone on its side; the quad opposite over its shorter diagonal.
        const [r0, r1, r2, r3, r4] = Y < 0 ? [A, X, B, C, Z] : Z < 0 ? [B, Y, C, A, X] : [C, Z, A, B, Y];
        put(r0, r1, r4, parent);
        if (d2(r1, r3) <= d2(r2, r4)) {
          put(r1, r2, r3, parent);
          put(r1, r3, r4, parent);
        } else {
          put(r1, r2, r4, parent);
          put(r2, r3, r4, parent);
        }
      } else {
        // Three sides cut in one triangle: a point in the middle of the three cuts, fanned all round.
        const G = verts.length / 3;
        const w = meet ? meet(st, A, B, C) : null;
        if (w) for (let k = 0; k < 3; k += 1) verts.push(w[0] * v[A * 3 + k] + w[1] * v[B * 3 + k] + w[2] * v[C * 3 + k]);
        else verts.push((verts[X * 3] + verts[Y * 3] + verts[Z * 3]) / 3, (verts[X * 3 + 1] + verts[Y * 3 + 1] + verts[Z * 3 + 1]) / 3, (verts[X * 3 + 2] + verts[Y * 3 + 2] + verts[Z * 3 + 2]) / 3);
        const ring = [A, X, B, Y, C, Z];
        for (let k = 0; k < 6; k += 1) put(G, ring[k], ring[(k + 1) % 6], parent);
      }
    }
    return { vertices: Float64Array.from(verts), indices: Uint32Array.from(out), parents: Uint32Array.from(outParents), limited: Boolean(mesh.limited) };
  };
  /** How much farther mesh point `i` lies from point `b` of the pattern than from point `a`, squared: 0 on their border. */
  const farther = (v: Float64Array, i: number, a: number, b: number) =>
    (v[i * 3] - P[b * 3]) ** 2 + (v[i * 3 + 1] - P[b * 3 + 1]) ** 2 + (v[i * 3 + 2] - P[b * 3 + 2]) ** 2 - (v[i * 3] - P[a * 3]) ** 2 - (v[i * 3 + 1] - P[a * 3 + 1]) ** 2 - (v[i * 3 + 2] - P[a * 3 + 2]) ** 2;
  // 1. Cell borders: the cut lies on the plane halfway between the two cells' points.
  const border: CutAt = ({ v, rec }, a, b) => {
    const A = rec[a * REC + 1], B = rec[b * REC + 1];
    if (A === B || A < 0 || B < 0) return -1;
    const fa = farther(v, a, A, B), fb = farther(v, b, A, B);
    const t = fa / (fa - fb);
    return t > 0.02 && t < 0.98 ? t : -1;
  };
  // Three cells in one triangle: the middle point where it is as far from all three points, when that lies inside.
  const triple: Meet = ({ v, rec }, A, B, C) => {
    const a = rec[A * REC + 1], b = rec[B * REC + 1], c = rec[C * REC + 1];
    if (a === b || b === c || a === c || a < 0 || b < 0 || c < 0) return null;
    // Two measures, each linear over the triangle and 0 on a border: where both are 0, as shares of the corners.
    const g1 = [farther(v, A, a, b), farther(v, B, a, b), farther(v, C, a, b)];
    const g2 = [farther(v, A, a, c), farther(v, B, a, c), farther(v, C, a, c)];
    const wa = g1[1] * g2[2] - g1[2] * g2[1], wb = g1[2] * g2[0] - g1[0] * g2[2], wc = g1[0] * g2[1] - g1[1] * g2[0];
    const sum = wa + wb + wc;
    if (Math.abs(sum) < 1e-12) return null;
    return wa / sum > 0.01 && wb / sum > 0.01 && wc / sum > 0.01 ? [wa / sum, wb / sum, wc / sum] : null;
  };
  // 2. Corner lines: an edge whose ends are nearest to different borders of their cell is cut where both are equally
  // far, when an end lies in the joint. Ends in two cells (one lies on their border): measured in the cell of the middle.
  const kink: CutAt = ({ v, normals, rec }, a, b) => {
    if (rec[a * REC] >= hw * 1.02 && rec[b * REC] >= hw * 1.02) return -1;
    let cell = rec[a * REC + 1], ka = rec[a * REC + 2], kb = rec[b * REC + 2];
    if (cell !== rec[b * REC + 1]) {
      const nx = normals[a * 3] + normals[b * 3], ny = normals[a * 3 + 1] + normals[b * 3 + 1], nz = normals[a * 3 + 2] + normals[b * 3 + 2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      cell = nearestSite(sites, (v[a * 3] + v[b * 3]) / 2, (v[a * 3 + 1] + v[b * 3 + 1]) / 2, (v[a * 3 + 2] + v[b * 3 + 2]) / 2, nx / nl, ny / nl, nz / nl, SITE_WITHIN * sites.size);
      if (cell < 0) return -1;
      borderOf(cell, v[a * 3], v[a * 3 + 1], v[a * 3 + 2], normals[a * 3], normals[a * 3 + 1], normals[a * 3 + 2]);
      ka = own[1];
      borderOf(cell, v[b * 3], v[b * 3 + 1], v[b * 3 + 2], normals[b * 3], normals[b * 3 + 1], normals[b * 3 + 2]);
      kb = own[1];
    }
    if (ka === kb || ka < 0 || kb < 0) return -1;
    const la = 2 * (Math.hypot(P[ka * 3] - P[cell * 3], P[ka * 3 + 1] - P[cell * 3 + 1], P[ka * 3 + 2] - P[cell * 3 + 2]) || 1);
    const lb = 2 * (Math.hypot(P[kb * 3] - P[cell * 3], P[kb * 3 + 1] - P[cell * 3 + 1], P[kb * 3 + 2] - P[cell * 3 + 2]) || 1);
    const ha = farther(v, a, cell, ka) / la - farther(v, a, cell, kb) / lb, hb = farther(v, b, cell, ka) / la - farther(v, b, cell, kb) / lb;
    const t = ha / (ha - hb);
    return t > 0.02 && t < 0.98 ? t : -1;
  };
  // A ring round a bump's middle - its rim, or where a flat top begins - lies where an edge crosses the ball of the
  // ring's radius round the middle. An edge running through it with both ends outside is cut in the middle of what lies
  // inside first (`chords`), in a pass of its own; its halves then cross once each.
  // A bump's rim lies where an edge crosses the ball of the rim's radius round the bump's middle. An edge running
  // through it with both ends outside is cut in the middle of what lies inside first (`chords`), in a pass of its own;
  // its halves then cross once each.
  const ring = (radius: number, chords: boolean): CutAt => ({ v, normals, rec }, a, b) => {
    let cell = rec[a * REC + 1];
    if (cell !== rec[b * REC + 1]) {
      const nx = normals[a * 3] + normals[b * 3], ny = normals[a * 3 + 1] + normals[b * 3 + 1], nz = normals[a * 3 + 2] + normals[b * 3 + 2];
      const nl = Math.hypot(nx, ny, nz) || 1;
      cell = nearestSite(sites, (v[a * 3] + v[b * 3]) / 2, (v[a * 3 + 1] + v[b * 3 + 1]) / 2, (v[a * 3 + 2] + v[b * 3 + 2]) / 2, nx / nl, ny / nl, nz / nl, SITE_WITHIN * sites.size);
    }
    if (cell < 0) return -1;
    const px = v[a * 3] - P[cell * 3], py = v[a * 3 + 1] - P[cell * 3 + 1], pz = v[a * 3 + 2] - P[cell * 3 + 2];
    const dx = v[b * 3] - v[a * 3], dy = v[b * 3 + 1] - v[a * 3 + 1], dz = v[b * 3 + 2] - v[a * 3 + 2];
    const A = dx * dx + dy * dy + dz * dz, B = 2 * (px * dx + py * dy + pz * dz);
    const disc = B * B - 4 * A * (px * px + py * py + pz * pz - radius * radius);
    if (!(A > 0) || disc <= 0) return -1;
    const root = Math.sqrt(disc), len = Math.sqrt(A);
    const t1 = (-B - root) / (2 * A), t2 = (-B + root) / (2 * A);
    // A crossing closer than SNAP to an end is that end (split does not cut there): an edge that starts on the ring,
    // runs through the inside and leaves it again is still cut where it leaves.
    const in1 = t1 * len > SNAP && (1 - t1) * len > SNAP, in2 = t2 * len > SNAP && (1 - t2) * len > SNAP;
    if (chords) return in1 && in2 && (t2 - t1) * len > 2 * SNAP ? (t1 + t2) / 2 : -1;
    return in1 ? t1 : in2 ? t2 : -1;
  };
  if (s.pattern === "bumps") {
    // The rim, and where the profile bends inside it (only the flat top does, see profileLevels).
    const radii = profileLevels(s.profile, 1).map((t) => t * hw).sort((p, q) => q - p);
    let cur = mesh;
    for (const radius of radii) {
      if (cur.indices.length / 3 > maxTriangles) break;
      cur = split(cur, ring(radius, true));
      cur = split(cur, ring(radius, false));
    }
    // A point on a ring takes the ring's value. So does a point the ring ran so close by that the edges at it were not
    // cut (see SNAP), which shows in its edge to a point across the ring: just inside the rim of half a ball it stood up
    // a quarter of the depth, a tooth in the rim.
    const bv = cur.vertices, bI = cur.indices;
    const cells = recordsOf(bv, normalsOf(bv, bI));
    const fixed = new Float32Array(bv.length / 3).fill(NaN);
    const onSkipped = new Uint8Array(fixed.length);
    for (let f = 0; f < bI.length / 3; f += 1) if (skipBase[cur.parents[f]]) for (let k = 0; k < 3; k += 1) onSkipped[bI[f * 3 + k]] = 1;
    const ON = 1e-6;
    const from = (i: number, a: number) => Math.hypot(bv[i * 3] - P[a * 3], bv[i * 3 + 1] - P[a * 3 + 1], bv[i * 3 + 2] - P[a * 3 + 2]);
    for (const radius of radii) {
      const value = surfaceFalloff(radius / hw, s.profile);
      const near = (i: number, j: number) => {
        const a = cells[i * REC + 1];
        if (a < 0 || onSkipped[i]) return;
        const off = from(i, a) - radius;
        if (Math.abs(off) > 1.01 * SNAP) return;
        if (Math.abs(off) <= ON || (from(j, a) - radius) * off < -ON * ON) fixed[i] = value;
      };
      for (let t = 0; t < bI.length; t += 3) {
        for (let k = 0; k < 3; k += 1) {
          near(bI[t + k], bI[t + ((k + 1) % 3)]);
          near(bI[t + ((k + 1) % 3)], bI[t + k]);
        }
      }
    }
    return { mesh: { ...cur, limited: Boolean(mesh.limited) }, reduced: false, fixed };
  }
  // Twice each, as in the plane: an edge across two borders was cut at the wrong one first; its pieces then lie right.
  let cur = split(mesh, border, triple);
  cur = split(cur, border, triple);
  cur = split(cur, kink);
  cur = split(cur, kink);
  // 3. Profile levels, as sliceCells cuts them.
  const v = cur.vertices, n = v.length / 3;
  const I = cur.indices, T = I.length / 3;
  const rec = recordsOf(v, normalsOf(v, I));
  const skip = skipOf(I, cur.parents);
  const levelsFor = (count: number) => profileLevels(s.profile, count).map((t) => t * hw);
  const estimate = (levels: number[]) => {
    let count = 0;
    for (let f = 0; f < T; f += 1) {
      const da = rec[I[f * 3] * REC], db = rec[I[f * 3 + 1] * REC], dc = rec[I[f * 3 + 2] * REC];
      const lo = Math.min(da, db, dc), hi = Math.max(da, db, dc);
      let crossings = 0;
      if (!skip[f]) for (const level of levels) if (level > lo && level < hi) crossings += 1;
      count += 1 + 2 * crossings;
    }
    return count;
  };
  let count = Math.max(2, steps);
  let levels = levelsFor(count);
  while (s.profile === "round" && count > 2 && estimate(levels) > maxTriangles) levels = levelsFor((count -= 1));
  let gap = levels[0];
  for (let k = 1; k < levels.length; k += 1) gap = Math.min(gap, levels[k] - levels[k - 1]);
  const snap = Math.min(0.2 * gap, SNAP);
  const dField = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    // Where no point of the pattern is near, nothing is cut: far beyond every level.
    const d = Number.isFinite(rec[i * REC]) ? rec[i * REC] : 1e5;
    dField[i] = d;
    for (const level of levels) {
      if (Math.abs(d - level) < snap) {
        dField[i] = level;
        break;
      }
    }
  }
  const sliced = new Uint8Array(T);
  for (let f = 0; f < T; f += 1) {
    if (skip[f]) continue;
    if (Math.min(dField[I[f * 3]], dField[I[f * 3 + 1]], dField[I[f * 3 + 2]]) < hw * 1.001) sliced[f] = 1;
  }
  const cut = sliceByField(cur, dField, (i, j) => dField[j] - dField[i], 1e6, levels, sliced, null, true);
  let out: SurfaceMesh = cut;
  // A point on a level takes that level's value, not its own (see sliceCells) - only points whose triangles were all cut.
  const fixed = new Float32Array(out.vertices.length / 3).fill(NaN);
  const onLevel = cut.field;
  if (onLevel) {
    const touchesSkipped = new Uint8Array(fixed.length);
    for (let f = 0; f < out.indices.length / 3; f += 1) if (skipBase[out.parents[f]]) for (let k = 0; k < 3; k += 1) touchesSkipped[out.indices[f * 3 + k]] = 1;
    for (let i = 0; i < fixed.length; i += 1) if (!touchesSkipped[i] && levels.includes(onLevel[i])) fixed[i] = surfaceFalloff(onLevel[i] / hw, s.profile);
  }
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited);
  return { mesh: out, reduced: count < Math.max(2, steps), fixed };
}

/**
 * Bricks: cut along their joints in strips (see sliceByField) rather than cell by cell as honeycomb - their joints are
 * straight lines, and a brick's face is flat, so the body's own coarse grid is all a face needs. In three steps:
 * 1. Along the courses: every joint between two courses, at its middle and at the profile's levels either side.
 * 2. Across: the joints of every course the same way, all in one cut over the bond's period, so a course's joints run on
 *    through the courses beside it (on flat faces there, or in joints).
 * 3. Where a course's joint meets the joint between the courses, the depth follows the nearer of the two: cut along the
 *    line where both are equally far (every other course at a time, so a point on the border between two courses is
 *    measured in the course being cut). Then the depth is linear in every triangle.
 * A round profile gets half of `steps` levels per flank (as grooves), fewer down to 2 when the triangles would not fit
 * `maxTriangles`.
 * `skipBase`: input triangles that surely stay smooth. Parents point at the input mesh.
 */
function sliceBricks(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, maxTriangles: number, skipBase: Uint8Array): { mesh: SurfaceMesh; reduced: boolean; fixed: null } {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const cyl = s.projection === "cylinder";
  const R = layout.radius, [c1, c2] = layout.center;
  const round = cyl ? 2 * Math.PI * R : 0;
  // A top or bottom cut as a flat face (all round: seen along z; round a body: along its axis) has bricks of its own.
  const cap = !cyl && (layout.projection === "allRound" ? ax === 2 : layout.projection === "cylinder");
  const uAxis = cyl ? -1 : cap ? i1 + 3 : i1;
  const { origin, cell: L } = brickAlong(layout, uAxis);
  const { H, v0 } = brickRows(s, layout, uAxis);
  const hw = brickJointHalf(s, layout, uAxis);
  const courses = BRICK_COURSES[s.brickBond];
  // Every point's place in the unrolled surface, the change from one point to another across the seam too.
  const unrolled = (m: SurfaceMesh) => {
    const v = m.vertices, n = v.length / 3;
    const U = new Float64Array(n), V = new Float64Array(n), pole = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      if (cyl) {
        const x = v[i * 3 + i1] - c1, y = v[i * 3 + i2] - c2;
        if (Math.hypot(x, y) < 1e-6) pole[i] = 1;
        U[i] = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * R;
        V[i] = v[i * 3 + ax];
      } else {
        U[i] = v[i * 3 + i1];
        V[i] = v[i * 3 + i2];
      }
    }
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return round ? d - round * Math.round(d / round) : d;
    };
    return { U, V, pole, du, dv: (i: number, j: number) => V[j] - V[i] };
  };
  // Not cut: faces that surely stay smooth, triangles at the axis and - around a cylinder - top and bottom.
  const cuttable = (m: SurfaceMesh, F: ReturnType<typeof unrolled>) => {
    const I = m.indices, T = I.length / 3;
    const out = new Uint8Array(T);
    for (let f = 0; f < T; f += 1) {
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      if (skipBase[m.parents[f]] || F.pole[a] || F.pole[b] || F.pole[c]) continue;
      if (cyl) {
        const n = faceCross(m.vertices, a, b, c);
        const l = Math.hypot(n[0], n[1], n[2]);
        if (l === 0 || Math.abs(n[ax]) / l > 0.8) continue;
      }
      out[f] = 1;
    }
    return out;
  };
  const courseOf = (V: Float64Array, I: Uint32Array, f: number) => Math.floor(((V[I[f * 3]] + V[I[f * 3 + 1]] + V[I[f * 3 + 2]]) / 3 - v0) / H);
  const modulo = (x: number, m: number) => ((x % m) + m) % m;
  // The joint's middle and its levels either side, at `at` along a field repeating every `P`.
  const placesOf = (at: number[], levels: number[], P: number) => {
    const out: number[] = [];
    for (const middle of at) {
      for (const d of [0, ...levels.flatMap((level) => [-level, level])]) {
        const o = modulo(middle + d, P);
        if (!out.some((known) => Math.abs(known - o) < 1e-9 * P || Math.abs(known - o) > P * (1 - 1e-9))) out.push(o);
      }
    }
    return out.sort((a, b) => a - b);
  };
  const cut = (levels: number[]) => {
    // 1. The joints between the courses.
    let F = unrolled(mesh);
    let cur: SurfaceMesh = sliceByField(mesh, F.V, F.dv, H, placesOf([v0], levels, H), cuttable(mesh, F), F.du);
    // 2. The joints across, of every course in one cut over the bond's period. Cut course by course, the triangles of the
    //    next course took the points on the edges they shared as fans to one corner - across a coarse face slivers a
    //    hundred millimetres long - and cutting those again put points a thousandth of a millimetre apart on neighbouring
    //    edges, where the mesh tore open (Discussion #1204). A course's joints running on through the courses beside it
    //    lie on flat brick faces or in joints there, so the depth stays linear in every triangle all the same. A quad over
    //    an edge along a joint between courses stays two triangles.
    F = unrolled(cur);
    const period = BRICK_PERIOD[s.brickBond] * L;
    const ends: number[] = [];
    for (const { lengths, offset } of courses) {
      const length = lengths.reduce((sum, value) => sum + value, 0);
      for (let k = 0; k < Math.round(BRICK_PERIOD[s.brickBond] / length); k += 1) {
        let along = offset + k * length;
        for (const value of lengths) {
          ends.push(origin + along * L);
          along += value;
        }
      }
    }
    const V = F.V;
    cur = sliceByField(cur, F.U, F.du, period, placesOf(ends, levels, period), cuttable(cur, F), F.dv, false, (p, q) => Math.abs(V[p] - V[q]) < 1e-9);
    // 3. The creases at the corners: nearer to the joint between the courses, or to the course's own.
    for (let parity = 0; parity < 2; parity += 1) {
      F = unrolled(cur);
      const I = cur.indices, n = F.U.length;
      const crease = new Float64Array(n);
      const near = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        // The course of this parity the point lies in, or on the border of.
        const at = (F.V[i] - v0) / H;
        let j = Math.floor(at);
        if (modulo(j, 2) !== parity) j += at - j < 0.5 ? -1 : 1;
        const bottom = v0 + j * H;
        const brick = brickAt(F.U[i], bottom + H / 2, s, layout, uAxis);
        const across = Math.max(0, Math.min(F.V[i] - bottom, bottom + H - F.V[i]));
        const along = Math.max(0, Math.min(F.U[i] - (brick.cx - brick.hl), brick.cx + brick.hl - F.U[i]));
        crease[i] = across - along;
        near[i] = (across < hw * 1.02 ? 1 : 0) | (along < hw * 1.02 ? 2 : 0);
      }
      const sliced = cuttable(cur, F);
      for (let f = 0; f < sliced.length; f += 1) {
        if (!sliced[f]) continue;
        const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
        if (modulo(courseOf(F.V, I, f), 2) !== parity || ((near[a] | near[b] | near[c]) & 3) !== 3) sliced[f] = 0;
      }
      cur = sliceByField(cur, crease, (p, q) => crease[q] - crease[p], 1e6, [0], sliced);
    }
    return cur;
  };
  const wanted = s.profile === "round" || s.profile === "dome" ? Math.max(2, Math.round(steps / 2)) : steps;
  let count = wanted;
  let out = cut(profileLevels(s.profile, count).map((t) => t * hw));
  while ((s.profile === "round" || s.profile === "dome") && count > 2 && out.indices.length / 3 > maxTriangles) {
    count = Math.max(2, Math.floor(count / 2));
    out = cut(profileLevels(s.profile, count).map((t) => t * hw));
  }
  // Short edges (levels close to a corner) are pulled together here already, once for all depths.
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited || out.indices.length / 3 > maxTriangles);
  return { mesh: out, reduced: count < wanted, fixed: null };
}

/**
 * Where a tile's wall is cut, as distances inside its border, mm (see tileRise): flat, the wall's top on the border and
 * its foot in the gap; else the border, the profile's levels (see profileLevels) and the middle, where the sides' ridges
 * meet.
 */
function tilePlaces(t: SurfaceTiles, profile: SurfaceTextureProfile, steps: number) {
  if (profile === "flat") return [0, -t.wall];
  return [...new Set([0, ...profileLevels(profile, steps).map((level) => t.inradius * (1 - level)), t.inradius])];
}

/**
 * Squares and triangles: cut instead of refined, as bricks are along their joints (see sliceBricks) - each family of
 * lines in one cut over its period, so that no fans are cut again. In two steps:
 * 1. Along the places of the wall (see tilePlaces): squares along their rows and across them, on both sides of every
 *    square; triangles along each of their lattice's three families of lines (along the rows and at 60 degrees to
 *    them), half a gap off each line and the wall's places further. A line cut before stays: no quad is laid anew over
 *    it. Then every triangle lies in one band of the wall of each family, where the distance to that side is linear.
 * 2. Where two sides of a tile are about as near - the wall's mitre at a corner, and a pyramid's or a cushion's ridges
 *    to its middle - the height follows the nearer: cut along the line where both are as near, in the triangles near
 *    both. Then the height is linear in every triangle.
 * A round profile gets half of `steps` levels (as bricks), fewer down to 2 when the triangles would not fit `maxTriangles`.
 * `skipBase`: input triangles that surely stay smooth. Parents point at the input mesh.
 */
function sliceTiles(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, maxTriangles: number, skipBase: Uint8Array): { mesh: SurfaceMesh; reduced: boolean; fixed: null } {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const cyl = s.projection === "cylinder";
  const R = layout.radius, [c1, c2] = layout.center;
  const round = cyl ? 2 * Math.PI * R : 0;
  const t = layout.tiles ?? tilesOf(s);
  const triangles = s.pattern === "triangles";
  // Where the grid begins in this plane, as the values take it (see tileValue): round the axis and along it, or along
  // the two axes across the one a flat face is seen along.
  const ou = cyl ? t.around : t.u[i1], ov = cyl ? t.v[ax] : t.v[i2];
  // Every point's place in the unrolled surface from where the grid begins, the change from one point to another across
  // the seam too.
  const unrolled = (m: SurfaceMesh) => {
    const v = m.vertices, n = v.length / 3;
    const U = new Float64Array(n), V = new Float64Array(n), pole = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      if (cyl) {
        if (Math.hypot(v[i * 3 + i1] - c1, v[i * 3 + i2] - c2) < 1e-6) pole[i] = 1;
        U[i] = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * R - ou;
        V[i] = v[i * 3 + ax] - ov;
      } else {
        U[i] = v[i * 3 + i1] - ou;
        V[i] = v[i * 3 + i2] - ov;
      }
    }
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return round ? d - round * Math.round(d / round) : d;
    };
    return { U, V, pole, du, dv: (i: number, j: number) => V[j] - V[i] };
  };
  // Not cut: faces that surely stay smooth, triangles at the axis and - around a cylinder - top and bottom.
  const cuttable = (m: SurfaceMesh, F: ReturnType<typeof unrolled>) => {
    const I = m.indices, T = I.length / 3;
    const out = new Uint8Array(T);
    for (let f = 0; f < T; f += 1) {
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      if (skipBase[m.parents[f]] || F.pole[a] || F.pole[b] || F.pole[c]) continue;
      if (cyl) {
        const n = faceCross(m.vertices, a, b, c);
        const l = Math.hypot(n[0], n[1], n[2]);
        if (l === 0 || Math.abs(n[ax]) / l > 0.8) continue;
      }
      out[f] = 1;
    }
    return out;
  };
  // The families of lines with a unit normal (a, b) in (U, V): across them and along them, per point and from point to
  // point. Squares: across the rows, then along them; triangles: along the rows and at 60 degrees either way.
  const normals: [number, number][] = triangles ? [[0, 1], [SQRT3 / 2, -0.5], [-SQRT3 / 2, -0.5]] : [[0, 1], [1, 0]];
  const family = (F: ReturnType<typeof unrolled>, [a, b]: [number, number]) => {
    const n = F.U.length;
    const across = new Float64Array(n);
    for (let i = 0; i < n; i += 1) across[i] = a * F.U[i] + b * F.V[i];
    return {
      across,
      diff: (p: number, q: number) => a * F.du(p, q) + b * F.dv(p, q),
      along: (p: number, q: number) => -b * F.du(p, q) + a * F.dv(p, q),
    };
  };
  const modulo = (x: number, m: number) => ((x % m) + m) % m;
  const unique = (places: number[], P: number) => {
    const out: number[] = [];
    for (const place of places) {
      const o = modulo(place, P);
      if (!out.some((known) => Math.abs(known - o) < 1e-9 * P || Math.abs(known - o) > P * (1 - 1e-9))) out.push(o);
    }
    return out.sort((x, y) => x - y);
  };
  // Distances inside a tile's border for a wall, as places across a family's lines within their period: a square's
  // sides at 0 and its size, a triangle's half a gap off the lattice's lines on either side.
  const P = triangles ? t.rowHeight : t.period;
  const placesFor = (D: number[]) => unique(D.flatMap((d) => (triangles ? [d + t.gap / 2, -(d + t.gap / 2)] : [d, t.size - d])), P);
  // How near a side of each family a point is, as the distance inside the tile takes it (see tileInside).
  const nearness = (F: ReturnType<typeof unrolled>, k: number) => {
    const n = F.U.length;
    const out = new Float64Array(n);
    const [a, b] = normals[k];
    for (let i = 0; i < n; i += 1) {
      const across = a * F.U[i] + b * F.V[i];
      out[i] = triangles ? lineDistance(across, t.rowHeight) - t.gap / 2 : squareAcross(across, t.period, t.size);
    }
    return out;
  };
  // Where the height follows a side's distance: the wall (flat), or the tile's inside up to its middle.
  const zone: [number, number] = s.profile === "flat" ? [-t.wall, 0] : [0, t.inradius];
  const inZone = (d: number) => d >= zone[0] - TILE_SNAP && d <= zone[1] + TILE_SNAP;
  const cut = (D: number[]) => {
    let cur: SurfaceMesh = mesh;
    const places = placesFor(D);
    // 1. The families of lines, each in one cut; the edges along lines cut before stay.
    for (let k = 0; k < normals.length; k += 1) {
      const F = unrolled(cur);
      const fam = family(F, normals[k]);
      const before = normals.slice(0, k).map((normal) => family(F, normal).diff);
      const keep = before.length ? (p: number, q: number) => before.some((diff) => Math.abs(diff(p, q)) < 1e-9) : null;
      cur = sliceByField(cur, fam.across, fam.diff, P, places, cuttable(cur, F), fam.along, false, keep);
    }
    // 2. The creases where two sides are as near, each pair of families in turn.
    for (let k = 0; k < normals.length; k += 1) {
      for (let j = k + 1; j < normals.length; j += 1) {
        const F = unrolled(cur);
        const dk = nearness(F, k), dj = nearness(F, j);
        const crease = Float64Array.from(dk, (value, i) => value - dj[i]);
        const I = cur.indices;
        const sliced = cuttable(cur, F);
        for (let f = 0; f < sliced.length; f += 1) {
          if (!sliced[f]) continue;
          for (let c = 0; c < 3; c += 1) {
            const i = I[f * 3 + c];
            if (!inZone(dk[i]) || !inZone(dj[i])) {
              sliced[f] = 0;
              break;
            }
          }
        }
        cur = sliceByField(cur, crease, (p, q) => crease[q] - crease[p], 1e6, [0], sliced);
      }
    }
    return cur;
  };
  // What a cut costs, estimated from how many tiles the faces to cut hold: a flat tile about TILE_COST triangles (its
  // walls, and the body's own grid running through it), more with every level of a round profile.
  const open = cuttable(mesh, unrolled(mesh));
  let area = 0;
  for (let f = 0; f < open.length; f += 1) if (open[f]) area += Math.hypot(...faceCross(mesh.vertices, mesh.indices[f * 3], mesh.indices[f * 3 + 1], mesh.indices[f * 3 + 2])) / 2;
  const tiles = area / (triangles ? (t.period * t.rowHeight) / 2 : t.period * t.period);
  const cost = (D: number[]) => tiles * TILE_COST * (D.length / 2) ** 2;
  const rounded = s.profile === "round" || s.profile === "dome";
  const wanted = rounded ? Math.max(2, Math.round(steps / 2)) : steps;
  let count = wanted;
  while (rounded && count > 2 && cost(tilePlaces(t, s.profile, count)) > maxTriangles) count = Math.max(2, Math.floor(count / 2));
  // Far more tiles than the budget holds are not cut at all - the cut ran out of memory on a large vase: the grid stays
  // as it is, coarse.
  if (cost(tilePlaces(t, s.profile, count)) > TILE_CUT_LIMIT * maxTriangles) return { mesh: { ...mesh, limited: true }, reduced: true, fixed: null };
  let out = cut(tilePlaces(t, s.profile, count));
  while (rounded && count > 2 && out.indices.length / 3 > maxTriangles) {
    count = Math.max(2, Math.floor(count / 2));
    out = cut(tilePlaces(t, s.profile, count));
  }
  // Short edges (levels close to a corner) are pulled together here already, once for all depths.
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited || out.indices.length / 3 > maxTriangles);
  return { mesh: out, reduced: count < wanted, fixed: null };
}

/**
 * The plane a cut works in, as surfaceTextureValueAt sees the faces it cuts: round the axis (code -1, plane null), or a
 * straight face cut as a flat one along its axis (see refined: `s` then looks along it) - all round its projection, round
 * a body a top or bottom's. The code is the axis patternValue takes, the plane the axes u and v run along.
 */
function cutPlane(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
  if (s.projection === "cylinder") return { code: -1, plane: null };
  const k = AXIS_INDEX[s.axis], [i1] = acrossAxes(s.axis);
  const code = layout.projection === "allRound" ? (k === 0 ? 1 : k === 1 ? 0 : 3) : layout.projection === "cylinder" ? i1 + 3 : i1;
  return { code, plane: planeAxes(code, s, layout)! };
}

/** The triangles a cut may go through: not of faces that surely stay smooth (`skipBase`), none at the axis, round a body (`ax`) none on a top or bottom. */
function cuttableFaces(m: SurfaceMesh, pole: Uint8Array, skipBase: Uint8Array, ax: number) {
  const I = m.indices, T = I.length / 3;
  const out = new Uint8Array(T);
  for (let f = 0; f < T; f += 1) {
    const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
    if (skipBase[m.parents[f]] || pole[a] || pole[b] || pole[c]) continue;
    if (ax >= 0) {
      const n = faceCross(m.vertices, a, b, c);
      const l = Math.hypot(n[0], n[1], n[2]);
      if (l === 0 || Math.abs(n[ax]) / l > 0.8) continue;
    }
    out[f] = 1;
  }
  return out;
}

/** Where a stone's edge is cut (see stoneCuts): as a share of its rounding, the outline and places on the parabola it rises in, closer at the steep outline. */
function stoneLevels(s: SurfaceTextureSettings, steps: number) {
  const count = s.stoneRound > 0.1 ? Math.max(2, Math.round(steps / 4)) : 1;
  return [0, ...Array.from({ length: count }, (_, j) => ((j + 1) / count) ** 1.5)];
}

/**
 * A natural stone wall, after the grid was refined at the stones' edges (see refineFlanks): cut along every stone's
 * outline and the places of its edge's rounding, as a text is along its letters' walls - on the grid the outline came
 * out in teeth, a point either in the mortar or on the stone. The places are levels of how far inside the outline a point
 * lies over how far its edge is rounded (see stonePoint), which is about linear in the fine triangles at the edge.
 * Only triangles reaching an outline are cut. The points' heights come back with it (`fixed`, NaN off these faces),
 * their edge's rise taken from the cut, not from where the point lies: at a broken stone's corner the measure bends,
 * its straight cut across a triangle runs a little inside the corner, and a point just beyond the cut stood up from it in
 * a spike. `skipBase`: input triangles that surely stay smooth.
 */
function stoneCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, steps: number, maxTriangles: number, skipBase: Uint8Array): { mesh: SurfaceMesh; fixed: Float32Array } {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const { code, plane } = cutPlane(s, layout);
  const v = mesh.vertices, n = v.length / 3;
  const rise = new Float64Array(n), pole = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    let u: number, w: number;
    if (plane) {
      u = v[i * 3 + plane[0]];
      w = v[i * 3 + plane[1]];
    } else {
      if (Math.hypot(v[i * 3 + i1] - layout.center[0], v[i * 3 + i2] - layout.center[1]) < 1e-6) pole[i] = 1;
      u = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius;
      w = v[i * 3 + ax];
    }
    rise[i] = stonePoint(u, w, s, layout, code).rise;
  }
  const levels = stoneLevels(s, steps);
  const top = levels[levels.length - 1];
  const sliced = cuttableFaces(mesh, pole, skipBase, plane ? -1 : ax);
  const I = mesh.indices;
  for (let f = 0; f < sliced.length; f += 1) {
    if (!sliced[f]) continue;
    const a = rise[I[f * 3]], b = rise[I[f * 3 + 1]], c = rise[I[f * 3 + 2]];
    if (Math.max(a, b, c) < 0 || Math.min(a, b, c) > top) sliced[f] = 0;
  }
  const cut = sliceByField(mesh, rise, (p, q) => rise[q] - rise[p], 1e6, levels, sliced, null, true);
  const field = cut.field ?? rise;
  let out: SurfaceMesh = { vertices: cut.vertices, indices: cut.indices, parents: cut.parents };
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited || out.indices.length / 3 > maxTriangles);
  // The heights of the points on these faces, from the cut's rise.
  const w = out.vertices, m = w.length / 3;
  const fixed = new Float32Array(m).fill(NaN);
  const on = cuttableFaces(out, new Uint8Array(m), skipBase, plane ? -1 : ax);
  for (let f = 0; f < on.length; f += 1) {
    if (!on[f]) continue;
    for (let k = 0; k < 3; k += 1) {
      const i = out.indices[f * 3 + k];
      if (!Number.isNaN(fixed[i])) continue;
      const u = plane ? w[i * 3 + plane[0]] : aroundAngle(layout, w[i * 3 + i1], w[i * 3 + i2]) * layout.radius;
      const at = plane ? w[i * 3 + plane[1]] : w[i * 3 + ax];
      fixed[i] = stoneHeight(stonePoint(u, at, s, layout, code), field[i], s);
    }
  }
  return { mesh: out, fixed };
}

/**
 * A natural stone wall's heights at the points refining the fade added after the cuts (see refineTransitions): as the
 * cuts made them over the triangle each was put in (see stoneCuts), not from its own measure. A cut's point on a
 * stone's edge has the cut's rise, which can lie a little off the measure at the point itself; a point put next to it
 * by the fade, measured itself, came out in the mortar - where a broken stone's corner reached into the fade by a smooth
 * top or bottom, it stood up in spikes from the points round it. Splitting and cutting put the new points on the old triangles
 * (behind the old points, see refineTransitions), so the heights there are those of the triangle's corners, in between:
 * the wall keeps the shape it was cut to and the fade only lowers it. A point on a triangle whose corners are not all
 * known (a face not cut) keeps none, as before.
 */
function carryStoneHeights(before: SurfaceMesh, fixed: Float32Array, after: SurfaceMesh): Float32Array {
  const n0 = Math.min(fixed.length, before.vertices.length / 3);
  if (after.vertices.length / 3 <= n0) return fixed;
  const out = carryHeights(before, n0, (i) => (i < n0 ? fixed[i] : NaN), after);
  out.set(fixed.subarray(0, n0));
  return out;
}

/** The heights of the points of `after` from number `n0` on over the triangles of `before`, their corners' from `heightAt` (point, triangle); NaN: none. `away`: points no new one lies near. */
function carryHeights(before: SurfaceMesh, n0: number, heightAt: (i: number, f: number) => number, after: SurfaceMesh, away: (i: number) => boolean = () => false): Float32Array {
  const v = after.vertices, n = v.length / 3;
  const out = new Float32Array(n).fill(NaN);
  // The new points by the 1 mm cell they lie in; then every old triangle with heights at its corners looks in its cells.
  const cell = (x: number) => Math.floor(x) + 4096;
  const key = (a: number, b: number, c: number) => (a * 8192 + b) * 8192 + c;
  const waiting = new Map<number, number[]>();
  for (let j = n0; j < n; j += 1) {
    const k = key(cell(v[j * 3]), cell(v[j * 3 + 1]), cell(v[j * 3 + 2]));
    const list = waiting.get(k);
    if (list) list.push(j);
    else waiting.set(k, [j]);
  }
  const bv = before.vertices, I = before.indices;
  const low = (a: number, b: number, c: number, k: number) => cell(Math.min(bv[a * 3 + k], bv[b * 3 + k], bv[c * 3 + k]) - 1e-6);
  const high = (a: number, b: number, c: number, k: number) => cell(Math.max(bv[a * 3 + k], bv[b * 3 + k], bv[c * 3 + k]) + 1e-6);
  for (let f = 0; f < I.length / 3 && waiting.size; f += 1) {
    const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
    if (away(a) && away(b) && away(c)) continue;
    // Its corners' heights, once a point lies on it. Points added after the cuts and before the fade (a corner's cuts) have none.
    let ha: number | undefined, hb = NaN, hc = NaN;
    const ax = bv[a * 3], ay = bv[a * 3 + 1], az = bv[a * 3 + 2];
    const e0 = [bv[b * 3] - ax, bv[b * 3 + 1] - ay, bv[b * 3 + 2] - az], e1 = [bv[c * 3] - ax, bv[c * 3 + 1] - ay, bv[c * 3 + 2] - az];
    const d00 = e0[0] * e0[0] + e0[1] * e0[1] + e0[2] * e0[2], d01 = e0[0] * e1[0] + e0[1] * e1[1] + e0[2] * e1[2], d11 = e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2];
    const denom = d00 * d11 - d01 * d01;
    if (!(denom > 0)) continue;
    const size = Math.sqrt(Math.max(d00, d11));
    const loX = low(a, b, c, 0), loY = low(a, b, c, 1), loZ = low(a, b, c, 2);
    const hiX = high(a, b, c, 0), hiY = high(a, b, c, 1), hiZ = high(a, b, c, 2);
    for (let x = loX; x <= hiX; x += 1) {
      for (let y = loY; y <= hiY; y += 1) {
        for (let z = loZ; z <= hiZ; z += 1) {
          const k = key(x, y, z);
          const list = waiting.get(k);
          if (!list) continue;
          for (let m = list.length - 1; m >= 0; m -= 1) {
            const j = list[m];
            const p = [v[j * 3] - ax, v[j * 3 + 1] - ay, v[j * 3 + 2] - az];
            const d20 = p[0] * e0[0] + p[1] * e0[1] + p[2] * e0[2], d21 = p[0] * e1[0] + p[1] * e1[1] + p[2] * e1[2];
            const wb = (d11 * d20 - d01 * d21) / denom, wc = (d00 * d21 - d01 * d20) / denom, wa = 1 - wb - wc;
            if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
            // On the triangle itself, not beside it in space (the other side of a thin wall).
            const off = [p[0] - wb * e0[0] - wc * e1[0], p[1] - wb * e0[1] - wc * e1[1], p[2] - wb * e0[2] - wc * e1[2]];
            if (Math.hypot(off[0], off[1], off[2]) > 1e-6 * Math.max(1, size)) continue;
            if (ha === undefined) [ha, hb, hc] = [heightAt(a, f), heightAt(b, f), heightAt(c, f)];
            const height = wa * ha + wb * hb + wc * hc;
            if (Number.isNaN(height)) continue;
            out[j] = height;
            list.splice(m, 1);
          }
          if (!list.length) waiting.delete(k);
        }
      }
    }
  }
  return out;
}

/** At most about this many times the budget may cutting half-timbering cost before it is left uncut (see sliceTimber). */
const TIMBER_CUT_LIMIT = 2;

/**
 * Half-timbering: cut along its beams instead of refined, as tiles are (see sliceTiles) - each family of lines in one
 * cut over its period, so no fans are cut again: the posts, the level beams (sills, plates and rails, all a part's
 * height apart) and the two families of diagonals (braces, crosses and knee braces, each parallel to a part's
 * diagonal: those rising to the right lie `W h / L` apart across them, as do those falling, every knee brace a share of
 * that from a brace's line). Each beam is cut at its face's border and its wall's foot, and along the grain's grooves.
 * The diagonals are cut only near the fields that hold them. The grid the plaster asked for (see targetEdge) stays in
 * between. Far more lines than the budget holds are not cut at all. `skipBase`: input triangles that surely stay
 * smooth. Parents point at the input mesh.
 */
function sliceTimber(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, _steps: number, maxTriangles: number, skipBase: Uint8Array): { mesh: SurfaceMesh; reduced: boolean; fixed: null } {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const cyl = s.projection === "cylinder";
  const R = layout.radius, [c1, c2] = layout.center;
  const round = cyl ? 2 * Math.PI * R : 0;
  // The plane as the values take it (see surfaceTextureValueAt): round the axis, or a straight face's.
  const { code, plane } = cutPlane(s, layout);
  const { posts, storeys, round: around } = timberFrame(s, layout, code);
  const W = posts.cell, parts = s.timberRails + 1, h = storeys.height / parts;
  const r = timberHalf(s, W, h), wall = Math.min(TIMBER_WALL, 0.2 * r);
  const L = Math.hypot(W, h), P = (W * h) / L;
  const unrolled = (m: SurfaceMesh) => {
    const v = m.vertices, n = v.length / 3;
    const U = new Float64Array(n), V = new Float64Array(n), pole = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      if (cyl) {
        if (Math.hypot(v[i * 3 + i1] - c1, v[i * 3 + i2] - c2) < 1e-6) pole[i] = 1;
        U[i] = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * R - posts.origin;
        V[i] = v[i * 3 + ax] - storeys.origin;
      } else {
        U[i] = v[i * 3 + plane![0]] - posts.origin;
        V[i] = v[i * 3 + plane![1]] - storeys.origin;
      }
    }
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return round ? d - round * Math.round(d / round) : d;
    };
    return { U, V, pole, du, dv: (i: number, j: number) => V[j] - V[i] };
  };
  const cuttable = (m: SurfaceMesh, F: ReturnType<typeof unrolled>) => cuttableFaces(m, F.pole, skipBase, cyl ? ax : -1);
  // Across a beam from its middle line: its face's border, its wall's foot and the grain's grooves.
  const grooves = timberGrooves(s.timberGrain);
  const across = [r, r + wall, ...(grooves ? grooves.at.flatMap((at) => [at - grooves.half, at, at + grooves.half]).map((t) => t * r) : [])];
  const modulo = (x: number, m: number) => ((x % m) + m) % m;
  const placesAt = (lines: number[], period: number) => {
    const out: number[] = [];
    for (const line of lines) {
      for (const d of across.flatMap((value) => [-value, value])) {
        const o = modulo(line + d, period);
        if (!out.some((known) => Math.abs(known - o) < 1e-9 * period || Math.abs(known - o) > period * (1 - 1e-9))) out.push(o);
      }
    }
    return out.sort((a, b) => a - b);
  };
  const knees = s.timberBracing === "knee" || s.timberBracing === "mixed";
  // Families: a unit normal in (U, V), the period across, where the lines lie within it, and (diagonals) the fields that hold them.
  const families: { normal: [number, number]; period: number; places: number[]; rising: boolean | null }[] = [
    { normal: [1, 0], period: W, places: placesAt([0], W), rising: null },
    { normal: [0, 1], period: h, places: placesAt([0], h), rising: null },
  ];
  if (s.timberBracing !== "none") {
    families.push({ normal: [h / L, -W / L], period: P, places: placesAt(knees ? [0, TIMBER_KNEE_REACH * P] : [0], P), rising: true });
    families.push({ normal: [h / L, W / L], period: P, places: placesAt(knees ? [0, (1 - TIMBER_KNEE_REACH) * P] : [0], P), rising: false });
  }
  /** How far a point is from the nearest diagonal its field holds, rising or falling (Infinity: none). */
  const diagonal = (u: number, v: number, rising: boolean) => {
    const i = Math.floor(u / W), x = u - i * W;
    const k = Math.floor(v / storeys.height), y = v - k * storeys.height;
    const q = Math.min(parts - 1, Math.floor(y / h)), yq = y - q * h;
    const style = storeys.count > 0 && (k < 0 || k >= storeys.count) ? TIMBER_OPEN : timberStyle(i, posts.count, s.timberBracing, around);
    let d = Infinity;
    if (rising && (style === TIMBER_RISING || (style === TIMBER_CROSS && q === 0))) d = Math.abs(x * h - yq * W) / L;
    if (!rising && (style === TIMBER_FALLING || (style === TIMBER_CROSS && q === 0))) d = Math.abs(x * h + yq * W - W * h) / L;
    if (style === TIMBER_KNEE && q === parts - 1) {
      d = Math.min(d, rising ? Math.abs(x * h - yq * W + (1 - TIMBER_KNEE_REACH) * W * h) / L : Math.abs(x * h + yq * W - (2 - TIMBER_KNEE_REACH) * W * h) / L);
    }
    return d;
  };
  // What cutting costs, estimated: the lines' length over the faces to cut, about three triangles per grid edge along them.
  const open = cuttable(mesh, unrolled(mesh));
  let area = 0, count = 0;
  for (let f = 0; f < open.length; f += 1) {
    if (!open[f]) continue;
    area += Math.hypot(...faceCross(mesh.vertices, mesh.indices[f * 3], mesh.indices[f * 3 + 1], mesh.indices[f * 3 + 2])) / 2;
    count += 1;
  }
  const grid = count ? Math.min(Math.sqrt(area / (0.433 * count)), Math.min(W, h)) : W;
  const lines = families.reduce((sum, family) => sum + (family.places.length / family.period) * (family.rising === null ? 1 : 0.5), 0);
  if ((3 * area * lines) / grid > TIMBER_CUT_LIMIT * maxTriangles) return { mesh: { ...mesh, limited: true }, reduced: true, fixed: null };
  let out: SurfaceMesh = mesh;
  for (let k = 0; k < families.length; k += 1) {
    const F = unrolled(out);
    const [a, b] = families[k].normal;
    const field = new Float64Array(F.U.length);
    for (let i = 0; i < field.length; i += 1) field[i] = a * F.U[i] + b * F.V[i];
    const diff = (p: number, q: number) => a * F.du(p, q) + b * F.dv(p, q);
    const sliced = cuttable(out, F);
    const rising = families[k].rising;
    if (rising !== null) {
      // Diagonals only near the fields that hold them: a triangle within a beam and its longest edge of one.
      const v = out.vertices, I = out.indices;
      const near = Float64Array.from(F.U, (u, i) => diagonal(u, F.V[i], rising));
      for (let f = 0; f < sliced.length; f += 1) {
        if (!sliced[f]) continue;
        const [p, q, c] = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
        const longest = Math.sqrt(Math.max(...[[p, q], [q, c], [c, p]].map(([e, g]) => (v[e * 3] - v[g * 3]) ** 2 + (v[e * 3 + 1] - v[g * 3 + 1]) ** 2 + (v[e * 3 + 2] - v[g * 3 + 2]) ** 2)));
        if (Math.min(near[p], near[q], near[c]) > r + wall + longest) sliced[f] = 0;
      }
    }
    const before = families.slice(0, k).map(({ normal: [x, y] }) => (p: number, q: number) => x * F.du(p, q) + y * F.dv(p, q));
    const keep = before.length ? (p: number, q: number) => before.some((d) => Math.abs(d(p, q)) < 1e-9) : null;
    out = sliceByField(out, field, diff, families[k].period, families[k].places, sliced, (p, q) => -b * F.du(p, q) + a * F.dv(p, q), false, keep);
  }
  // Short edges (lines close to each other where beams meet) are pulled together here already, once for all depths.
  for (let pass = 0; pass < 12; pass += 1) {
    const c = collapseShortEdges(out.vertices, out.indices, SURFACE_MIN_EDGE);
    if (c.merged === 0 || !c.faces) break;
    const parents = out.parents;
    out = { vertices: out.vertices, indices: c.indices, parents: Uint32Array.from(c.faces, (f) => parents[f]) };
  }
  out.limited = Boolean(mesh.limited || out.indices.length / 3 > maxTriangles);
  return { mesh: out, reduced: false, fixed: null };
}

const FLANK_JUMP = 0.3;
const FLANK_ROUNDS = 3;
/** An image once is refined finer across an edge whose ends' grey values differ by this much (an outline in the image). */
const ONCE_JUMP = 0.25;
/** An image once is not refined below this edge (mm), its outlines not below half of it: a 0.4 mm nozzle prints no finer. */
const ONCE_MIN_EDGE = 0.15;

/**
 * Refine the flanks: where the pattern value jumps by more than FLANK_JUMP along an edge (the rim
 * of a bump or a joint), split further down to `fineEdge`, over a few rounds, each time only at
 * the points still on a flank. Faces whose normal points along a cylinder's axis (top, bottom)
 * stay out: the pattern runs together into rays there and stays smooth anyway - unless they were
 * picked, and the pattern lies flat on them (SurfaceTextureLayout.flatCaps).
 */
function refineFlanks(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, fineEdge: number, maxTriangles: number, skipBase: Uint8Array | null = null): SurfaceMesh {
  let cur = mesh;
  const fine2 = (fineEdge * 1.01) ** 2;
  const ax = AXIS_INDEX[s.axis];
  for (let round = 0; round < FLANK_ROUNDS; round += 1) {
    const v = cur.vertices;
    const I = cur.indices;
    const n = v.length / 3;
    const { normals } = normalsAndCreases(v, I, 90);
    const values = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      // Wood and bark show their rings on the ends, and a gentle roof its tiles: those are refined too.
      if (s.projection === "cylinder" && !layout.flatCaps && s.pattern !== "wood" && s.pattern !== "bark" && s.pattern !== "roof" && Math.abs(normals[i * 3 + ax]) > 0.8) values[i] = NaN;
      else values[i] = surfaceTextureValueAt(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2], s, layout);
    }
    const flags = new Uint8Array(n);
    let any = false;
    for (let t = 0; t < I.length; t += 3) {
      // Faces cut already (all round on a straight face) are exact.
      if (skipBase && skipBase[cur.parents[t / 3]]) continue;
      for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) {
        const dx = v[a * 3] - v[b * 3], dy = v[a * 3 + 1] - v[b * 3 + 1], dz = v[a * 3 + 2] - v[b * 3 + 2];
        if (dx * dx + dy * dy + dz * dz <= fine2) continue;
        if (Math.abs(values[a] - values[b]) > FLANK_JUMP) {
          flags[a] = 1;
          flags[b] = 1;
          any = true;
        }
      }
    }
    if (!any) break;
    const next = subdivide(cur, fineEdge, maxTriangles, null, flags);
    if (next.indices.length === cur.indices.length) break;
    const parents = Uint32Array.from(next.parents, (f) => cur.parents[f]);
    cur = { vertices: next.vertices, indices: next.indices, parents, limited: cur.limited || next.limited };
    if (next.limited) break;
  }
  return cur;
}

/**
 * Bark and wood: their furrows, marks and rings cross the grid at any slant, and a vertex is either in a furrow or not:
 * its rim came out in steps of the grid. Their values are smoothed over each point's neighbours this many times
 * (half its own, half its neighbours' mean) - softened to the mesh, as an image is (see textureImage). Bark cut along its
 * levels (see barkLevelCuts) is not: only where the budget left it uncut.
 */
const SMOOTHED_PASSES: Partial<Record<SurfaceTexturePattern, number>> = { bark: 3, wood: 1 };

/**
 * When the triangle budget made the grid coarser than the edge the pattern asked for (see refined), its finest marks
 * fall between the points and the grid's rows show through - where the rows were split the other way round, as a line
 * across the body. Smoothing over the neighbours follows the rows too; instead each point takes the mean of the pattern on
 * a small circle round it in the surface, this share of the grid's edge wide, the same in every direction.
 */
const LIMITED_BLUR = 0.5;
/**
 * Bark: its finest marks (a crack across a ridge, a lenticel) are about as fine as the grid. Taken at the points
 * alone, a mark fell on one point and missed the next, and the furrows' rims came out in steps and spikes: each point
 * takes the mean on a circle this share of the grid's edge wide (see circleValue), always - the same wherever the grid
 * was refined, unlike smoothing over the neighbours.
 */
const BARK_BLUR = 0.5;

/**
 * Topographic: a contour line is only a few points of the grid wide and crosses it at every slant. Taken at the points
 * alone, its flanks came out in the grid's steps; each point takes the mean on a circle this share of the grid's edge
 * wide (see circleValue), as bark does.
 */
const TOPO_BLUR = 0.5;

/** The pattern's value at a point for a normal: the mean on a circle `blur` mm wide round it in the surface, and at it. */
function circleValue(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, blur: number) {
  let value = surfaceTextureValueAt(x, y, z, nx, ny, nz, s, layout);
  if (!(blur > 0)) return value;
  // Two directions in the surface, then six points round the circle.
  const h = Math.abs(nx) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let ax = ny * h[2] - nz * h[1], ay = nz * h[0] - nx * h[2], az = nx * h[1] - ny * h[0];
  const al = Math.hypot(ax, ay, az) || 1;
  ax /= al; ay /= al; az /= al;
  const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
  for (let k = 0; k < 6; k += 1) {
    const c = Math.cos((k * Math.PI) / 3) * blur, sn = Math.sin((k * Math.PI) / 3) * blur;
    value += surfaceTextureValueAt(x + c * ax + sn * bx, y + c * ay + sn * by, z + c * az + sn * bz, nx, ny, nz, s, layout);
  }
  return value / 7;
}

/**
 * Each point's value on its circle (see circleValue) - or as `known` has it, for its first points - then smoothed over its
 * neighbours `passes` times - only those facing about its way: over a sharp edge a log's end took its bark's deep
 * furrows, and its rim came out in teeth.
 */
function smoothedValues(state: RefinedState, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, passes: number, blur = 0, known: Float32Array | null = null) {
  const v = state.mesh.vertices, d = state.directions, n = v.length / 3;
  let cur = new Float32Array(n);
  for (let i = 0; i < n; i += 1) cur[i] = known && i < known.length ? known[i] : circleValue(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], d[i * 3], d[i * 3 + 1], d[i * 3 + 2], s, layout, blur);
  const { start, nb } = state.adj;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      let sum = 0, count = 0;
      for (let k = start[i]; k < start[i + 1]; k += 1) {
        const j = nb[k];
        if (d[i * 3] * d[j * 3] + d[i * 3 + 1] * d[j * 3 + 1] + d[i * 3 + 2] * d[j * 3 + 2] < SMOOTH_ALONG) continue;
        sum += cur[j];
        count += 1;
      }
      next[i] = count ? 0.5 * cur[i] + (0.5 * sum) / count : cur[i];
    }
    cur = next;
  }
  return cur;
}

/** Neighbours smoothed over face about the same way: the cosine between their directions (about 35 degrees). */
const SMOOTH_ALONG = 0.82;

/** How far the origin lies from the segment from (px, py) to (qx, qy). */
function segmentReach(px: number, py: number, qx: number, qy: number) {
  const dx = qx - px, dy = qy - py;
  const length = dx * dx + dy * dy;
  const along = length > 0 ? Math.min(1, Math.max(0, -(px * dx + py * dy) / length)) : 0;
  return Math.hypot(px + along * dx, py + along * dy);
}

/**
 * Whether a point (screen frame) lies in a closed body given as triangles in the inside frame, for a
 * mask of any shape. A ray from the point straight up (screen z) is counted against the triangles
 * above it, each crossing counted with the way the triangle faces (up or down): the point is inside
 * where the count is not zero, so a tube's bore stays outside, and where the parts of a group
 * overlap, the overlap still counts as inside. A body wound the other way round gives the same.
 * The triangles are sorted into a grid of columns first, so a point looks only at the few in its
 * column. A point on the surface counts as inside, as on a convex mask's face: it is tried again a
 * hair to each side, since the faces of a textured body and of a mask made to fit it often lie on
 * each other.
 */
export function solidInsideTest(triangles: number[]) {
  const count = Math.floor(triangles.length / 9);
  // Into the screen frame: (x, y, z) -> (x, -z, y).
  const t = new Float64Array(count * 9);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < count * 3; i += 1) {
    const x = triangles[i * 3], y = -triangles[i * 3 + 2], z = triangles[i * 3 + 1];
    t[i * 3] = x; t[i * 3 + 1] = y; t[i * 3 + 2] = z;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const side = Math.max(1, Math.min(128, Math.ceil(Math.sqrt(count))));
  const cellX = Math.max((maxX - minX) / side, 1e-9), cellY = Math.max((maxY - minY) / side, 1e-9);
  const cellOf = (value: number, min: number, size: number) => Math.min(side - 1, Math.max(0, Math.floor((value - min) / size)));
  const cells: number[][] = Array.from({ length: side * side }, () => []);
  // The highest point of each triangle: one wholly below a point is never crossed by the ray going up from it.
  const topZ = new Float64Array(count);
  // How steeply each triangle climbs, seen from above (its rise per mm sideways); Infinity for one standing upright.
  const climb = new Float64Array(count);
  for (let k = 0; k < count; k += 1) {
    const o = k * 9;
    // A triangle with two corners on one spot seen from above (the walls of a body drawn straight up, a tube's or a frame's)
    // is never counted by `winding`: no ray goes through it at all (see sideOf; round 40). Left out of the grid.
    if ((t[o] === t[o + 3] && t[o + 1] === t[o + 4]) || (t[o + 3] === t[o + 6] && t[o + 4] === t[o + 7]) || (t[o + 6] === t[o] && t[o + 7] === t[o + 1])) continue;
    topZ[k] = Math.max(t[o + 2], t[o + 5], t[o + 8]);
    const ux = t[o + 3] - t[o], uy = t[o + 4] - t[o + 1], uz = t[o + 5] - t[o + 2];
    const vx = t[o + 6] - t[o], vy = t[o + 7] - t[o + 1], vz = t[o + 8] - t[o + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    climb[k] = nz === 0 ? Infinity : Math.hypot(nx, ny) / Math.abs(nz);
    const x0 = cellOf(Math.min(t[o], t[o + 3], t[o + 6]), minX, cellX), x1 = cellOf(Math.max(t[o], t[o + 3], t[o + 6]), minX, cellX);
    const y0 = cellOf(Math.min(t[o + 1], t[o + 4], t[o + 7]), minY, cellY), y1 = cellOf(Math.max(t[o + 1], t[o + 4], t[o + 7]), minY, cellY);
    for (let gx = x0; gx <= x1; gx += 1) for (let gy = y0; gy <= y1; gy += 1) cells[gy * side + gx].push(k);
  }
  // Which side of the edge from (px, py) to (qx, qy) the ray lies on (both relative to the ray). A ray exactly on the
  // edge is given to one side by the edge's direction, so of two triangles sharing that edge, exactly one counts it.
  const sideOf = (px: number, py: number, qx: number, qy: number) => {
    const cross = px * qy - py * qx;
    if (cross !== 0) return cross > 0;
    return qy > py || (qy === py && qx < px);
  };
  const winding = (x: number, y: number, pz: number) => {
    if (x < minX || x > maxX || y < minY || y > maxY) return 0;
    let wound = 0;
    // A triangle wholly below the point is not crossed: the height it is crossed at lies between its corners' (the
    // weights are all of one sign there), give or take a few units in the last place - far less than this margin.
    const below = pz - 1e-9 * (1 + Math.abs(pz));
    for (const k of cells[cellOf(y, minY, cellY) * side + cellOf(x, minX, cellX)]) {
      if (topZ[k] < below) continue;
      const o = k * 9;
      const ax = t[o] - x, ay = t[o + 1] - y, bx = t[o + 3] - x, by = t[o + 4] - y, cx = t[o + 6] - x, cy = t[o + 7] - y;
      // The ray goes through the triangle when it lies on the same side of all three edges; which side says which
      // way the triangle faces, seen along the ray.
      const u = sideOf(bx, by, cx, cy), v = sideOf(cx, cy, ax, ay), w = sideOf(ax, ay, bx, by);
      if (u !== v || v !== w) continue;
      const eu = bx * cy - by * cx, ev = cx * ay - cy * ax, ew = ax * by - ay * bx;
      const sum = eu + ev + ew;
      if (sum === 0) continue;
      const z = (eu * t[o + 2] + ev * t[o + 5] + ew * t[o + 8]) / sum;
      if (z > pz) wound += u ? 1 : -1;
    }
    return wound;
  };
  // On a face, a step across it finds the inside; on an edge or a corner, only a step off every face at once does, so
  // the eight steps to the corners of a little cube round the point are tried as well.
  const hair = 1e-4;
  const steps: number[][] = [[0, 0, hair], [0, 0, -hair], [hair, 0, 0], [-hair, 0, 0], [0, hair, 0], [0, -hair, 0]];
  for (const sx of [-hair, hair]) for (const sy of [-hair, hair]) for (const sz of [-hair, hair]) steps.push([sx, sy, sz]);
  // Whether a step of a hair can change the count at all (round 40): a point inside the mask's box but well clear of its
  // surface - in a tube's bore, inside a frame - got the same 0 fourteen times more. Only where a step could carry the
  // ray across the edge of a triangle seen from above, or the point through a triangle, are the steps tried. Each step
  // moves the point by at most `reach` sideways and `hair` up or down; the margins are wide against rounding.
  const reach = hair * Math.SQRT2 * 1.01;
  const near = (x: number, y: number, pz: number) => {
    // Off the box seen from above by more than a step: every step is off it too, and counts nothing.
    if (x < minX - reach || x > maxX + reach || y < minY - reach || y > maxY + reach) return false;
    // Steps that land in another column or past the box's edge look at other triangles: tried.
    if (x - reach < minX || x + reach > maxX || y - reach < minY || y + reach > maxY) return true;
    const column = cellOf(y, minY, cellY) * side + cellOf(x, minX, cellX);
    if (cellOf(x - reach, minX, cellX) !== cellOf(x + reach, minX, cellX) || cellOf(y - reach, minY, cellY) !== cellOf(y + reach, minY, cellY)) return true;
    const low = pz - hair * 1.01 - 1e-9 * (1 + Math.abs(pz));
    for (const k of cells[column]) {
      // Wholly below every step: crossed by none.
      if (topZ[k] < low) continue;
      const o = k * 9;
      const ax = t[o] - x, ay = t[o + 1] - y, bx = t[o + 3] - x, by = t[o + 4] - y, cx = t[o + 6] - x, cy = t[o + 7] - y;
      // An edge within a step of the point: a step may cross it.
      if (segmentReach(ax, ay, bx, by) <= reach || segmentReach(bx, by, cx, cy) <= reach || segmentReach(cx, cy, ax, ay) <= reach) return true;
      const eu = bx * cy - by * cx, ev = cx * ay - cy * ax, ew = ax * by - ay * bx;
      const sum = eu + ev + ew;
      // A sliver seen from above (its area lost in rounding): tried rather than trusted.
      const span = Math.max(Math.abs(ax), Math.abs(ay), Math.abs(bx), Math.abs(by), Math.abs(cx), Math.abs(cy));
      if (Math.abs(sum) <= 1e-6 * span * span) return true;
      // Clear of every edge, the point lies inside the triangle seen from above for every step or for none.
      if (!((eu > 0 && ev > 0 && ew > 0) || (eu < 0 && ev < 0 && ew < 0))) continue;
      // Inside: the crossing's height moves with the step by at most the climb over `reach`, the point's by `hair`.
      const z = (eu * t[o + 2] + ev * t[o + 5] + ew * t[o + 8]) / sum;
      if (!(Math.abs(z - pz) > (climb[k] * reach + hair) * 1.01 + 1e-9 * (1 + Math.abs(pz)))) return true;
    }
    return false;
  };
  return (x: number, y: number, z: number) => {
    if (winding(x, y, z) !== 0) return true;
    if (!near(x, y, z)) return false;
    for (const [dx, dy, dz] of steps) if (winding(x + dx, y + dy, z + dz) !== 0) return true;
    return false;
  };
}

/**
 * Whether the masks keep a point smooth (screen frame), or null without masks. A point on a mask's
 * face counts as inside it. Inside any "exclude" mask it stays smooth; with any "only" mask, it
 * stays smooth unless it lies in one of those.
 */
export function maskTest(masks: SurfaceTextureMask[]) {
  if (!masks.length) return null;
  // Into the screen frame: (x, y, z) -> (x, -z, y), for the normal as for a point; the offset stays.
  const screen = masks.map(({ mode, planes, triangles, box }) => {
    const out = new Float64Array(planes.length);
    for (let k = 0; k < planes.length; k += 4) {
      out[k] = planes[k];
      out[k + 1] = -planes[k + 2];
      out[k + 2] = planes[k + 1];
      out[k + 3] = planes[k + 3];
    }
    // The box turns the same way: x stays, the inside z becomes minus y, the inside y becomes z.
    const bounds = box ? [box[0], -box[5], box[1], box[3], -box[2], box[4]] : [-Infinity, -Infinity, -Infinity, Infinity, Infinity, Infinity];
    return { mode, planes: out, solid: triangles?.length ? solidInsideTest(triangles) : null, bounds };
  });
  const hasOnly = screen.some((mask) => mask.mode === "only");
  const inside = ({ planes, solid, bounds }: (typeof screen)[number], x: number, y: number, z: number) => {
    const tolerance = 1e-6;
    if (x < bounds[0] - tolerance || y < bounds[1] - tolerance || z < bounds[2] - tolerance || x > bounds[3] + tolerance || y > bounds[4] + tolerance || z > bounds[5] + tolerance) return false;
    if (solid) return solid(x, y, z);
    for (let k = 0; k < planes.length; k += 4) if (planes[k] * x + planes[k + 1] * y + planes[k + 2] * z - planes[k + 3] > tolerance) return false;
    return true;
  };
  return (x: number, y: number, z: number) => {
    let inOnly = false;
    for (const mask of screen) {
      if (!inside(mask, x, y, z)) continue;
      if (mask.mode === "exclude") return true;
      inOnly = true;
    }
    return hasOnly && !inOnly;
  };
}

/* ------------------------------------------------------------------ */
/* Applying                                                            */
/* ------------------------------------------------------------------ */

type RefinedState = {
  key: string;
  mesh: SurfaceMesh;
  normals: Float64Array;
  /** The direction each point moves along (see interpolatedNormals). */
  directions: Float64Array;
  /** How far and where it moves for a depth of 1: the direction, on a sharp edge where the moved faces meet (see creaseMoves). */
  moves: Float64Array;
  crease: Uint8Array;
  down: Float64Array;
  up: Float64Array;
  adj: Adjacency;
  edge: number;
  crossMax: number;
  limited: boolean;
  slice: { smoothFace: Uint8Array } | null;
  /** Text: the value per point (0 smooth, 1 the full depth), the mesh cut along the letters' walls, and the points torn. */
  /** A text's or an image's once values at the points, how many tear, and (an image) which points lie in its box. */
  text?: { values: Float32Array; torn: number; inside?: Uint8Array | null } | null;
  /** Bumps laid anew: the value of their points (NaN: from the pattern), by point number; points added later have none. */
  fixed?: Float32Array | null;
  /** Per input triangle: the axis (0, 1, 2) of the straight face it was cut on as flat (all round on an angular body), else 255. */
  straightAxis?: Uint8Array | null;
};

export type SurfaceTextureStats = {
  triangles: number;
  /** The triangle budget made the grid coarser than the detail asked for. */
  limited: boolean;
  /** Around a cylinder: how many grooves or cells go round. */
  around: number | null;
  /** The spacing as made (rounded around a cylinder), and how far it differs on the narrowest and widest wall. */
  spacing: number;
  spacingMin: number | null;
  spacingMax: number | null;
  /** Nothing got the pattern: mostly a side is switched off that makes up the body. */
  nothing: boolean;
  /** Inward from both sides: a plate thinner than twice the depth is pierced. */
  tooDeep: boolean;
  /** Points held on the bed instead of sinking below it. */
  bedClamped: number;
  /** What was dropped or repaired while reading the body. */
  removed: SurfaceBase["removed"];
  /** Cracks: how many lines (branches count) and how long they are together, mm; null for the other patterns. */
  cracks: { lines: number; length: number } | null;
  /**
   * Text: whether letters came onto the body, and how many points of them lie where two ways round a corner met and do
   * not agree (the text tears there, as a label would); null for the other patterns.
   */
  text: { placed: boolean; torn: number } | null;
  /** An image once: whether its box came onto the body, and how many of its points tear over a corner; null otherwise. */
  image: { placed: boolean; torn: number } | null;
  /** Bricks: how many courses fit the height and how high each is as made, mm; null for the other patterns. */
  bricks: { courses: number; height: number } | null;
  /** Squares and triangles: their size and their gap as made (rounded round a body), mm; null for the other patterns. */
  tiles: { size: number; gap: number } | null;
  /**
   * Half-timbering: how many storeys fit the height and how high each is, and a panel's width as made (round the body; else
   * along x all round, along the first axis across flat), mm; null for the other patterns.
   */
  timber: { storeys: number; height: number; panel: number } | null;
  /** How the pattern was laid on: what "auto" chose, or what was asked for. */
  projection: Exclude<SurfaceTextureProjection, "auto">;
};

export type SurfaceTextureResult = {
  /** Points in the editor's inside frame (unused points may be among them), and triangles over them. */
  vertices: Float64Array;
  indices: Uint32Array;
  stats: SurfaceTextureStats;
  /** Cracks with gold: the closed body filling their notch, in the same frame; null otherwise. */
  fill: { vertices: Float64Array; indices: Uint32Array } | null;
  /**
   * The pattern as a part of its own (patternPart), closed, in the same frame: raised, what stands out of the body as
   * it was - its bottom on the body's surface, its top the textured surface -; cut in, what was cut away - its bottom
   * the notch's floor, its top the surface as it was. Null otherwise, or when nothing moved.
   */
  part: { vertices: Float64Array; indices: Uint32Array } | null;
  /** The body under the part when only tufting's buttons are it (tuftButtonPart): the cushions, with a seat where each button goes. Null otherwise. */
  under: { vertices: Float64Array; indices: Uint32Array } | null;
};

export type SurfaceTextureOptions = {
  /** A quicker, coarser result for showing while the settings change. */
  preview?: boolean;
  maxTriangles?: number;
};

/* ------------------------------------------------------------------ */
/* Picked faces                                                        */
/* ------------------------------------------------------------------ */

/** The closest point of triangle a-b-c to p (Ericson, Real-Time Collision Detection 5.1.5), as its squared distance. */
function triangleDistance2(p: number[], a: number[], b: number[], c: number[]) {
  const sub = (u: number[], w: number[]) => [u[0] - w[0], u[1] - w[1], u[2] - w[2]];
  const dot = (u: number[], w: number[]) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  let q: number[];
  if (d1 <= 0 && d2 <= 0) q = a;
  else {
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) q = b;
    else if (d6 >= 0 && d5 <= d6) q = c;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
      const denom = d1 - d3;
      const t = denom > 0 ? d1 / denom : 0;
      q = [a[0] + t * ab[0], a[1] + t * ab[1], a[2] + t * ab[2]];
    } else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
      const denom = d2 - d6;
      const t = denom > 0 ? d2 / denom : 0;
      q = [a[0] + t * ac[0], a[1] + t * ac[1], a[2] + t * ac[2]];
    } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
      const denom = d4 - d3 + (d5 - d6);
      const t = denom > 0 ? (d4 - d3) / denom : 0;
      q = [b[0] + t * (c[0] - b[0]), b[1] + t * (c[1] - b[1]), b[2] + t * (c[2] - b[2])];
    } else {
      const sum = va + vb + vc;
      if (sum > 0) {
        const denom = 1 / sum, v = vb * denom, w = vc * denom;
        q = [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
      } else {
        q = a;
      }
    }
  }
  const d = sub(p, q);
  return dot(d, d);
}

/**
 * How tightly the body bends at each input triangle: the largest bend per mm from it to the triangles sharing a
 * corner with it over smooth edges (bending by less than `cosLimit`), from middle to middle. A cylinder's mantle of
 * radius r gives about 1/r, a fillet of 1 mm about 1, a flat face 0. Corners rather than edges: in a row of a round
 * split into triangles, every other one has no edge to the next row and would pass for flat.
 */
function triangleCurvatures(base: SurfaceBase, normals: Float64Array, cosLimit: number) {
  const v = base.vertices, I = base.indices, T = I.length / 3;
  const centers = new Float64Array(T * 3);
  let corners = v.length / 3;
  for (let t = 0; t < T; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      centers[t * 3 + k] = (v[I[t * 3] * 3 + k] + v[I[t * 3 + 1] * 3 + k] + v[I[t * 3 + 2] * 3 + k]) / 3;
      if (I[t * 3 + k] >= corners) corners = I[t * 3 + k] + 1;
    }
  }
  // Triangles by corner in flat lists (a Map with a small list per corner took most of the time on a large mesh).
  const start = new Int32Array(corners + 1);
  for (let i = 0; i < I.length; i += 1) start[I[i] + 1] += 1;
  for (let c = 0; c < corners; c += 1) start[c + 1] += start[c];
  const fill = start.slice(0, corners);
  const around = new Int32Array(I.length);
  for (let i = 0; i < I.length; i += 1) around[fill[I[i]]++] = (i - (i % 3)) / 3;
  const curvatures = new Float64Array(T);
  // A pair of triangles bends the same from either side: each pair once (two sharing an edge meet at two corners).
  const met = new Int32Array(T).fill(-1);
  for (let t = 0; t < T; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const c = I[t * 3 + k];
      for (let j = start[c]; j < start[c + 1]; j += 1) {
        const u = around[j];
        if (u <= t || met[u] === t) continue;
        met[u] = t;
        const cos = normals[t * 3] * normals[u * 3] + normals[t * 3 + 1] * normals[u * 3 + 1] + normals[t * 3 + 2] * normals[u * 3 + 2];
        if (cos < cosLimit) continue;
        const distance = Math.hypot(centers[t * 3] - centers[u * 3], centers[t * 3 + 1] - centers[u * 3 + 1], centers[t * 3 + 2] - centers[u * 3 + 2]);
        if (distance > 1e-9) {
          const bend = Math.acos(Math.min(1, cos)) / distance;
          curvatures[t] = Math.max(curvatures[t], bend);
          curvatures[u] = Math.max(curvatures[u], bend);
        }
      }
    }
  }
  return curvatures;
}

/**
 * The body's faces: every input triangle (screen frame) numbered by the face it lies on - the region reached from it
 * over edges that bend by less than `edgeAngle` (a box's side, a cylinder's mantle or its top). A fillet bends softly
 * but tightly: where a round of a radius under a tenth of the body's size meets a face more than four times flatter,
 * that is an edge too, so a filleted cup's mantle stays apart from its rim, its inside and its bottom (#1043).
 * `count` faces.
 */
export function surfaceTextureFaceIds(base: SurfaceBase, edgeAngle: number) {
  const I = base.indices, T = I.length / 3;
  const normals = surfaceFaceNormals(base);
  // Triangles by edge, for walking over to the neighbours.
  const byEdge = trianglesByEdge(I);
  const { edgeOf, start, list } = byEdge;
  const cosLimit = Math.cos((edgeAngle * Math.PI) / 180);
  const curvatures = triangleCurvatures(base, normals, cosLimit);
  const tight = 10 / Math.max(base.size[0], base.size[1], base.size[2], 1e-9);
  const rounded = (t: number, u: number) => {
    const high = Math.max(curvatures[t], curvatures[u]), low = Math.min(curvatures[t], curvatures[u]);
    return high > tight && high > 4 * low;
  };
  const ids = new Int32Array(T).fill(-1);
  // Each triangle waits once at most.
  const queue = new Int32Array(T);
  let count = 0;
  for (let first = 0; first < T; first += 1) {
    if (ids[first] >= 0) continue;
    ids[first] = count;
    queue[0] = first;
    let waiting = 1;
    while (waiting) {
      const t = queue[--waiting];
      for (let k = 0; k < 3; k += 1) {
        const e = edgeOf[t * 3 + k];
        for (let j = start[e]; j < start[e + 1]; j += 1) {
          const u = list[j];
          if (ids[u] >= 0) continue;
          if (normals[t * 3] * normals[u * 3] + normals[t * 3 + 1] * normals[u * 3 + 1] + normals[t * 3 + 2] * normals[u * 3 + 2] < cosLimit) continue;
          if (rounded(t, u)) continue;
          ids[u] = count;
          queue[waiting++] = u;
        }
      }
    }
    count += 1;
  }
  return mergeSmallRoundedPatches(base, ids, count, normals, byEdge, cosLimit);
}

/**
 * The triangles at each edge in flat lists (a Map with a small list per edge took most of the time on a large mesh):
 * the edges numbered as they first come, `edgeOf` each triangle's three, and edge e's triangles `list` from `start[e]`
 * to `start[e + 1]`, in their order. `first`: the corner of a triangle (3 t + k) an edge first came at.
 */
function trianglesByEdge(I: Uint32Array) {
  const T = I.length / 3;
  const table = new EdgeTable(T * 2);
  const edgeOf = new Int32Array(T * 3), first = new Int32Array(T * 3), start = new Int32Array(T * 3 + 1);
  let count = 0;
  for (let t = 0; t < T; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = I[t * 3 + k], b = I[t * 3 + ((k + 1) % 3)];
      let e = table.get(a, b);
      if (e < 0) {
        e = count++;
        table.set(a, b, e);
        first[e] = t * 3 + k;
      }
      edgeOf[t * 3 + k] = e;
      start[e + 1] += 1;
    }
  }
  for (let e = 0; e < count; e += 1) start[e + 1] += start[e];
  const fill = start.slice(0, count);
  const list = new Int32Array(T * 3);
  for (let i = 0; i < edgeOf.length; i += 1) list[fill[edgeOf[i]]++] = (i - (i % 3)) / 3;
  return { count, edgeOf, first, start, list };
}

/**
 * Faces split off only by the rounding rule that stay small all round (a box under a quarter of the body's size) are
 * no fillet but bumps on a rough or scanned body: each goes back to the face it shares most smooth edge with, so a
 * picked face does not leave specks without pattern. A fillet runs along its edge and keeps its own face.
 */
function mergeSmallRoundedPatches(base: SurfaceBase, ids: Int32Array, count: number, normals: Float64Array, byEdge: ReturnType<typeof trianglesByEdge>, cosLimit: number) {
  const v = base.vertices, I = base.indices, T = I.length / 3;
  const lo = new Float64Array(count * 3).fill(Infinity), hi = new Float64Array(count * 3).fill(-Infinity);
  const sizes = new Int32Array(count);
  for (let t = 0; t < T; t += 1) {
    const f = ids[t];
    sizes[f] += 1;
    for (let c = 0; c < 3; c += 1) {
      for (let k = 0; k < 3; k += 1) {
        const value = v[I[t * 3 + c] * 3 + k];
        lo[f * 3 + k] = Math.min(lo[f * 3 + k], value);
        hi[f * 3 + k] = Math.max(hi[f * 3 + k], value);
      }
    }
  }
  const limit = 0.25 * Math.max(base.size[0], base.size[1], base.size[2]);
  const small = (f: number) => Math.hypot(hi[f * 3] - lo[f * 3], hi[f * 3 + 1] - lo[f * 3 + 1], hi[f * 3 + 2] - lo[f * 3 + 2]) < limit;
  // Smooth edge length shared between two faces.
  const shared = new Map<number, Map<number, number>>();
  for (let e = 0; e < byEdge.count; e += 1) {
    if (byEdge.start[e + 1] - byEdge.start[e] !== 2) continue;
    const t = byEdge.list[byEdge.start[e]], u = byEdge.list[byEdge.start[e] + 1], f = ids[t], g = ids[u];
    if (f === g) continue;
    if (normals[t * 3] * normals[u * 3] + normals[t * 3 + 1] * normals[u * 3 + 1] + normals[t * 3 + 2] * normals[u * 3 + 2] < cosLimit) continue;
    const at = byEdge.first[e], p = I[at], q = I[at - (at % 3) + (((at % 3) + 1) % 3)];
    const a = Math.min(p, q), b = Math.max(p, q);
    const length = Math.hypot(v[a * 3] - v[b * 3], v[a * 3 + 1] - v[b * 3 + 1], v[a * 3 + 2] - v[b * 3 + 2]);
    for (const [x, y] of [[f, g], [g, f]]) {
      const row = shared.get(x) ?? new Map<number, number>();
      row.set(y, (row.get(y) ?? 0) + length);
      shared.set(x, row);
    }
  }
  const parent = Int32Array.from({ length: count }, (_, f) => f);
  const root = (f: number): number => (parent[f] === f ? f : (parent[f] = root(parent[f])));
  const order = Array.from({ length: count }, (_, f) => f).filter((f) => shared.has(f) && small(f)).sort((f, g) => sizes[f] - sizes[g]);
  for (const f of order) {
    let best = -1, longest = 0;
    for (const [g, length] of shared.get(f)!) {
      if (length > longest && root(g) !== root(f)) {
        longest = length;
        best = g;
      }
    }
    if (best >= 0) parent[root(f)] = root(best);
  }
  // Numbered again from 0.
  const renumber = new Int32Array(count).fill(-1);
  let merged = 0;
  for (let t = 0; t < T; t += 1) {
    const r = root(ids[t]);
    if (renumber[r] < 0) renumber[r] = merged++;
    ids[t] = renumber[r];
  }
  return { ids, normals, count: merged };
}

/** The body's box in the inside frame (x, y up, z to the viewer), from the screen frame's (x, y back, z up). */
function insideBox(base: SurfaceBase) {
  return { lo: [base.min[0], base.min[2], -base.max[1]], size: [base.size[0], base.size[2], base.size[1]] };
}

/**
 * The input triangle each picked face starts from: the one nearest the face's point among those facing its way (when
 * none does - a face picked on a body since turned - the nearest of all); -1 on a body without triangles.
 */
function pickedFaceSeeds(base: SurfaceBase, normals: Float64Array, faces: readonly SurfaceTextureFace[]) {
  const v = base.vertices, I = base.indices, T = I.length / 3;
  const point = (i: number) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
  const { lo, size } = insideBox(base);
  return faces.map((face) => {
    const inside = [0, 1, 2].map((k) => lo[k] + face.at[k] * size[k]);
    const p = [inside[0], -inside[2], inside[1]];
    const n = [face.normal[0], -face.normal[2], face.normal[1]];
    let seed = -1, best = Infinity;
    for (let pass = 0; pass < 2 && seed < 0; pass += 1) {
      for (let t = 0; t < T; t += 1) {
        if (pass === 0 && normals[t * 3] * n[0] + normals[t * 3 + 1] * n[1] + normals[t * 3 + 2] * n[2] < 0.5) continue;
        const d = triangleDistance2(p, point(I[t * 3]), point(I[t * 3 + 1]), point(I[t * 3 + 2]));
        if (d < best) {
          best = d;
          seed = t;
        }
      }
    }
    return seed;
  });
}

/** Per input triangle whether it lies on one of the picked faces. */
export function surfaceTextureChosenTriangles(base: SurfaceBase, faces: readonly SurfaceTextureFace[], edgeAngle: number) {
  const { ids, normals } = surfaceTextureFaceIds(base, edgeAngle);
  const wanted = new Set(pickedFaceSeeds(base, normals, faces).filter((seed) => seed >= 0).map((seed) => ids[seed]));
  return Uint8Array.from(ids, (id) => (wanted.has(id) ? 1 : 0));
}

/**
 * A body's faces to pick with clicks: its triangles as the texture takes them (welded, back in the inside frame, for
 * the viewport), the face of each triangle, and what is needed to name a face again.
 */
export function surfaceTextureFacePick(positions: ArrayLike<number>, edgeAngle = SURFACE_TEXTURE_DEFAULTS.edgeAngle) {
  const base = prepareSurfaceBase(insideToScreenPositions(positions));
  const { ids, normals } = surfaceTextureFaceIds(base, edgeAngle);
  return { base, normals, positions: Float32Array.from(screenToInsidePositions(base.vertices)), indices: base.indices, triangleFaces: ids };
}

export type SurfaceTextureFacePick = ReturnType<typeof surfaceTextureFacePick>;

/** The face (as numbered in the pick) each of the picked faces lies on; -1 for one on no triangle. */
export function surfaceTexturePickedFaceIds(pick: SurfaceTextureFacePick, faces: readonly SurfaceTextureFace[]) {
  return pickedFaceSeeds(pick.base, pick.normals, faces).map((seed) => (seed >= 0 ? pick.triangleFaces[seed] : -1));
}

/**
 * A click on face `faceId` of the pick: a face picked already is taken out again, another one added - named by the
 * middle of its largest triangle and that triangle's normal, which finds that triangle again.
 */
export function toggleSurfaceTexturePickedFace(pick: SurfaceTextureFacePick, faces: readonly SurfaceTextureFace[], faceId: number) {
  const ids = surfaceTexturePickedFaceIds(pick, faces);
  if (ids.includes(faceId)) return faces.filter((_, k) => ids[k] !== faceId);
  const v = pick.base.vertices, I = pick.base.indices;
  let largest = -1, area = 0;
  for (let t = 0; t < pick.triangleFaces.length; t += 1) {
    if (pick.triangleFaces[t] !== faceId) continue;
    const a = Math.hypot(...faceCross(v, I[t * 3], I[t * 3 + 1], I[t * 3 + 2]));
    if (a > area) {
      area = a;
      largest = t;
    }
  }
  if (largest < 0) return [...faces];
  const middle = [0, 1, 2].map((k) => (v[I[largest * 3] * 3 + k] + v[I[largest * 3 + 1] * 3 + k] + v[I[largest * 3 + 2] * 3 + k]) / 3);
  const n = [pick.normals[largest * 3], pick.normals[largest * 3 + 1], pick.normals[largest * 3 + 2]];
  const { lo, size } = insideBox(pick.base);
  const inside = [middle[0], middle[2], -middle[1]];
  const face: SurfaceTextureFace = {
    at: [0, 1, 2].map((k) => (size[k] > 1e-9 ? (inside[k] - lo[k]) / size[k] : 0.5)) as [number, number, number],
    normal: [n[0], n[2], -n[1]],
  };
  return normalizeSurfaceTextureFaces([...faces, face]);
}

type RegionVector = { x: number; y: number; z: number };
/** Where the eye was for a lasso drawn in the view (see paintLassoInView): its place and axes, in the inside frame. */
export type SurfaceTextureLassoView = { origin: RegionVector; right: RegionVector; up: RegionVector; forward: RegionVector; perspective: boolean };

/**
 * A region drawn round a place on a body with a lasso (Discussion #1579). `positions` are the body's triangles in the inside
 * frame (the body under its texture), `start` where the press landed and the normal there, `view` and `outline` the lasso
 * as paintLassoInView gives it. The face is the body's own triangle nearest the press among those facing about its way -
 * on a textured body the press lands on the pattern -; the lasso's rays meet that triangle's plane, and the points are
 * seen from outside the face, from the middle of the body's box, as a region's are (see SurfaceTextureRegion), to a
 * thousandth of a millimetre and simplified to 0.05 mm. Null when no such triangle lies within 5 mm of the press (it
 * landed on another body) or the outline keeps no area.
 */
export function surfaceTextureRegionFromLasso(
  positions: ArrayLike<number>,
  start: { point: RegionVector; normal: RegionVector },
  view: SurfaceTextureLassoView,
  outline: readonly (readonly [number, number])[],
): SurfaceTextureRegion | null {
  const p = [start.point.x, start.point.y, start.point.z];
  const hl = Math.hypot(start.normal.x, start.normal.y, start.normal.z);
  if (!Number.isFinite(hl) || hl < 1e-12) return null;
  const pressed = [start.normal.x / hl, start.normal.y / hl, start.normal.z / hl];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let best = Infinity;
  let normal: number[] | null = null;
  let offset = 0;
  for (let t = 0; t + 9 <= positions.length; t += 9) {
    const a = [positions[t], positions[t + 1], positions[t + 2]], b = [positions[t + 3], positions[t + 4], positions[t + 5]], c = [positions[t + 6], positions[t + 7], positions[t + 8]];
    for (const q of [a, b, c]) {
      for (let k = 0; k < 3; k += 1) {
        lo[k] = Math.min(lo[k], q[k]);
        hi[k] = Math.max(hi[k], q[k]);
      }
    }
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-12 || !((n[0] * pressed[0] + n[1] * pressed[1] + n[2] * pressed[2]) / l >= REGION_FACING)) continue;
    const d = triangleDistance2(p, a, b, c);
    if (d < best) {
      best = d;
      normal = n.map((value) => value / l);
      offset = normal[0] * a[0] + normal[1] * a[1] + normal[2] * a[2];
    }
  }
  if (!normal || best > 25) return null;
  const face = normal;
  const middle = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  const along = (v: RegionVector) => [v.x, v.y, v.z];
  const [origin, right, up, forward] = [view.origin, view.right, view.up, view.forward].map(along);
  const points: [number, number][] = [];
  for (const [a, b] of outline) {
    // In perspective the ray leaves the eye through the point; in a flat view it leaves the point along the line of sight.
    const from = view.perspective ? origin : origin.map((o, k) => o + a * right[k] + b * up[k]);
    const dir = view.perspective ? forward.map((f, k) => f + a * right[k] + b * up[k]) : forward;
    const across = dir[0] * face[0] + dir[1] * face[1] + dir[2] * face[2];
    if (Math.abs(across) < 1e-9) continue;
    const t = (offset - (from[0] * face[0] + from[1] * face[1] + from[2] * face[2])) / across;
    // Only an eye has a behind. A flat view's camera may stand inside the body (its depth range reaches behind it, see
    // fitCameraDepthRange): a face behind the camera's position is still in the picture there (Antigravity round 32).
    if (view.perspective && t <= 0) continue;
    const [u, v] = surfaceTextureRegionPoint(face, middle, from.map((f, k) => f + t * dir[k]));
    points.push([Math.round(u * 1000) / 1000, Math.round(v * 1000) / 1000]);
  }
  return normalizeSurfaceTextureRegion({ normal: face.map((value) => Math.round(value * 1e6) / 1e6), points: simplifySurfaceTextureOutline(points, 0.05) });
}

/**
 * A pattern standing out of the body bends round its convex edges in an arc, as a rope round a box's edge would, instead
 * of meeting in a sharp mitre: round the sharp corners between an angular body's sides (see SurfaceOutline.corners) and,
 * where the side's rows run over a rim or a border runs round it (see SurfaceTextureLayout.capEdge), round the rims. The
 * points of either face within `reach` of an edge spread over their face's half of an arc of the point's own height
 * round the edge, so the arc's flank comes from points on the faces (a point on the edge goes out along the bisector);
 * where two edges meet (a box's corner) the arcs make a round corner. The way out is the faces' normals added up, each
 * edge's other face weighted so the way turns evenly along the arc. Gives a function that places point i (moved `d` > 0)
 * into `out` and says whether it did: only points on side faces near an edge, or on a top or bottom near its rim.
 */
function edgeRounding(layout: SurfaceTextureLayout, s: SurfaceTextureSettings, kinds: Uint8Array, directions: Float64Array) {
  const ax = AXIS_INDEX[s.axis];
  const [i1, i2] = acrossAxes(s.axis);
  const rims = layout.capEdge ? (layout.rims ?? []) : [];
  // Cut in, every patterned top's or bottom's rim (see cutIn), how far its mitre's slide runs out.
  const inRims = (layout.inRims ?? []).map((rim) => ({ ...rim, inReach: Math.min(Math.max(1, 2 * s.depth), 2 * rim.reach) }));
  const corners = (layout.outline?.corners ?? []).flatMap((c) => {
    const cos = clamp(c.before[0] * c.after[0] + c.before[1] * c.after[1], -1, 1);
    const angle = Math.acos(cos), sin = Math.sin(angle);
    if (!(sin > 1e-6)) return [];
    return [{
      ...c,
      angle,
      // Where a side runs away from the corner, across the axis: the incoming side backwards, the outgoing one forwards.
      awayBefore: [c.before[1], -c.before[0]],
      awayAfter: [-c.after[1], c.after[0]],
      // Towards the other side's normal, perpendicular to one's own (along the face to the corner).
      towardAfter: [(c.after[0] - cos * c.before[0]) / sin, (c.after[1] - cos * c.before[1]) / sin],
      towardBefore: [(c.before[0] - cos * c.after[0]) / sin, (c.before[1] - cos * c.after[1]) / sin],
      reach: Math.min(c.reach, Math.max(1, s.depth)),
      // Cut in (see below): how far the mitre's slide runs out, and its share per depth on the corner (tan of half the bend).
      cos,
      sin,
      inReach: Math.min(c.reach, Math.max(1, 2 * s.depth * Math.max(1, Math.tan(angle / 2)))),
    }];
  });
  /**
   * A point `t` from an edge whose faces' normals stand `angle` apart: half the arc on this side, stretched over `reach`.
   * How far the way out leans to the other face (`lean`: the other normal's weight) and how far from the edge the point's
   * foot stays on its face (0 on the arc).
   */
  const bend = (t: number, reach: number, angle: number, d: number) => {
    const half = (d * angle) / 2;
    const sigma = (t * (reach + half)) / reach;
    const theta = Math.max(0, angle / 2 - sigma / d);
    return { lean: Math.sin(theta) / Math.sin(angle - theta), foot: Math.max(0, sigma - half) };
  };
  const rimOf = (h: number, sign: number) => rims.find((rim) => rim.sign === sign && Math.abs(rim.level - h) <= RIM_LEVEL);
  /**
   * Cut in (`d` < 0), round a convex edge - a corner between two sides, a rim between a side and a patterned top or
   * bottom - the faces moved in meet in a mitre (see creaseMoves). A point near the edge moved in along its own normal
   * alone stood out of the other face moved in, and the cut folded over itself there in little triangles. Its foot
   * slides away from the edge along its face instead, so that it lies as deep under the other face as that face is cut
   * in at the edge (`footDepth`: the move at a point for a normal), running out over `inReach`.
   */
  const slideFrom = (other: number, own: number, cos: number, sin: number, t: number, reach: number) =>
    Math.max(0, (-(Number.isFinite(other) ? other : own) + own * cos) / sin) * Math.max(0, 1 - t / reach);
  const cutIn = (i: number, kind: number, p: number[], d: number, out: Float64Array, footDepth: SurfaceFootDepth) => {
    const slide = [0, 0, 0];
    const normal = [0, 0, 0];
    let moved = false;
    if (kind === 1) {
      // A corner between two sides.
      for (const c of corners) {
        const qx = p[i1] - c.at[0], qy = p[i2] - c.at[1];
        for (const [n0, away, to, n1] of [[c.before, c.awayBefore, c.towardAfter, c.after], [c.after, c.awayAfter, c.towardBefore, c.before]]) {
          if (Math.abs(qx * n0[0] + qy * n0[1]) > 1e-4) continue;
          const along = qx * away[0] + qy * away[1];
          if (along < -1e-6 || along >= c.inReach) continue;
          const t = Math.max(0, along);
          const foot = p.slice();
          foot[i1] += t * to[0];
          foot[i2] += t * to[1];
          const across = [0, 0, 0];
          across[i1] = n1[0];
          across[i2] = n1[1];
          const shift = slideFrom(footDepth(foot, across), d, c.cos, c.sin, t, c.inReach);
          normal[i1] = n0[0];
          normal[i2] = n0[1];
          slide[i1] -= shift * to[0];
          slide[i2] -= shift * to[1];
          moved = true;
          break;
        }
        if (moved) break;
      }
      // A rim above or below, round a patterned top or bottom.
      for (const rim of inRims) {
        const t = rim.sign * (rim.level - p[ax]);
        if (t < -RIM_LEVEL || t >= rim.inReach) continue;
        const foot = p.slice();
        foot[ax] = rim.level;
        const up = [0, 0, 0];
        up[ax] = rim.sign;
        slide[ax] -= rim.sign * slideFrom(footDepth(foot, up), d, 0, 1, Math.max(0, t), rim.inReach);
        moved = true;
        break;
      }
      if (!moved) return false;
      if (normal[i1] === 0 && normal[i2] === 0) {
        const h1 = directions[i * 3 + i1], h2 = directions[i * 3 + i2], l = Math.hypot(h1, h2);
        if (l < 1e-6) return false;
        normal[i1] = h1 / l;
        normal[i2] = h2 / l;
      }
    } else {
      // On a top or bottom near its rim, or on the rim itself.
      const sign = directions[i * 3 + ax] > 0 ? 1 : -1;
      const rim = inRims.find((r) => r.sign === sign && Math.abs(r.level - p[ax]) <= RIM_LEVEL);
      if (!rim) return false;
      if (kind === 3) {
        // On the rim, not at a corner of sides (there three faces meet: the plain mitre stays): as deep under either face
        // as the other is cut in there.
        if (corners.some((c) => Math.hypot(p[i1] - c.at[0], p[i2] - c.at[1]) < 1e-4)) return false;
        const h1 = directions[i * 3 + i1], h2 = directions[i * 3 + i2], l = Math.hypot(h1, h2);
        if (l < 1e-6) return false;
        const side = [0, 0, 0];
        side[i1] = h1 / l;
        side[i2] = h2 / l;
        const up = [0, 0, 0];
        up[ax] = sign;
        const along = footDepth(p, side), across = footDepth(p, up);
        if (!Number.isFinite(along) || !Number.isFinite(across)) return false;
        for (let k = 0; k < 3; k += 1) out[i * 3 + k] = p[k] + Math.min(0, along) * side[k] + Math.min(0, across) * up[k];
        return true;
      }
      normal[ax] = sign;
      const away = (n: number[], t: number) => {
        const foot = p.slice();
        foot[i1] += t * n[0];
        foot[i2] += t * n[1];
        const side = [0, 0, 0];
        side[i1] = n[0];
        side[i2] = n[1];
        const shift = slideFrom(footDepth(foot, side), d, 0, 1, Math.max(0, t), rim.inReach);
        slide[i1] -= shift * n[0];
        slide[i2] -= shift * n[1];
      };
      let cornered = false;
      for (const c of corners) {
        const tb = (c.at[0] - p[i1]) * c.before[0] + (c.at[1] - p[i2]) * c.before[1];
        const ta = (c.at[0] - p[i1]) * c.after[0] + (c.at[1] - p[i2]) * c.after[1];
        if (tb < -1e-6 || ta < -1e-6 || tb >= rim.inReach || ta >= rim.inReach) continue;
        away(c.before, tb);
        away(c.after, ta);
        cornered = true;
        break;
      }
      if (!cornered) {
        const ring = rimRing(p[i1], p[i2], rim, layout);
        if (ring.depth >= rim.inReach) return false;
        away(ring.normal, ring.depth);
      }
    }
    for (let k = 0; k < 3; k += 1) out[i * 3 + k] = p[k] + d * normal[k] + slide[k];
    return true;
  };
  return (i: number, x: number, y: number, z: number, d: number, out: Float64Array, footDepth?: SurfaceFootDepth) => {
    const kind = kinds[i];
    if (d < 0) return (kind === 1 || kind === 2 || kind === 3) && Boolean(footDepth) && (corners.length > 0 || inRims.length > 0) && cutIn(i, kind, [x, y, z], d, out, footDepth!);
    // Without rims, only points on the sides alone (as before a top or bottom had a say).
    if (!(kind === 1 || (rims.length && (kind === 3 || kind === 2)))) return false;
    const p = [x, y, z];
    const way = [0, 0, 0];
    const foot = p.slice();
    let bent = false;
    if (kind & 1) {
      // A corner between two sides.
      let own: number[] | null = null;
      for (const c of corners) {
        const qx = p[i1] - c.at[0], qy = p[i2] - c.at[1];
        let t = -1, normal: number[] = [], toward: number[] = [], other: number[] = [];
        for (const [n0, away, to, n1] of [[c.before, c.awayBefore, c.towardAfter, c.after], [c.after, c.awayAfter, c.towardBefore, c.before]]) {
          if (Math.abs(qx * n0[0] + qy * n0[1]) > 1e-4) continue;
          const along = qx * away[0] + qy * away[1];
          if (along < -1e-6 || along > c.reach) continue;
          t = Math.max(0, along);
          [normal, toward, other] = [n0, to, n1];
          break;
        }
        if (t < 0) continue;
        const b = bend(t, c.reach, c.angle, d);
        own = normal;
        way[i1] += normal[0] + b.lean * other[0];
        way[i2] += normal[1] + b.lean * other[1];
        foot[i1] += (t - b.foot) * toward[0];
        foot[i2] += (t - b.foot) * toward[1];
        bent = true;
        break;
      }
      // A rim above or below.
      let rimmed = false;
      for (const rim of rims) {
        const t = rim.sign * (rim.level - p[ax]);
        if (t < -RIM_LEVEL || t >= rim.reach) continue;
        const b = bend(Math.max(0, t), rim.reach, Math.PI / 2, d);
        way[ax] += rim.sign * b.lean;
        foot[ax] = rim.level - rim.sign * b.foot;
        rimmed = true;
        break;
      }
      if (!bent && !rimmed) return false;
      if (!own) {
        // Not at a corner: the side's own way out, across the axis.
        const h1 = directions[i * 3 + i1], h2 = directions[i * 3 + i2], l = Math.hypot(h1, h2);
        if (l < 1e-6) return false;
        way[i1] += h1 / l;
        way[i2] += h2 / l;
      }
    } else {
      // A top or bottom near its rim: its own normal, and the side's (or two sides' at a corner) leaning in.
      const sign = directions[i * 3 + ax] > 0 ? 1 : -1;
      const rim = rimOf(p[ax], sign);
      if (!rim) return false;
      let cornered = false;
      for (const c of corners) {
        const tb = (c.at[0] - p[i1]) * c.before[0] + (c.at[1] - p[i2]) * c.before[1];
        const ta = (c.at[0] - p[i1]) * c.after[0] + (c.at[1] - p[i2]) * c.after[1];
        const reach = Math.min(rim.reach, c.reach);
        if (tb < -1e-6 || ta < -1e-6 || tb >= reach || ta >= reach) continue;
        const bb = bend(Math.max(0, tb), reach, Math.PI / 2, d), ba = bend(Math.max(0, ta), reach, Math.PI / 2, d);
        way[i1] = bb.lean * c.before[0] + ba.lean * c.after[0];
        way[i2] = bb.lean * c.before[1] + ba.lean * c.after[1];
        // The foot: as far from either side's line as is left of its arc.
        const det = c.before[0] * c.after[1] - c.before[1] * c.after[0];
        if (Math.abs(det) < 1e-9) return false;
        const ox = (bb.foot * c.after[1] - ba.foot * c.before[1]) / det, oy = (c.before[0] * ba.foot - c.after[0] * bb.foot) / det;
        foot[i1] = c.at[0] - ox;
        foot[i2] = c.at[1] - oy;
        cornered = true;
        break;
      }
      if (!cornered) {
        const ring = rimRing(p[i1], p[i2], rim, layout);
        if (ring.depth >= rim.reach) return false;
        const b = bend(ring.depth, rim.reach, Math.PI / 2, d);
        way[i1] = b.lean * ring.normal[0];
        way[i2] = b.lean * ring.normal[1];
        foot[i1] += (ring.depth - b.foot) * ring.normal[0];
        foot[i2] += (ring.depth - b.foot) * ring.normal[1];
      }
      way[ax] += sign;
    }
    const l = Math.hypot(way[0], way[1], way[2]);
    if (l < 1e-9) return false;
    for (let k = 0; k < 3; k += 1) out[i * 3 + k] = foot[k] + (d * way[k]) / l;
    return true;
  };
}

/** At most this many triangles in a leaf of the tree rays across a body go through (see bodyAcross). */
const ACROSS_LEAF = 8;
/**
 * A wall facing the axis is an inner one all over once the body stands across from this share of it (see innerWallFaces):
 * a tube open by a slot of up to about 140 degrees still is, half a tube is not.
 */
const INNER_WALL_SHARE = 1 / 3;
/** Minimum wall thickness, mm, that an inward texture or sunk text should leave behind (see stats.tooDeep). */
const SURFACE_MIN_WALL = 0.4;
/** At most this many inward-moved points are sampled against the body's inner surface when checking wall thickness. */
const WALL_CHECK_SAMPLES = 256;

/**
 * Whether the body stands across from a point: a ray from it across the axis (direction `d`, nothing along the axis)
 * meets one of the body's triangles. A cup's or a tube's inner wall looks across the hollow at the wall opposite; a face
 * that only leans over the middle, as a wedge's slope does past it, faces the axis as well, but looks into the open
 * (see SurfaceTextureSettings.inside). The triangles go into a tree of boxes once (halved at the middle triangle along
 * the longest side), so a ray only meets the few near its way - a hollow vase has tens of thousands.
 */
export function bodyAcross(base: SurfaceBase) {
  const v = base.vertices, I = base.indices;
  const count = I.length / 3;
  let tree: { box: Float64Array; first: Uint32Array; size: Uint32Array; order: Uint32Array } | null = null;
  const build = () => {
    const middle = new Float64Array(count * 3);
    for (let t = 0; t < count; t += 1) {
      for (let k = 0; k < 3; k += 1) middle[t * 3 + k] = (v[I[t * 3] * 3 + k] + v[I[t * 3 + 1] * 3 + k] + v[I[t * 3 + 2] * 3 + k]) / 3;
    }
    const order = Uint32Array.from({ length: count }, (_, t) => t);
    // A node is a box and a run of `order` (its triangles); a split node's children follow as 2n+1 and 2n+2.
    const most = 2 * Math.max(1, Math.ceil(count / ACROSS_LEAF)) * 2;
    const box = new Float64Array(most * 6), first = new Uint32Array(most), size = new Uint32Array(most);
    const stack: Array<[number, number, number]> = [[0, 0, count]];
    while (stack.length) {
      const [node, from, n] = stack.pop()!;
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = from; i < from + n; i += 1) {
        const t = order[i];
        for (let c = 0; c < 3; c += 1) {
          for (let k = 0; k < 3; k += 1) {
            const x = v[I[t * 3 + c] * 3 + k];
            if (x < b[k]) b[k] = x;
            if (x > b[k + 3]) b[k + 3] = x;
          }
        }
      }
      box.set(b, node * 6);
      first[node] = from;
      size[node] = n;
      if (n <= ACROSS_LEAF || node * 2 + 2 >= most) continue;
      const k = [0, 1, 2].reduce((best, axis) => (b[axis + 3] - b[axis] > b[best + 3] - b[best] ? axis : best), 0);
      // The middle triangle along that side in its place, those before it not further along, those after not less far.
      const half = n >> 1;
      let lo = from, hi = from + n - 1;
      const nth = from + half;
      while (lo < hi) {
        const pivot = middle[order[(lo + hi) >> 1] * 3 + k];
        let i = lo, j = hi;
        while (i <= j) {
          while (middle[order[i] * 3 + k] < pivot) i += 1;
          while (middle[order[j] * 3 + k] > pivot) j -= 1;
          if (i <= j) {
            const swap = order[i];
            order[i] = order[j];
            order[j] = swap;
            i += 1;
            j -= 1;
          }
        }
        if (nth <= j) hi = j;
        else if (nth >= i) lo = i;
        else break;
      }
      size[node] = 0;
      stack.push([node * 2 + 1, from, half], [node * 2 + 2, from + half, n - half]);
    }
    return { box, first, size, order };
  };
  // A hit this close is the point's own face (or a neighbour touching it), not a wall across.
  const near = 1e-5 * Math.max(base.size[0], base.size[1], base.size[2], 1e-3);
  const wallGap = Math.max(near, 1e-3);
  /** Whether the ray from p along d meets triangle t further than `near` (Moller-Trumbore, its edges counted in). */
  const meets = (p: number[], d: [number, number, number], t: number) => {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const e1x = v[b] - v[a], e1y = v[b + 1] - v[a + 1], e1z = v[b + 2] - v[a + 2];
    const e2x = v[c] - v[a], e2y = v[c + 1] - v[a + 1], e2z = v[c + 2] - v[a + 2];
    const hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x;
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(det) < 1e-12) return false;
    const f = 1 / det;
    const sx = p[0] - v[a], sy = p[1] - v[a + 1], sz = p[2] - v[a + 2];
    const u = f * (sx * hx + sy * hy + sz * hz);
    if (u < -1e-9 || u > 1 + 1e-9) return false;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const w = f * (d[0] * qx + d[1] * qy + d[2] * qz);
    if (w < -1e-9 || u + w > 1 + 1e-9) return false;
    return f * (e2x * qx + e2y * qy + e2z * qz) > near;
  };
  const across = (px: number, py: number, pz: number, d: [number, number, number]) => {
    if (!count) return false;
    tree ??= build();
    const { box, first, size, order } = tree;
    const p = [px, py, pz];
    const stack = [0];
    while (stack.length) {
      const node = stack.pop()!;
      // The ray against the node's box (slabs), only ahead of the point.
      let lo = 0, hi = Infinity;
      for (let k = 0; k < 3 && lo <= hi; k += 1) {
        const min = box[node * 6 + k] - near, max = box[node * 6 + k + 3] + near;
        if (Math.abs(d[k]) < 1e-12) {
          if (p[k] < min || p[k] > max) hi = -1;
        } else {
          const t1 = (min - p[k]) / d[k], t2 = (max - p[k]) / d[k];
          lo = Math.max(lo, Math.min(t1, t2));
          hi = Math.min(hi, Math.max(t1, t2));
        }
      }
      if (lo > hi) continue;
      if (size[node]) {
        for (let i = first[node]; i < first[node] + size[node]; i += 1) if (meets(p, d, order[i])) return true;
      } else stack.push(node * 2 + 1, node * 2 + 2);
    }
    return false;
  };
  /**
   * Distance along the inward normal (-nx, -ny, -nz) to the opposite face of a wall on a hollowed body, mm, or
   * Infinity on a solid body (where the ray leaves the body and never re-enters it, and nothing stands across +n).
   */
  const wallAt = (px: number, py: number, pz: number, nx: number, ny: number, nz: number) => {
    if (!count) return Infinity;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-12) return Infinity;
    const d: [number, number, number] = [-nx / nl, -ny / nl, -nz / nl];
    tree ??= build();
    const { box, first, size, order } = tree;
    const p = [px, py, pz];
    const stack = [0];
    let minExit = Infinity;
    let maxEnter = -1;
    while (stack.length) {
      const node = stack.pop()!;
      let lo = 0, hi = Infinity;
      for (let k = 0; k < 3 && lo <= hi; k += 1) {
        const min = box[node * 6 + k] - near, max = box[node * 6 + k + 3] + near;
        if (Math.abs(d[k]) < 1e-12) {
          if (p[k] < min || p[k] > max) hi = -1;
        } else {
          const t1 = (min - p[k]) / d[k], t2 = (max - p[k]) / d[k];
          lo = Math.max(lo, Math.min(t1, t2));
          hi = Math.min(hi, Math.max(t1, t2));
        }
      }
      if (lo > hi) continue;
      if (size[node]) {
        for (let i = first[node]; i < first[node] + size[node]; i += 1) {
          const tri = order[i];
          const a = I[tri * 3] * 3, b = I[tri * 3 + 1] * 3, c = I[tri * 3 + 2] * 3;
          const e1x = v[b] - v[a], e1y = v[b + 1] - v[a + 1], e1z = v[b + 2] - v[a + 2];
          const e2x = v[c] - v[a], e2y = v[c + 1] - v[a + 1], e2z = v[c + 2] - v[a + 2];
          const hx = d[1] * e2z - d[2] * e2y, hy = d[2] * e2x - d[0] * e2z, hz = d[0] * e2y - d[1] * e2x;
          const det = e1x * hx + e1y * hy + e1z * hz;
          if (Math.abs(det) < 1e-12) continue;
          const f = 1 / det;
          const sx = px - v[a], sy = py - v[a + 1], sz = pz - v[a + 2];
          const u = f * (sx * hx + sy * hy + sz * hz);
          if (u < -1e-9 || u > 1 + 1e-9) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
          const w = f * (d[0] * qx + d[1] * qy + d[2] * qz);
          if (w < -1e-9 || u + w > 1 + 1e-9) continue;
          const dist = f * (e2x * qx + e2y * qy + e2z * qz);
          if (dist <= wallGap) continue;
          // det = -dot(d, e1 x e2): negative exits the solid into a cavity or open air, positive enters it again.
          if (det < 0) {
            const cnx = e1y * e2z - e1z * e2y, cny = e1z * e2x - e1x * e2z, cnz = e1x * e2y - e1y * e2x;
            if (-det > 0.1 * Math.hypot(cnx, cny, cnz) && dist < minExit) minExit = dist;
          } else if (dist > maxEnter) {
            maxEnter = dist;
          }
        }
      } else stack.push(node * 2 + 1, node * 2 + 2);
    }
    if (!Number.isFinite(minExit)) return Infinity;
    // Outer wall of a hollowed body: exiting into the cavity at minExit is followed by re-entering the opposite wall.
    if (maxEnter > minExit + wallGap) return minExit;
    // Inner wall of a hollowed body: the outward normal (+n) looks across the cavity at the opposite inner wall.
    if (across(px, py, pz, [nx / nl, ny / nl, nz / nl])) return minExit;
    return Infinity;
  };
  return { across, wallAt };
}

/**
 * Holds the welded body and the last refinement: when only the depth, the direction or what stays
 * smooth changes, the mesh is not refined again. `positions`: the body as triangles (nine numbers
 * each), in the editor's inside frame.
 */
export function createSurfaceTextureSession(positions: ArrayLike<number>) {
  const base = prepareSurfaceBase(insideToScreenPositions(positions));
  const { across, wallAt } = bodyAcross(base);
  /**
   * Whether a wall facing the axis at (x, y, z), its normal across the axis (h1, h2) along `i1` and `i2`, is an inner
   * one: the body stands across from it (see bodyAcross).
   */
  const innerWall = (x: number, y: number, z: number, h1: number, h2: number, i1: number, i2: number) => {
    const l = Math.hypot(h1, h2);
    const d: [number, number, number] = [0, 0, 0];
    d[i1] = h1 / l;
    d[i2] = h2 / l;
    return across(x, y, z, d);
  };
  // Per input triangle and axis: 1 the body stands across from its middle, 2 it does not, 0 not asked yet.
  const facesAcross = new Map<number, Uint8Array>();
  /**
   * Whether the body stands across from input triangle t (from its middle, across the axis `ax` along its normal; see
   * bodyAcross). Asked once per triangle: a hollow vase has tens of thousands on its inner wall.
   */
  const faceAcross = (t: number, ax: number) => {
    let known = facesAcross.get(ax);
    if (!known) {
      known = new Uint8Array(base.indices.length / 3);
      facesAcross.set(ax, known);
    }
    if (!known[t]) {
      const v = base.vertices, I = base.indices;
      const [i1, i2] = acrossAxes(SURFACE_TEXTURE_AXES[ax]);
      const fn = surfaceFaceNormals(base);
      const n1 = fn[t * 3 + i1], n2 = fn[t * 3 + i2];
      const at = (k: number) => (v[I[t * 3] * 3 + k] + v[I[t * 3 + 1] * 3 + k] + v[I[t * 3 + 2] * 3 + k]) / 3;
      known[t] = Math.hypot(n1, n2) > 1e-12 && innerWall(at(0), at(1), at(2), n1, n2, i1, i2) ? 1 : 2;
    }
    return known[t] === 1;
  };
  const innerFaces = new Map<string, Uint8Array>();
  /**
   * Per input triangle whether it lies on an inner wall: it faces the axis, and the body stands across from it - or from
   * enough of the wall it belongs to (INNER_WALL_SHARE). Asked triangle by triangle, a hollow cylinder's wall across from
   * a hole in its side looked out through the hole and took the outside's pattern there (issue #3020). A wall is what
   * hangs together over shared edges and faces the axis; a wedge's slope sees nothing across anywhere.
   */
  const innerWallFaces = (ax: number, center: readonly number[]) => {
    const key = `${ax}:${center[0]}:${center[1]}`;
    let inner = innerFaces.get(key);
    if (inner) return inner;
    const v = base.vertices, I = base.indices;
    const count = I.length / 3;
    const [i1, i2] = acrossAxes(SURFACE_TEXTURE_AXES[ax]);
    inner = new Uint8Array(count);
    const area = new Float64Array(count);
    // Facing the axis and seeing nothing across: 1 while its wall is not known yet.
    const open = new Uint8Array(count);
    const fn = surfaceFaceNormals(base);
    let anyOpen = false;
    for (let t = 0; t < count; t += 1) {
      const n = faceCross(v, I[t * 3], I[t * 3 + 1], I[t * 3 + 2]);
      const l = Math.hypot(n[0], n[1], n[2]);
      const n1 = fn[t * 3 + i1], n2 = fn[t * 3 + i2];
      if (l === 0 || Math.hypot(n1, n2) < 0.5) continue;
      const c1 = (v[I[t * 3] * 3 + i1] + v[I[t * 3 + 1] * 3 + i1] + v[I[t * 3 + 2] * 3 + i1]) / 3 - center[0];
      const c2 = (v[I[t * 3] * 3 + i2] + v[I[t * 3 + 1] * 3 + i2] + v[I[t * 3 + 2] * 3 + i2]) / 3 - center[1];
      const r = Math.hypot(c1, c2);
      if (!(r > 1e-9) || (n1 * c1 + n2 * c2) / r >= -0.3) continue;
      area[t] = l / 2;
      if (faceAcross(t, ax)) inner[t] = 1;
      else {
        open[t] = 1;
        anyOpen = true;
      }
    }
    if (anyOpen) {
      // The triangles facing the axis along each edge between two points.
      const points = v.length / 3;
      const along = new Map<number, number[]>();
      const edge = (t: number, k: number) => {
        const a = I[t * 3 + k], b = I[t * 3 + ((k + 1) % 3)];
        return a < b ? a * points + b : b * points + a;
      };
      for (let t = 0; t < count; t += 1) {
        if (!area[t]) continue;
        for (let k = 0; k < 3; k += 1) {
          const at = edge(t, k);
          const known = along.get(at);
          if (known) known.push(t);
          else along.set(at, [t]);
        }
      }
      const seen = new Uint8Array(count);
      for (let from = 0; from < count; from += 1) {
        if (!open[from] || seen[from]) continue;
        const wall = [from];
        seen[from] = 1;
        let whole = 0, across = 0;
        for (let at = 0; at < wall.length; at += 1) {
          const t = wall[at];
          whole += area[t];
          if (!open[t]) across += area[t];
          for (let k = 0; k < 3; k += 1) {
            for (const next of along.get(edge(t, k))!) {
              if (seen[next]) continue;
              seen[next] = 1;
              wall.push(next);
            }
          }
        }
        if (across >= INNER_WALL_SHARE * whole) for (const t of wall) inner[t] = 1;
      }
    }
    if (innerFaces.size > 8) innerFaces.clear();
    innerFaces.set(key, inner);
    return inner;
  };
  let cache: RefinedState | null = null;
  let chosenCache: { key: string; chosen: Uint8Array | null } | null = null;

  /**
   * Per input triangle whether it lies on a picked face (see SurfaceTextureSettings.faces), or - for a region drawn on a
   * face - faces the region's way and reaches into its outline's box; null: none picked, all go.
   */
  function chosenFaces(s: SurfaceTextureSettings) {
    if (!placePicked(s)) return null;
    const key = JSON.stringify([s.faces, s.region, s.edgeAngle]);
    if (chosenCache?.key === key) return chosenCache.chosen;
    const chosen = s.region ? regionTriangles(s.region) : surfaceTextureChosenTriangles(base, s.faces, s.edgeAngle);
    chosenCache = { key, chosen };
    return chosen;
  }

  /**
   * A region made ready to test points against (see SurfaceTextureRegion): per input triangle whether it faces the
   * region's way, the outline as (u0, v0, u1, v1, ...) with its box (u and v from, u and v to), and where a point of the
   * screen frame lies in the region's plane. Kept by the region: the same one is asked for by the cut and every weighting.
   */
  type RegionTest = { facing: Uint8Array; outline: Float64Array; box: [number, number, number, number]; at: (x: number, y: number, z: number) => [number, number] };
  const regionTests = new Map<string, RegionTest>();
  function regionTest(region: SurfaceTextureRegion): RegionTest {
    const key = JSON.stringify(region);
    const known = regionTests.get(key);
    if (known) return known;
    const { lo, size } = insideBox(base);
    const middle = [0, 1, 2].map((k) => lo[k] + size[k] / 2);
    const { right, up } = surfaceTextureRegionFrame(region.normal);
    // A point (x, y, z) of the screen frame is (x, z, -y) in the inside frame; so is a normal.
    const at = (x: number, y: number, z: number): [number, number] => {
      const dx = x - middle[0], dy = z - middle[1], dz = -y - middle[2];
      return [dx * right[0] + dy * right[1] + dz * right[2], dx * up[0] + dy * up[1] + dz * up[2]];
    };
    const I = base.indices;
    const fn = surfaceFaceNormals(base);
    const [nx, ny, nz] = region.normal;
    const facing = new Uint8Array(I.length / 3);
    for (let t = 0; t < facing.length; t += 1) {
      if (fn[t * 3] * nx + fn[t * 3 + 2] * ny - fn[t * 3 + 1] * nz >= REGION_FACING) facing[t] = 1;
    }
    const outline = Float64Array.from(region.points.flat());
    const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [u, w] of region.points) {
      box[0] = Math.min(box[0], u);
      box[1] = Math.min(box[1], w);
      box[2] = Math.max(box[2], u);
      box[3] = Math.max(box[3], w);
    }
    const test: RegionTest = { facing, outline, box, at };
    if (regionTests.size >= 32) regionTests.clear();
    regionTests.set(key, test);
    return test;
  }

  /**
   * How far a point (screen frame) lies inside a region's outline, mm, negative outside. More than `near` mm outside the
   * outline's box, only that distance to the box: the outline lies further still.
   */
  function regionDistance(test: RegionTest, x: number, y: number, z: number, near: number) {
    const [u, w] = test.at(x, y, z);
    const out = Math.max(test.box[0] - u, u - test.box[2], test.box[1] - w, w - test.box[3]);
    return out > near ? -out : surfaceTextureRegionDistance(test.outline, u, w);
  }

  /** Per input triangle whether a region has it (see chosenFaces): it faces the region's way and reaches into the outline's box. */
  function regionTriangles(region: SurfaceTextureRegion) {
    const test = regionTest(region);
    const v = base.vertices, I = base.indices;
    const out = new Uint8Array(I.length / 3);
    for (let t = 0; t < out.length; t += 1) {
      if (!test.facing[t]) continue;
      let u0 = Infinity, w0 = Infinity, u1 = -Infinity, w1 = -Infinity;
      for (let k = 0; k < 3; k += 1) {
        const i = I[t * 3 + k];
        const [u, w] = test.at(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]);
        u0 = Math.min(u0, u);
        w0 = Math.min(w0, w);
        u1 = Math.max(u1, u);
        w1 = Math.max(w1, w);
      }
      if (u1 >= test.box[0] && u0 <= test.box[2] && w1 >= test.box[1] && w0 <= test.box[3]) out[t] = 1;
    }
    return out;
  }

  /** The regions that count for a layer: its own (not for a text or an image once, see regionCut) and the later layers'. */
  function regionsOf(s: SurfaceTextureSettings) {
    return [...(s.region ? [s.region] : []), ...s.exceptRegions];
  }

  let regionCutCache: { key: string; state: RefinedState } | null = null;
  /**
   * The mesh cut along the outlines of the regions that count for this layer - its own, and the later layers' it leaves
   * alone (see SurfaceTextureSettings.region and exceptRegions) - so that the pattern ends right at an outline, along a
   * line of the mesh's points, not in the steps of its triangles: the border's wall and fade follow it from there as they
   * follow the edge of a picked face (see refineTransitions). Only triangles facing the region's way that the outline
   * crosses are cut, and no point comes closer than SURFACE_MIN_EDGE to one there was (see sliceByField): no slivers.
   * A text and an image once keep their points' values, and are not cut; the state as it was without a region.
   */
  function regionCut(state: RefinedState, s: SurfaceTextureSettings, maxTriangles: number): RefinedState {
    const regions = stuckOn(s) ? [] : regionsOf(s);
    if (!regions.length) return state;
    const key = `${state.key}|regions:${JSON.stringify(regions)}`;
    if (regionCutCache?.key === key) return regionCutCache.state;
    let mesh: SurfaceMesh = state.mesh;
    for (const region of regions) {
      const test = regionTest(region);
      const v = mesh.vertices, I = mesh.indices;
      const field = new Float64Array(v.length / 3);
      const known = new Uint8Array(v.length / 3);
      const sliced = new Uint8Array(I.length / 3);
      let any = false;
      for (let f = 0; f < sliced.length; f += 1) {
        if (!test.facing[mesh.parents[f]]) continue;
        let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < 3; k += 1) {
          const i = I[f * 3 + k];
          if (!known[i]) {
            // Exact within reach of the longest triangles: a cut along a triangle reaching further would be off.
            field[i] = regionDistance(test, v[i * 3], v[i * 3 + 1], v[i * 3 + 2], FADE_BEYOND);
            known[i] = 1;
          }
          lo = Math.min(lo, field[i]);
          hi = Math.max(hi, field[i]);
        }
        if (lo < 0 && hi > 0) {
          sliced[f] = 1;
          any = true;
        }
      }
      if (any) mesh = sliceByField(mesh, field, (i, j) => field[j] - field[i], 1e6, [0], sliced);
    }
    let next = state;
    if (mesh !== state.mesh) {
      if (mesh.indices.length / 3 > maxTriangles) mesh.limited = true;
      // A stone wall's points added by the cut take its heights from the triangles they were put in (see carryStoneHeights).
      const fixed = (s.pattern === "stones" || s.pattern === "roof") && state.fixed ? carryStoneHeights(state.mesh, state.fixed, mesh) : state.fixed;
      next = { ...withNormals(key, mesh, state.edge, state.crossMax, state.limited || Boolean(mesh.limited), state.slice, s.edgeAngle), fixed, straightAxis: state.straightAxis };
    }
    regionCutCache = { key, state: next };
    return next;
  }

  let bandCutCache: { key: string; state: RefinedState } | null = null;
  /**
   * The mesh cut along the ends of the height band (see SurfaceTextureSettings.zoneFrom), for a pattern stopping under a
   * wall there (see endsUnderWall): the border is a line of the mesh's points then, not the steps of its triangles.
   */
  function bandCut(state: RefinedState, s: SurfaceTextureSettings, maxTriangles: number): RefinedState {
    const levels = [s.zoneFrom > 0 ? s.zoneFrom : null, s.zoneTo < 100 ? s.zoneTo : null].filter((at) => at !== null).map((at) => base.min[2] + (at / 100) * (base.size[2] || 1));
    // A band of no height gets no pattern, and cut twice at one height the mesh came apart.
    if (!levels.length || s.zoneFrom >= s.zoneTo || !endsUnderWall(s)) return state;
    const key = `${state.key}|band:${levels.join()}`;
    if (bandCutCache?.key === key) return bandCutCache.state;
    const { vertices: v, indices: I, parents } = state.mesh;
    const field = Float64Array.from({ length: v.length / 3 }, (_, i) => v[i * 3 + 2]);
    const smoothFace = state.slice?.smoothFace;
    const sliced = Uint8Array.from(parents, (parent, f) => {
      if (smoothFace?.[parent]) return 0;
      const heights = [field[I[f * 3]], field[I[f * 3 + 1]], field[I[f * 3 + 2]]];
      return levels.some((level) => Math.min(...heights) < level && Math.max(...heights) > level) ? 1 : 0;
    });
    let next = state;
    if (sliced.includes(1)) {
      const mesh: SurfaceMesh = sliceByField(state.mesh, field, (i, j) => field[j] - field[i], 1e6, levels, sliced);
      const limited = state.limited || mesh.indices.length / 3 > maxTriangles;
      next = { ...withNormals(key, mesh, state.edge, state.crossMax, limited, state.slice, s.edgeAngle), fixed: state.fixed, straightAxis: state.straightAxis };
    }
    bandCutCache = { key, state: next };
    return next;
  }

  /**
   * Per point of a mesh whether the regions keep it smooth, or null without any (see SurfaceTextureSettings.region and
   * exceptRegions): outside the layer's own region or on its outline (cut there, see regionCut), or on no face facing its
   * way; inside a later layer's region or on its outline, on a face facing that region's way.
   */
  function regionFreePoints(mesh: SurfaceMesh, s: SurfaceTextureSettings) {
    const regions = regionsOf(s);
    if (!regions.length) return null;
    const v = mesh.vertices, I = mesh.indices, n = v.length / 3;
    const free = new Uint8Array(n);
    regions.forEach((region, k) => {
      const own = k === 0 && region === s.region;
      const test = regionTest(region);
      const on = new Uint8Array(n);
      for (let f = 0; f < I.length / 3; f += 1) {
        if (!test.facing[mesh.parents[f]]) continue;
        on[I[f * 3]] = 1;
        on[I[f * 3 + 1]] = 1;
        on[I[f * 3 + 2]] = 1;
      }
      for (let i = 0; i < n; i += 1) {
        if (free[i]) continue;
        if (!on[i]) {
          if (own) free[i] = 1;
          continue;
        }
        const d = regionDistance(test, v[i * 3], v[i * 3 + 1], v[i * 3 + 2], 1);
        if (own ? d <= SURFACE_MIN_EDGE : d >= -SURFACE_MIN_EDGE) free[i] = 1;
      }
    });
    return free;
  }
  let exceptCache: { key: string; except: Uint8Array | null } | null = null;
  /** Per input triangle whether another layer takes it (see SurfaceTextureSettings.exceptFaces); null: none. */
  function exceptedFaces(s: SurfaceTextureSettings) {
    if (s.faces.length || !s.exceptFaces.length) return null;
    const key = JSON.stringify([s.exceptFaces, s.edgeAngle]);
    if (exceptCache?.key === key) return exceptCache.except;
    const except = surfaceTextureChosenTriangles(base, s.exceptFaces, s.edgeAngle);
    exceptCache = { key, except };
    return except;
  }
  let fadeCache: { key: string; state: RefinedState; slope?: Float32Array<ArrayBuffer>; laid?: { values: Float32Array; blur: number } } | null = null;
  // The masks in the keys of the caches below (round 40): a number that changes whenever they do, compared number by
  // number with a copy of the last ones, instead of up to 20 masks of 20,000 triangles written out into each key.
  let maskCopy: SurfaceTextureMask[] | null = null;
  let maskStamp = 0;
  function masksKey(masks: SurfaceTextureMask[]) {
    if (!maskCopy || !sameSurfaceTextureMasks(maskCopy, masks)) {
      maskCopy = masks.map((mask) => ({ mode: mask.mode, planes: [...mask.planes], ...(mask.triangles ? { triangles: [...mask.triangles] } : {}), ...(mask.box ? { box: [...mask.box] } : {}) }));
      maskStamp += 1;
    }
    return maskStamp;
  }
  // Per input triangle what kind of face it is round the axis (see pointKindsFor), by axis.
  const faceKinds = new Map<number, Uint8Array>();
  /**
   * Per point of the mesh the kinds of faces it lies on round the axis, as bits: 1 a side (normal across the axis), 2 a
   * top or bottom (normal along it), 4 any other. A point on a side only is 1, one on a rim between side and top 3.
   */
  function pointKindsFor(mesh: SurfaceMesh, ax: number) {
    const kinds = baseFaceKinds(ax);
    const out = new Uint8Array(mesh.vertices.length / 3);
    const I = mesh.indices;
    for (let t = 0; t < I.length / 3; t += 1) {
      const k = kinds[mesh.parents[t]];
      out[I[t * 3]] |= k;
      out[I[t * 3 + 1]] |= k;
      out[I[t * 3 + 2]] |= k;
    }
    return out;
  }
  /** Per input triangle its kind round the axis (see pointKindsFor). */
  function baseFaceKinds(ax: number) {
    let kinds = faceKinds.get(ax);
    if (!kinds) {
      const I = base.indices;
      const fn = surfaceFaceNormals(base);
      kinds = new Uint8Array(I.length / 3);
      for (let f = 0; f < kinds.length; f += 1) {
        const l = Math.hypot(fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]);
        const na = Math.abs(fn[f * 3 + ax]);
        kinds[f] = l === 0 ? 4 : na < 0.1 ? 1 : na > 0.99 ? 2 : 4;
      }
      faceKinds.set(ax, kinds);
    }
    return kinds;
  }

  /** Per input triangle whether it is not one of `rim`'s top or bottom with the pattern: what cuts there skip. */
  function notOnRim(rim: SurfaceRim, smoothFace: Uint8Array, ax: number) {
    const v = base.vertices, I = base.indices;
    const fn = surfaceFaceNormals(base);
    const kinds = baseFaceKinds(ax);
    return Uint8Array.from({ length: I.length / 3 }, (_, f) => {
      if (smoothFace[f] || kinds[f] !== 2 || fn[f * 3 + ax] * rim.sign <= 0) return 1;
      return [0, 1, 2].every((k) => Math.abs(v[I[f * 3 + k] * 3 + ax] - rim.level) <= RIM_LEVEL) ? 0 : 1;
    });
  }

  /**
   * Tops and bottoms in rings (see ringValue) cut along them at `offsets` within `P`: their own rings where they show (not
   * where the side's rows take the whole top). Where the side's rows run over a rim (capEdge "over" or "fold"), each top's
   * or bottom's rings go on from the side's rows, which lie at those offsets along the axis: cut there too - all over, or
   * in the band folded over (see overValue).
   */
  function capRingCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, P: number, offsets: number[], skip: Uint8Array, maxTriangles: number, smoothFace: Uint8Array) {
    const over = layout.capEdge === "over", fold = layout.capEdge === "fold";
    let out = !over && ringsOnCaps(s, layout) ? sliceRings(mesh, s, layout, P, offsets, skip, maxTriangles) : mesh;
    if ((!over && !fold) || !layout.rims || out.limited) return out;
    const ax = AXIS_INDEX[s.axis];
    const mod = (x: number) => {
      const m = ((x % P) + P) % P;
      return m > P - 1e-9 * P ? 0 : m;
    };
    for (const rim of layout.rims) {
      const own = notOnRim(rim, smoothFace, ax);
      const sk = Uint8Array.from(skip, (k, f) => (k || own[f] ? 1 : 0));
      // A row at o along the axis lies on the top at a depth of sign × (o - level), round a circle at the radius less that.
      const depths = offsets.map((o) => mod(rim.sign * (o - rim.level)));
      const field = layout.outline ? depths : depths.map((d) => mod(rim.radius - d));
      const unique = [...new Set(field.map((o) => Math.round(o * 1e9) / 1e9))].sort((a, b) => a - b);
      const band = overBand(rim, rowPeriod(s, layout)) + P / 2;
      out = sliceRings(out, s, layout, P, unique, sk, maxTriangles, over ? null : layout.outline ? [0, band] : [rim.radius - band, rim.radius]);
      if (out.limited) break;
    }
    return out;
  }

  /**
   * Upright or slanted grooves running in from each rim (see rayValue) cut along them: the place across the grooves is
   * not linear on the top (the rings shorten inwards), so the triangles where they run are halved until it nearly is,
   * then cut at the profile's places (as sliceStripes), and along the rim's distance where they fade out.
   */
  function rayCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, smoothFace: Uint8Array, skip: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const P = layout.period;
    const a = (layout.angle * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const offsets = stripeOffsets(P, s, CROSS_STEPS[s.detail] / 2).map((o) => o / P);
    let out = mesh;
    for (const rim of layout.rims ?? []) {
      const own = notOnRim(rim, smoothFace, ax);
      const sk = Uint8Array.from(skip, (k, f) => (k || own[f] ? 1 : 0));
      const length = rimRing(layout.center[0], layout.center[1], rim, layout).lengthAt(0);
      const end = rayReach(rim, s, layout);
      const across = (x: number, y: number) => {
        const ring = rimRing(x, y, rim, layout);
        return (ring.turn * length * ca - (rim.level + rim.sign * ring.depth) * sa) / P;
      };
      const depthAt = (x: number, y: number) => rimRing(x, y, rim, layout).depth;
      const wrap = (length * ca) / P;
      const inZone = (f: number, c: number[], m: SurfaceMesh) => !sk[m.parents[f]] && Math.min(...c.map((i) => depthAt(m.vertices[i * 3 + i1], m.vertices[i * 3 + i2]))) < end + P;
      const fine = refineLinear(out, across, wrap, i1, i2, inZone, 0.03, maxTriangles);
      const v = fine.vertices, I = fine.indices;
      const X = new Float64Array(v.length / 3);
      for (let i = 0; i < X.length; i += 1) X[i] = across(v[i * 3 + i1], v[i * 3 + i2]);
      const sliced = Uint8Array.from({ length: I.length / 3 }, (_, f) => (inZone(f, [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]], fine) ? 1 : 0));
      const diff = (p: number, q: number) => {
        const d = X[q] - X[p];
        return wrap ? d - wrap * Math.round(d / wrap) : d;
      };
      out = soundOr(out, sliceByField(fine, X, diff, 1, offsets, sliced));
      // Where they fade out.
      const fade = layout.outline ? [end - P / 2, end] : [rim.radius - end, rim.radius - end + P / 2];
      out = soundOr(out, sliceRings(out, s, layout, 1e6, fade.filter((r) => r > 0), sk, maxTriangles, layout.outline ? [0, end + P] : [rim.radius - end - P, rim.radius], P));
      if (out.limited || out.indices.length / 3 > maxTriangles) {
        out.limited = true;
        break;
      }
    }
    return out;
  }

  /**
   * The cut mesh, or the one before when cutting left an edge open or shared by more than two triangles: slivers left
   * by cutting bumps' rims (three corners on a line) came out folded when cut again along the border.
   */
  function soundOr(before: SurfaceMesh, after: SurfaceMesh) {
    return badEdges(after.indices) > badEdges(before.indices) ? before : after;
  }

  /**
   * A border round the rims (capEdge "bead", see beadValue): cut along lines of equal distance to each rim at the places
   * of its round cross-section, closer to its foot where it is steep - on the sides along the axis, on the top or bottom
   * in rings (see sliceRings).
   */
  function beadCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, smoothFace: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const half = beadHalf(s, layout);
    const steps = Math.max(2, Math.round(CROSS_STEPS[s.detail] / 2));
    // The cross-section, and where the pattern under it has faded in again.
    const levels = [...Array.from({ length: steps }, (_, j) => half * Math.sin(((j + 1) / steps) * (Math.PI / 2))), BEAD_KEEP[1] * half];
    const reach = BEAD_KEEP[1] * half;
    const kinds = baseFaceKinds(ax);
    let out = mesh;
    for (const rim of layout.rims ?? []) {
      const v = out.vertices, I = out.indices;
      const F = new Float64Array(v.length / 3);
      for (let i = 0; i < F.length; i += 1) F[i] = rim.sign * (rim.level - v[i * 3 + ax]);
      const sliced = Uint8Array.from({ length: I.length / 3 }, (_, f) => {
        const parent = out.parents[f];
        if (smoothFace[parent] || kinds[parent] !== 1) return 0;
        const a = F[I[f * 3]], b = F[I[f * 3 + 1]], c = F[I[f * 3 + 2]];
        return Math.max(a, b, c) > 0 && Math.min(a, b, c) < reach ? 1 : 0;
      });
      out = soundOr(out, sliceByField(out, F, (i, j) => F[j] - F[i], 1e6, levels, sliced));
      const field = layout.outline ? levels : levels.map((t) => rim.radius - t).filter((r) => r > 0).sort((a, b) => a - b);
      const band: [number, number] = layout.outline ? [0, reach] : [rim.radius - reach, rim.radius];
      out = soundOr(out, sliceRings(out, s, layout, 1e6, field, notOnRim(rim, smoothFace, ax), maxTriangles, band, half));
      if (out.indices.length / 3 > maxTriangles) {
        out.limited = true;
        break;
      }
    }
    return out;
  }
  /**
   * The long strips CAD gives a round side in (a cylinder's: 40 mm along the axis, 1 mm round it) cut across at levels
   * `edge` apart along the axis, two strips' halves together as one (see sliceByField): halved in their own shape they
   * came out in slivers by the hundred thousand - the budget ran out before the grid was even, and the pattern showed the
   * strips as streaks. Only needles (see hasNeedles) on faces that do not stay smooth, reaching over more than two levels.
   */
  function cutStrips(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, edge: number, smoothFace: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const v = mesh.vertices, I = mesh.indices;
    const F = new Float64Array(v.length / 3), A = new Float64Array(v.length / 3);
    for (let i = 0; i < F.length; i += 1) {
      F[i] = v[i * 3 + ax];
      A[i] = Math.atan2(v[i * 3 + i2] - layout.center[1], v[i * 3 + i1] - layout.center[0]) * layout.radius;
    }
    const turn = 2 * Math.PI * layout.radius;
    const sliced = new Uint8Array(I.length / 3);
    let any = false;
    for (let f = 0; f < sliced.length; f += 1) {
      if (smoothFace[mesh.parents[f]]) continue;
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      if (Math.max(F[a], F[b], F[c]) - Math.min(F[a], F[b], F[c]) <= 2 * edge) continue;
      const area2 = Math.hypot(...faceCross(v, a, b, c));
      let longest = 0;
      for (const [p, q] of [[a, b], [b, c], [c, a]]) longest = Math.max(longest, (v[p * 3] - v[q * 3]) ** 2 + (v[p * 3 + 1] - v[q * 3 + 1]) ** 2 + (v[p * 3 + 2] - v[q * 3 + 2]) ** 2);
      if (area2 > 0 && longest > 8 * area2) {
        sliced[f] = 1;
        any = true;
      }
    }
    if (!any) return mesh;
    const around = (i: number, j: number) => {
      const d = A[j] - A[i];
      return d - turn * Math.round(d / turn);
    };
    return soundOr(mesh, sliceByField(mesh, F, (i, j) => F[j] - F[i], edge, [0], sliced, around));
  }

  /**
   * Bark: cut along lines of equal value (each point's on its circle, see circleValue) at a few heights, so the furrows'
   * steep flanks run along the edges. Taken at the grid's points alone, a flank crossing the grid at a slant came out as
   * a zip of small triangles along each furrow, and smoothing over the neighbours (see smoothedValues) only blurred it.
   * The values come back with the mesh (every point's), to be taken as they are: a point on a cut has its level - its
   * value taken afresh strayed a little from the line's, and the flanks came out crinkled along the cuts. Faces in `skip`
   * stay as they are; over the budget nothing is cut and no values come back.
   */
  function barkLevelCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, blur: number, maxTriangles: number, skip: Uint8Array) {
    const v = mesh.vertices, I = mesh.indices;
    const { normals, crease } = normalsAndCreases(v, I, s.edgeAngle);
    const F = new Float64Array(v.length / 3);
    for (let i = 0; i < F.length; i += 1) F[i] = circleValue(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2], s, layout, blur);
    const steps = CROSS_STEPS[s.detail] / 2;
    const levels = Array.from({ length: steps }, (_, k) => (k + 0.5) / steps);
    // Not at a sharp edge (a log's rim): a point there has a value for either face, and the cuts towards it took the
    // bark's levels onto the end - which turned over there.
    const sliced = Uint8Array.from({ length: I.length / 3 }, (_, f) => (skip[mesh.parents[f]] || crease[I[f * 3]] || crease[I[f * 3 + 1]] || crease[I[f * 3 + 2]] ? 0 : 1));
    const cut = sliceByField(mesh, F, (i, j) => F[j] - F[i], 1e6, levels, sliced, null, true);
    if (cut.indices.length / 3 > maxTriangles || badEdges(cut.indices) > badEdges(mesh.indices)) return { mesh, values: null };
    return { mesh: cut, values: Float32Array.from(cut.field!) };
  }

  /**
   * The faces S-shaped tiles are cut on (see roofTileCuts), by input triangle, with the normal their courses follow: flat
   * slopes, and round the axis a cone. Null when there are none. Not on a side that bends on softly (a dome, a round
   * barn's roof), where every facet would lay its courses a little differently: that is refined as the other coverings.
   * Nor where the tiles are too small to be cut, or so many that the cuts would not fit into the budget.
   */
  function roofTileFaces(s: SurfaceTextureSettings, smoothFace: Uint8Array, layout: SurfaceTextureLayout, maxTriangles: number) {
    if (s.pattern !== "roof" || s.roofType !== "sTile") return null;
    const v = base.vertices, I = base.indices, count = I.length / 3;
    const round = s.projection === "cylinder" && s.axis === "z";
    const normal = surfaceFaceNormals(base), across = new Float64Array(count);
    const byEdge = new Map<number, number>();
    const neighbours = Array.from({ length: count }, () => [] as number[]);
    for (let f = 0; f < count; f += 1) {
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        const key = Math.min(p, q) * 67108864 + Math.max(p, q);
        const other = byEdge.get(key);
        if (other === undefined) byEdge.set(key, f);
        else {
          neighbours[f].push(other);
          neighbours[other].push(f);
        }
      }
      across[f] = Math.hypot(normal[f * 3], normal[f * 3 + 1]);
    }
    const cosine = (f: number, g: number) => normal[f * 3] * normal[g * 3] + normal[f * 3 + 1] * normal[g * 3 + 1] + normal[f * 3 + 2] * normal[g * 3 + 2];
    const same = (f: number, g: number) => (round ? Math.abs(across[f] - across[g]) < 1e-3 && normal[f * 3 + 2] * normal[g * 3 + 2] >= 0 : cosine(f, g) > 1 - 1e-7);
    const softly = Math.cos((s.edgeAngle * Math.PI) / 180);
    const group = new Int32Array(count).fill(-1);
    const groups: { normal: readonly [number, number, number]; across: number; soft: boolean }[] = [];
    for (let seed = 0; seed < count; seed += 1) {
      if (group[seed] >= 0 || smoothFace[seed] || across[seed] < ROOF_LEVEL) continue;
      const made = { normal: [normal[seed * 3], normal[seed * 3 + 1], normal[seed * 3 + 2]] as const, across: across[seed], soft: false };
      const id = groups.push(made) - 1;
      const stack = [seed];
      group[seed] = id;
      while (stack.length) {
        const f = stack.pop()!;
        for (const g of neighbours[f]) {
          if (same(seed, g)) {
            if (group[g] < 0 && !smoothFace[g]) {
              group[g] = id;
              stack.push(g);
            }
          } else if (cosine(f, g) > softly) made.soft = true;
        }
      }
    }
    let any = false, all = true, area = 0;
    for (let f = 0; f < count; f += 1) {
      if (group[f] >= 0 && groups[group[f]].soft) group[f] = -1;
      if (group[f] >= 0) {
        any = true;
        area += Math.hypot(...faceCross(v, I[f * 3], I[f * 3 + 1], I[f * 3 + 2])) / 2;
      } else if (!smoothFace[f]) all = false;
    }
    if (!any) return null;
    const { W } = roofFit(s.roofType, s.spacing, s.roofWidth, round ? 2 * Math.PI * layout.radius : null);
    if (Math.min(W, s.spacing) <= 4 * S_TILE_WALL) return null;
    // A strip of a tile came out at 8 to 12 triangles on gable roofs, with those along its cuts.
    if ((area / (W * s.spacing)) * sTileCutPlaces(W, s.detail).length * 8 > maxTriangles) return null;
    return { group, groups, all, round };
  }

  /**
   * S-shaped tiles cut instead of refined, as bricks are along their joints: level at both sides of every course's butt,
   * and up the slope at both sides of every tile's edge and at the places of its profile (see sTilePlaces). Every triangle
   * then lies within one strip of one tile, where the height is linear, so the edges come out straight at every detail. The
   * points' heights come back with it (NaN off these faces), told by the face they lie on: a point's own normal is bent by
   * the faces round it, and lays the courses a little higher or lower.
   */
  function roofTileCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, faces: NonNullable<ReturnType<typeof roofTileFaces>>) {
    const eave = layout.roofEave ?? { z: 0, y: 0 };
    const P = s.spacing, turn = 2 * Math.PI * layout.radius;
    const { W, count } = roofFit(s.roofType, P, s.roofWidth, faces.round ? turn : null);
    const placed = (m: SurfaceMesh, id: number) => {
      const { normal: [nx, ny], across } = faces.groups[id];
      const v = m.vertices, n = v.length / 3;
      const U = new Float64Array(n), V = new Float64Array(n);
      for (let i = 0; i < n; i += 1) {
        const x = v[i * 3], y = v[i * 3 + 1];
        U[i] = faces.round ? aroundAngle(layout, x, y) * layout.radius : (-ny * x + nx * y) / across;
        V[i] = (v[i * 3 + 2] - eave.z) / across;
      }
      const du = (i: number, j: number) => {
        const d = U[j] - U[i];
        return faces.round ? d - turn * Math.round(d / turn) : d;
      };
      return { U, V, du, dv: (i: number, j: number) => V[j] - V[i] };
    };
    // At the axis there is no angle: the triangles at a cone's tip are cut level only.
    const atAxis = (m: SurfaceMesh, i: number) => faces.round && Math.hypot(m.vertices[i * 3] - layout.center[0], m.vertices[i * 3 + 1] - layout.center[1]) < 1e-6;
    const on = (m: SurfaceMesh, id: number, tip: boolean) => Uint8Array.from({ length: m.indices.length / 3 }, (_, f) => (faces.group[m.parents[f]] === id && (tip || ![0, 1, 2].some((k) => atAxis(m, m.indices[f * 3 + k]))) ? 1 : 0));
    const wall = S_TILE_WALL;
    const places = sTileCutPlaces(W, s.detail);
    const ids = faces.groups.flatMap(({ soft }, id) => (soft ? [] : [id]));
    let out = mesh;
    for (const id of ids) {
      let F = placed(out, id);
      out = sliceByField(out, F.V, F.dv, P, [wall, P - wall], on(out, id, true), F.du);
      F = placed(out, id);
      const V = F.V;
      out = sliceByField(out, F.U, F.du, W, places, on(out, id, false), F.dv, false, (p, q) => Math.abs(V[p] - V[q]) < 1e-9);
    }
    const sum = new Float64Array(out.vertices.length / 3), met = new Uint8Array(sum.length);
    for (const id of ids) {
      const F = placed(out, id);
      const seen = new Uint8Array(sum.length);
      for (let f = 0; f < out.indices.length / 3; f += 1) {
        if (faces.group[out.parents[f]] !== id) continue;
        for (let k = 0; k < 3; k += 1) {
          const i = out.indices[f * 3 + k];
          if (seen[i] || atAxis(out, i)) continue;
          seen[i] = 1;
          met[i] += 1;
          sum[i] += roofValue(s.roofType, F.U[i], F.V[i], P, W, 0, count, s.seed);
        }
      }
    }
    // Where two slopes meet, one height all along: a straight ridge. Each side's tiles end there at places of their own, and
    // with the heights of either the ridge came out as a comb.
    const values = Float32Array.from(sum, (value, i) => {
      if (!met[i]) return NaN;
      const height = met[i] > 1 ? RIDGE_HEIGHT : value;
      return s.direction === "inward" ? 1 - height : height;
    });
    return { mesh: out, values };
  }

  /**
   * A weave round the axis cut along its stakes and rows (see weave): upright at places across each stake's round back,
   * steepest by its edges, and level at the joints between the rows and across the weavers' bands. Its stakes rise from
   * the weaver at a slant to the grid, and their sides and the rows' joints came out in a sawtooth over its diagonals.
   * Only on the sides round the axis (not on a top or bottom, nor on faces staying smooth).
   */
  function weaveCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, smoothFace: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const S = layout.cell, rowH = (2 / 3) * S;
    const r = (clamp(s.width, 0.1, 1) * S) / 4;
    const kinds = baseFaceKinds(ax);
    const sides = (m: SurfaceMesh) => Uint8Array.from({ length: m.indices.length / 3 }, (_, f) => (!smoothFace[m.parents[f]] && kinds[m.parents[f]] === 1 ? 1 : 0));
    const turn = 2 * Math.PI * layout.radius;
    let v = mesh.vertices;
    const U = Float64Array.from({ length: v.length / 3 }, (_, i) => aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius);
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return d - turn * Math.round(d / turn);
    };
    const unique = (places: number[], P: number) => {
      const eps = Math.min(SURFACE_MIN_EDGE, P / 4);
      const out: number[] = [];
      for (const place of places) {
        const o = ((place % P) + P) % P;
        if (!out.some((known) => Math.abs(known - o) < eps || Math.abs(known - o) > P - eps)) out.push(o);
      }
      return out.sort((a, b) => a - b);
    };
    const across = unique(WEAVE_STAKE_PLACES.flatMap((t) => [t * r, S - t * r]), S);
    const stakes = soundOr(mesh, sliceByField(mesh, U, du, S, across, sides(mesh)));
    v = stakes.vertices;
    const V = Float64Array.from({ length: v.length / 3 }, (_, i) => v[i * 3 + ax]);
    const rows = (places: readonly number[]) => {
      const along = unique([0, ...places.flatMap((t) => [rowH * (0.5 - 0.5 * t), rowH * (0.5 + 0.5 * t)])], rowH);
      return soundOr(stakes, sliceByField(stakes, V, (i, j) => V[j] - V[i], rowH, along, sides(stakes)));
    };
    // Every place within the budget; else the bands' first places alone, as they were cut before; else the stakes alone
    // (over the budget all cuts were left out before, and the stakes and joints came out in teeth over the grid).
    const fits = (m: SurfaceMesh) => m.indices.length / 3 <= maxTriangles;
    const full = rows(WEAVE_BAND_PLACES);
    if (fits(full)) return full;
    const fewer = rows(WEAVE_BAND_PLACES.slice(0, WEAVE_BAND_FIRST));
    if (fits(fewer)) return fewer;
    return fits(stakes) ? stakes : mesh;
  }

  /**
   * Carbon round the axis cut along its bands (see carbon): upright at places across the edges of the upright bands, level
   * at the same places of the crossing bands - where a band falls off to the gap beside it. Over the grid's diagonals the
   * gaps came out in a sawtooth. Only on the sides round the axis, as a weave's cuts.
   */
  function carbonCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, smoothFace: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const Su = layout.cell, Sv = carbonCrossWidth(s, layout);
    const w = clamp(s.width, 0.1, 1);
    const kinds = baseFaceKinds(ax);
    const sides = (m: SurfaceMesh) => Uint8Array.from({ length: m.indices.length / 3 }, (_, f) => (!smoothFace[m.parents[f]] && kinds[m.parents[f]] === 1 ? 1 : 0));
    // Both edges of a band, its middle half a spacing in; at full width the two outermost meet in the gap, once.
    const places = (S: number) => {
      const half = CARBON_PLACES.map((t) => ((CARBON_FLAT + t * (1 - CARBON_FLAT)) * w * S) / 2);
      return [...new Set(half.flatMap((h) => [S / 2 - h, S / 2 + h]).map((x) => Number((x % S).toFixed(6))))];
    };
    const turn = 2 * Math.PI * layout.radius;
    let v = mesh.vertices;
    const U = Float64Array.from({ length: v.length / 3 }, (_, i) => aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius);
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return d - turn * Math.round(d / turn);
    };
    let out = soundOr(mesh, sliceByField(mesh, U, du, Su, places(Su), sides(mesh)));
    v = out.vertices;
    const V = Float64Array.from({ length: v.length / 3 }, (_, i) => v[i * 3 + ax]);
    out = soundOr(out, sliceByField(out, V, (i, j) => V[j] - V[i], Sv, places(Sv), sides(out)));
    return out.indices.length / 3 > maxTriangles ? mesh : out;
  }

  /**
   * The faces to refine cut into squares along the axes first, their size what halving them a few times takes to `edge`.
   * Halved as they come, a box's sides went from half as fine as asked for to twice as fine, four times the triangles, in one step:
   * the budget took the coarser one, and the cushions' leather was lost in it.
   */
  function squareStart(mesh: SurfaceMesh, edge: number, smoothFace: Uint8Array) {
    const side = (edge / Math.SQRT2) * 0.999;
    const P = side * 2 ** Math.max(0, Math.floor(Math.log2(SQUARE_START / side)));
    const fn = surfaceFaceNormals(base);
    // Across one axis after the other, all faces along it at once: cut face by face, one got the next one's points on
    // the edge they share and was no longer a plain rectangle to cut.
    let out = mesh;
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = projectionAxes(k);
      const v = out.vertices, parents = out.parents;
      const field = Float64Array.from({ length: v.length / 3 }, (_, i) => v[i * 3 + k] - base.min[k]);
      const sliced = Uint8Array.from({ length: parents.length }, (_, f) => (!smoothFace[parents[f]] && Math.abs(fn[parents[f] * 3 + k]) < 0.7 ? 1 : 0));
      // A whole number of them from end to end of the body.
      const size = base.size[k] / Math.max(1, Math.ceil(base.size[k] / P - 1e-6));
      // Along the cut: on a straight face one of the two others stays the same.
      if (sliced.includes(1)) out = sliceByField(out, field, (i, j) => field[j] - field[i], size, [0], sliced, (i, j) => v[j * 3 + a] - v[i * 3 + a] + v[j * 3 + b] - v[i * 3 + b]);
    }
    return soundOr(mesh, out);
  }

  /**
   * Tufted round the axis: each flat top or bottom with the pattern by its outline, whatever its shape (a disc, a ring, a
   * hexagon), short of what the slope or wall at a sharp edge takes.
   */
  function tuftCapEdges(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
    const ax = AXIS_INDEX[s.axis], [i1, i2] = acrossAxes(s.axis);
    const v = base.vertices, I = base.indices, fn = surfaceFaceNormals(base);
    const smooth = smoothBaseVertices(s, layout).faces;
    const outlines = new Map<string, Map<number, [number, number]>>();
    for (let f = 0; f < I.length / 3; f += 1) {
      const level = v[I[f * 3] * 3 + ax];
      if (smooth[f] || Math.abs(fn[f * 3 + ax]) <= 0.99 || Math.abs(v[I[f * 3 + 1] * 3 + ax] - level) + Math.abs(v[I[f * 3 + 2] * 3 + ax] - level) > RIM_LEVEL) continue;
      const key = capKey(level, fn[f * 3 + ax]);
      let edges = outlines.get(key);
      if (!edges) outlines.set(key, (edges = new Map()));
      // An edge two of its triangles share is not on the outline.
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        const edge = Math.min(p, q) * 67108864 + Math.max(p, q);
        if (!edges.delete(edge)) edges.set(edge, [p, q]);
      }
    }
    const short = (s.keepEdges ? s.fade + s.margin : 0) + tuftWall(s);
    return new Map([...outlines].map(([key, edges]) => {
      const lines = Float64Array.from([...edges.values()].flatMap(([p, q]) => [v[p * 3 + i1], v[p * 3 + i2], v[q * 3 + i1], v[q * 3 + i2]]));
      return [key, (a: number, b: number) => {
        let least = Infinity;
        for (let k = 0; k < lines.length; k += 4) least = Math.min(least, segmentReach(lines[k] - a, lines[k + 1] - b, lines[k + 2] - a, lines[k + 3] - b));
        return least - short;
      }];
    }));
  }

  /**
   * Tufted all round: each flat side by the sharp edges round it that lie slanting or within the body, a pyramid's or a
   * step's - there its cushions ran on to the edge and met the next side's in two flat faces. The edges where the
   * lattice ends anyway (see keptRanges) do not count: a box has no such sides.
   */
  function tuftSideEdges(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
    const v = base.vertices, I = base.indices, fn = surfaceFaceNormals(base);
    const smooth = smoothBaseVertices(s, layout).faces;
    const sharp = Math.cos((s.edgeAngle * Math.PI) / 180);
    const T = I.length / 3;
    const edges = new EdgeTable(I.length);
    const beside = new Int32Array(I.length).fill(-1);
    for (let h = 0; h < I.length; h += 1) {
      const p = I[h], q = I[h - (h % 3) + ((h + 1) % 3)];
      const other = edges.get(p, q);
      if (other < 0) edges.set(p, q, h);
      else {
        beside[h] = (other - (other % 3)) / 3;
        beside[other] = (h - (h % 3)) / 3;
      }
    }
    const dot = (f: number, g: number) => fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2];
    const wall = (s.keepEdges ? s.fade + s.margin : 0) + tuftWall(s);
    const taken = new Uint8Array(T);
    const sides: TuftSide[] = [];
    for (let first = 0; first < T; first += 1) {
      if (taken[first] || smooth[first]) continue;
      const faces = [first];
      taken[first] = 1;
      const lines: number[] = [];
      let area = 0;
      for (let at = 0; at < faces.length; at += 1) {
        const f = faces[at];
        area += Math.hypot(...faceCross(v, I[f * 3], I[f * 3 + 1], I[f * 3 + 2])) / 2;
        for (let k = 0; k < 3; k += 1) {
          const g = beside[f * 3 + k];
          if (g >= 0 && dot(first, g) > 0.99999) {
            if (!taken[g]) {
              taken[g] = 1;
              faces.push(g);
            }
            continue;
          }
          // A soft bend: the cushions run on over it.
          if (g >= 0 && dot(f, g) > sharp && !smooth[g]) continue;
          const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
          const ends = [0, 1, 2].some((c) => Math.abs(fn[first * 3 + c]) < 0.999 && Math.abs(v[p * 3 + c] - v[q * 3 + c]) < 1e-4 && (Math.abs(v[p * 3 + c] - base.min[c]) < 1e-3 || Math.abs(v[p * 3 + c] - base.min[c] - base.size[c]) < 1e-3));
          if (!ends) lines.push(p, q);
        }
      }
      // A mesh of many small faces has no sides to speak of.
      if (!lines.length || area < s.spacing * s.spacing) continue;
      const normal: [number, number, number] = [fn[first * 3], fn[first * 3 + 1], fn[first * 3 + 2]];
      const p0 = I[first * 3] * 3;
      const at = normal[0] * v[p0] + normal[1] * v[p0 + 1] + normal[2] * v[p0 + 2];
      const ends = Float64Array.from(lines.flatMap((p) => [v[p * 3], v[p * 3 + 1], v[p * 3 + 2]]));
      const spot = [0, 0, 0];
      sides.push({
        normal,
        at,
        edge: (k, a, b) => {
          const [i, j] = k === 0 ? [1, 2] : k === 1 ? [0, 2] : [0, 1];
          spot[i] = a;
          spot[j] = b;
          spot[k] = (at - normal[i] * a - normal[j] * b) / normal[k];
          let least = Infinity;
          for (let e = 0; e < ends.length; e += 6) {
            const dx = ends[e + 3] - ends[e], dy = ends[e + 4] - ends[e + 1], dz = ends[e + 5] - ends[e + 2];
            const px = spot[0] - ends[e], py = spot[1] - ends[e + 1], pz = spot[2] - ends[e + 2];
            const along = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
            least = Math.min(least, (px - along * dx) ** 2 + (py - along * dy) ** 2 + (pz - along * dz) ** 2);
          }
          return Math.sqrt(least) - wall;
        },
      });
      if (sides.length > TUFT_SIDES_MOST) return undefined;
    }
    return sides.length ? sides : undefined;
  }

  /**
   * Tufting: refined round its buttons and along what is sewn on its seams, then cut along the seams - their bottom is a
   * line, over the grid it came out in a zigzag - and beside them where a cushion rises steeply, along the plain frame,
   * and in rings round the buttons, whose rims are steep. Per input face in the plane it is seen in, or round the axis.
   */
  function tuftCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, edge: number, scale: number, maxTriangles: number, smoothFace: Uint8Array) {
    const frames = layout.tufts;
    if (!frames) return mesh;
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const fn = surfaceFaceNormals(base);
    const ball = layout.tuftBall;
    const inputs = base.indices.length / 3;
    // On a ball an input face may lie on several charts: cut where they meet, and counted once per chart.
    if (ball) mesh = chartedMesh(mesh, ball, s, layout, smoothFace);
    /** Per input face the lattice it takes (see SurfaceTextureLayout.tufts), 255 for none. */
    const charts = ball ? Uint8Array.from({ length: inputs * ball.charts }, (_, f) => (smoothFace[f % inputs] ? 255 : Math.floor(f / inputs))) : Uint8Array.from({ length: base.indices.length / 3 }, (_, f) => {
      if (smoothFace[f]) return 255;
      const n = [Math.abs(fn[f * 3]), Math.abs(fn[f * 3 + 1]), Math.abs(fn[f * 3 + 2])];
      if (s.projection === "cylinder") return layout.tuftCaps?.has(capKey(base.vertices[base.indices[f * 3] * 3 + ax], fn[f * 3 + ax])) && n[ax] > 0.99 ? i1 + 3 : TUFT_ROUND;
      if (s.projection === "flat") return n[ax] < 0.1 ? 255 : i1;
      return n[0] >= n[1] && n[0] >= n[2] ? 1 : n[1] >= n[2] ? 0 : 3;
    });
    const used = [...new Set(charts)].filter((c) => c !== 255);
    // Lattices are cut one by one: each has its own size, and a point on the edge of two its own place in either. Those of a
    // ball are all one size, so its charts are cut together: all of them along what is the same seen from each, and along
    // the seams those that do not touch.
    const groupOf = (members: number[]): TuftGroup => ({ chart: members[0], has: Uint8Array.from({ length: 256 }, (_, c) => (members.includes(c) ? 1 : 0)) });
    const groups = ball ? (used.length ? [groupOf(used)] : []) : used.map((chart) => groupOf([chart]));
    const seamGroups = ball ? ball.apart.map((members) => members.filter((c) => used.includes(c))).filter((members) => members.length).map(groupOf) : null;
    const asInput = (m: SurfaceMesh) => (ball ? { ...m, parents: Uint32Array.from(m.parents, (f) => f % inputs) } : m);
    /** Where point `i` lies in a lattice's plane. */
    const placeOf = (chart: number, v: ArrayLike<number>, i: number): [number, number] => {
      if (ball) return ball.place(chart);
      if (chart === TUFT_ROUND) return [aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius, tuftUpAt(v[i * 3 + ax], layout)];
      if (s.projection !== "allRound") return [v[i * 3 + i1], v[i * 3 + i2]];
      return chart === 1 ? [v[i * 3 + 1], v[i * 3 + 2]] : chart === 0 ? [v[i * 3], v[i * 3 + 2]] : [v[i * 3], v[i * 3 + 1]];
    };
    const sizes = frames.map((frame) => tuftSizes(s, frame));
    const length = (v: ArrayLike<number>, a: number, b: number) => Math.hypot(v[a * 3] - v[b * 3], v[a * 3 + 1] - v[b * 3 + 1], v[a * 3 + 2] - v[b * 3 + 2]);
    /** What the lattice has to know of a point on input face `f`. */
    const aim = (chart: number, x: number, y: number, z: number, f: number) => {
      const at = [x, y, z];
      if (ball) ball.aim(at[i1] - layout.center[0], at[i2] - layout.center[1], at[ax]);
      else if (s.projection === "cylinder") aimTufts(chart, at[i1], at[i2], at[ax], fn[f * 3 + ax], layout);
      else if (layout.tuftSides) aimTuftSides(x, y, z, fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2], layout);
    };
    /** A value per point of the faces of one lattice. */
    const fieldOf = (m: SurfaceMesh, group: TuftGroup, at: (u: number, v: number, frame: TuftFrame) => number) => {
      const field = new Float64Array(m.vertices.length / 3).fill(NaN);
      const I = m.indices;
      for (let k = 0; k < I.length; k += 1) {
        const i = I[k];
        const f = m.parents[Math.floor(k / 3)], chart = charts[f];
        if (!group.has[chart] || !Number.isNaN(field[i])) continue;
        const v = m.vertices;
        aim(chart, v[i * 3], v[i * 3 + 1], v[i * 3 + 2], f);
        field[i] = at(...placeOf(chart, v, i), frames[chart]);
      }
      return field;
    };
    /** Split edges longer than `size` within `reach` of a place, over a few rounds, closing in on it. */
    const refineNear = (m: SurfaceMesh, size: (chart: number) => number, reach: (chart: number) => number, away: (u: number, v: number, frame: TuftFrame) => number) => {
      let cur = m;
      for (const group of groups) {
        const fine = size(group.chart) * scale, to = reach(group.chart);
        if (!(to > 0) || fine >= edge) continue;
        for (let round = 0; round < 6 && !cur.limited; round += 1) {
          const field = fieldOf(cur, group, away);
          const flags = new Uint8Array(field.length);
          const { vertices: v, indices: I } = cur;
          let any = false;
          for (let t = 0; t < I.length; t += 3) {
            if (!group.has[charts[cur.parents[t / 3]]]) continue;
            for (let k = 0; k < 3; k += 1) {
              const a = I[t + k], b = I[t + ((k + 1) % 3)];
              const long = length(v, a, b);
              if (long <= 1.01 * fine || Math.min(field[a], field[b]) > to + 0.5 * long) continue;
              flags[a] = flags[b] = 1;
              any = true;
            }
          }
          if (!any) break;
          const next = subdivide(cur, Math.max(fine, edge / 2 ** (round + 1)), maxTriangles, null, flags, null, Uint8Array.from(cur.parents, (f) => group.has[charts[f]]));
          if (next.limited) return { ...cur, limited: true };
          const parents = cur.parents;
          cur = { vertices: next.vertices, indices: next.indices, parents: Uint32Array.from(next.parents, (f) => parents[f]) };
        }
      }
      return cur;
    };
    let fine = mesh;
    if (s.tuftSeam === "stitched" || s.tuftSeam === "cord") {
      // A cord is the same all along; a stitch is not.
      fine = refineNear(fine, (c) => sizes[c].seam * (s.tuftSeam === "cord" ? 2 : 0.9), (c) => sizes[c].seam, (u, v, frame) => tuftSeamNear(u, v, s, frame));
    }
    // The buttons take what the cuts below leave of the budget; coarser where that is too little for their own surface.
    const smoothFaced = s.tuftButtonSurface === "smooth";
    for (const coarser of [1, 1.3, 1.7, 2.3, 3.4]) {
      const buttons = refineNear(fine, (c) => coarser * tuftButtonEdge(s, sizes[c].button), (c) => sizes[c].button, (u, v, frame) => Math.max(0, tuftButtonAway(u, v, s, frame)));
      if (buttons.limited || (buttons.indices.length / 3 > Math.max(TUFT_GRID_SHARE * maxTriangles, (1.1 * mesh.indices.length) / 3) && coarser < 3)) continue;
      fine = buttons;
      break;
    }
    // Cuts only add triangles: once they go beyond the budget the rest of a pass is not begun, as its result is not taken.
    let over = false;
    /** Cut along the places `levels` of a distance (mm), only in triangles that reach them and lie within `within`. */
    const cutAt = (m: SurfaceMesh, group: TuftGroup, levels: number[], within: number, at: (u: number, v: number, frame: TuftFrame) => number, only: ((u: number, v: number, frame: TuftFrame) => boolean) | null = null) => {
      over ||= m.indices.length / 3 > maxTriangles;
      if (over) return m;
      const field = fieldOf(m, group, at);
      const lo = Math.min(...levels), hi = Math.max(...levels);
      const I = m.indices;
      const sliced = new Uint8Array(I.length / 3);
      let any = false, count = sliced.length;
      const allowed = only ? fieldOf(m, group, (u, v, frame) => (only(u, v, frame) ? 1 : 0)) : null;
      // An input face of this lattice each point lies on.
      const face = new Int32Array(field.length);
      for (let k = 0; k < I.length; k += 1) if (group.has[charts[m.parents[Math.floor(k / 3)]]]) face[I[k]] = m.parents[Math.floor(k / 3)];
      const spot = [0, 0, 0];
      const between = (p: number, q: number, share: number) => {
        for (let c = 0; c < 3; c += 1) spot[c] = m.vertices[p * 3 + c] + share * (m.vertices[q * 3 + c] - m.vertices[p * 3 + c]);
        const chart = charts[face[p]];
        aim(chart, spot[0], spot[1], spot[2], face[p]);
        return at(...placeOf(chart, spot, 0), frames[chart]);
      };
      for (let f = 0; f < sliced.length; f += 1) {
        if (!group.has[charts[m.parents[f]]]) continue;
        const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
        const least = Math.min(field[a], field[b], field[c]), most = Math.max(field[a], field[b], field[c]);
        if (!(least > -within && most < within) || most < lo || least > hi) continue;
        if (allowed && !(allowed[a] || allowed[b] || allowed[c])) continue;
        sliced[f] = 1;
        any = true;
        // Every level through a triangle makes at least one more of it. Tiny cushions on a large body made millions, over minutes.
        for (const level of levels) if (level > least + SURFACE_MIN_EDGE && level < most - SURFACE_MIN_EDGE) count += 1;
      }
      over = count > maxTriangles;
      if (over) return m;
      // A period beyond any distance: every level is cut once.
      return any ? sliceByField(m, field, (i, j) => field[j] - field[i], 1e7, levels, sliced, null, false, null, between) : m;
    };
    // How close beside a seam a cushion is cut, as shares of its half; fewer where the budget asks for it.
    const besides = { coarse: [[0.12], []], medium: [[0.04, 0.16], [0.1], []], fine: [[0.02, 0.07, 0.18], [0.08], []] }[s.detail];
    for (const [pass, beside] of besides.entries()) {
      // The cuts take a good half as many triangles again as there are, or more: not begun where they cannot fit in.
      if (pass < besides.length - 1 && (fine.indices.length / 3) * (pass === 0 ? 1.5 : 1.25) > maxTriangles) continue;
      let out = fine;
      over = false;
      for (const group of groups) {
        const { chart } = group;
        if (over) break;
        const frame = frames[chart], { button, seam } = sizes[chart];
        // Along its ends the cushions are drawn down, steeply at first, as at a seam; beyond them is the plain frame's wall.
        const ends = tuftEnds(s, frame);
        const endCuts = (depth: number) => [-frame.wall, 0, ...(depth > 0 ? beside.map((t) => t * depth) : [])];
        for (const [range, way] of [[frame.rangeU, 0], [frame.rangeV, 1]] as const) {
          if (!range) continue;
          const at = (range[0] + range[1]) / 2, half = (range[1] - range[0]) / 2;
          const places = endCuts(ends[way]).filter((place) => place < 0.9 * half);
          out = cutAt(out, group, [...places.map((place) => -half + place), ...places.map((place) => half - place)].sort((a, b) => a - b), Infinity, (u, v) => (way === 0 ? u : v) - at);
        }
        if (ball) out = cutAt(out, group, endCuts(ends[2]), 1e6, () => ball.within());
        else if (chart !== TUFT_ROUND && (layout.tuftCaps || layout.tuftSides)) out = cutAt(out, group, endCuts(ends[2]), 1e6, (u, v, f) => (f.point.edge ? f.point.edge(u, v) : 1e6));
        const inside = (u: number, v: number) => (!frame.rangeU || (u >= frame.rangeU[0] && u <= frame.rangeU[1])) && (!frame.rangeV || (v >= frame.rangeV[0] && v <= frame.rangeV[1]));
        for (let k = 0; k < TUFT_FAMILIES[s.tuftStyle]; k += 1) {
          // Half the way to the next line of the family.
          const half = (s.tuftStyle === "diamond" ? 0.5 / Math.hypot(1 / frame.W, (1 + s.tuftCurve) / frame.H) : s.tuftStyle === "hexagon" || (s.tuftStyle === "offset" && k === 1) ? frame.W / 4 : (s.tuftStyle === "square" || s.tuftStyle === "channels" ? k === 0 : k === 1) ? frame.W / 2 : frame.H / 2) * (ball?.least ?? 1);
          const sewn = s.tuftStyle === "puffer" && k === 1 ? 0 : seam;
          const round = sewn > 0 && s.tuftSeam !== "flat" ? (pass === 0 ? [0.5, 0.85] : [0.7]).map((t) => t * sewn) : [];
          const places = [...round, ...(sewn > 0 ? [sewn] : []), ...beside.map((t) => sewn + t * (half - sewn))];
          const levels = [0, ...places.flatMap((place) => [place, -place])].sort((a, b) => a - b);
          const reach = levels[levels.length - 1];
          for (const some of seamGroups ?? [group]) out = cutAt(out, some, levels, 0.98 * half, (u, v, f) => tuftSeamAway(u, v, k, s, f), (u, v, f) => inside(u, v) && tuftSeamNear(u, v, s, f) <= reach + edge);
        }
        if (button > 0) {
          const rings = [...(smoothFaced ? tuftButtonRings(s, button, pass === 0 ? Math.ceil(DETAIL_STEPS[s.detail] / 1.5) : 1) : [0]), ...(pass === 0 ? [0.12, 0.35, 0.65, 1] : [0.4]).map((t) => t * sizes[chart].pull)];
          out = cutAt(out, group, rings, 1e6, (u, v, f) => Math.min(1e6, tuftButtonAway(u, v, s, f)));
          for (let k = 0; smoothFaced && k < tuftButtonCreases(s); k += 1) out = cutAt(out, group, [0], 1e6, (u, v, f) => tuftCreaseAway(u, v, k, s, f), (u, v, f) => tuftButtonAway(u, v, s, f) < -SURFACE_MIN_EDGE);
        }
      }
      if (!over && out.indices.length / 3 <= maxTriangles && soundOr(fine, out) === out) return asInput(out);
    }
    return asInput(fine);
  }

  /** Cut where a ball's charts meet; every triangle's parent then tells its chart too: that times the number of input faces, and the face. */
  function chartedMesh(mesh: SurfaceMesh, ball: TuftBall, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, smoothFace: Uint8Array): SurfaceMesh {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const [c1, c2] = layout.center;
    const aimed = (v: ArrayLike<number>, i: number) => ball.aim(v[i * 3 + i1] - c1, v[i * 3 + i2] - c2, v[i * 3 + ax]);
    let cur = mesh;
    const spot = [0, 0, 0];
    for (let plane = 0; plane < ball.planes.length; plane += 1) {
      const { vertices: v, indices: I, parents } = cur;
      const field = new Float64Array(v.length / 3), chart = new Uint8Array(field.length);
      for (let i = 0; i < field.length; i += 1) {
        aimed(v, i);
        field[i] = ball.beside(plane);
        chart[i] = ball.chart();
      }
      const sliced = Uint8Array.from(parents, (f, t) => {
        const [a, b, c] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]];
        return !smoothFace[f] && (chart[a] !== chart[b] || chart[b] !== chart[c]) && Math.min(field[a], field[b], field[c]) < 0 && Math.max(field[a], field[b], field[c]) > 0 ? 1 : 0;
      });
      if (!sliced.includes(1)) continue;
      cur = sliceByField(cur, field, (i, j) => field[j] - field[i], 1e7, [0], sliced, null, false, null, (p, q, share) => {
        for (let c = 0; c < 3; c += 1) spot[c] = v[p * 3 + c] + share * (v[q * 3 + c] - v[p * 3 + c]);
        aimed(spot, 0);
        return ball.beside(plane);
      });
    }
    const { vertices: v, indices: I } = cur;
    const inputs = base.indices.length / 3;
    const parents = Uint32Array.from(cur.parents, (f, t) => {
      for (let c = 0; c < 3; c += 1) spot[c] = (v[I[t * 3] * 3 + c] + v[I[t * 3 + 1] * 3 + c] + v[I[t * 3 + 2] * 3 + c]) / 3;
      aimed(spot, 0);
      return ball.chart() * inputs + f;
    });
    return { ...cur, parents };
  }

  /**
   * A pattern standing out round an angular body's outline bends round its corners in an arc (see edgeRounding), over
   * `reach` either side of each: cut upright at its steps there, so the arc is made of strips along the corner. Over the
   * grid's diagonals it came out as a column of teeth down every corner.
   */
  function cornerCuts(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, smoothFace: Uint8Array) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const kinds = baseFaceKinds(ax);
    const turn = 2 * Math.PI * layout.radius;
    const around = (a: number, b: number) => {
      const u = aroundAngle(layout, a, b) * layout.radius;
      return u - turn * Math.floor(u / turn);
    };
    const levels: number[] = [];
    const eps = Math.min(SURFACE_MIN_EDGE, turn / 4);
    for (const c of layout.outline?.corners ?? []) {
      const reach = Math.min(c.reach, Math.max(1, s.depth));
      for (const away of [[c.before[1], -c.before[0]], [-c.after[1], c.after[0]]]) {
        for (let k = 1; k <= CORNER_STEPS; k += 1) {
          const o = around(c.at[0] + ((k * reach) / CORNER_STEPS) * away[0], c.at[1] + ((k * reach) / CORNER_STEPS) * away[1]);
          if (!levels.some((known) => Math.abs(known - o) < eps || Math.abs(known - o) > turn - eps)) levels.push(o);
        }
      }
    }
    levels.sort((a, b) => a - b);
    if (!levels.length) return mesh;
    const v = mesh.vertices;
    const U = Float64Array.from({ length: v.length / 3 }, (_, i) => around(v[i * 3 + i1], v[i * 3 + i2]));
    const du = (i: number, j: number) => {
      const d = U[j] - U[i];
      return d - turn * Math.round(d / turn);
    };
    const sliced = Uint8Array.from({ length: mesh.indices.length / 3 }, (_, f) => (!smoothFace[mesh.parents[f]] && kinds[mesh.parents[f]] === 1 ? 1 : 0));
    const out = soundOr(mesh, sliceByField(mesh, U, du, turn, levels, sliced));
    return out.indices.length / 3 > maxTriangles ? mesh : out;
  }

  /** Points of the mesh lying on side faces round the axis only (not on a top or bottom too). */
  function sidePointsFor(mesh: SurfaceMesh, ax: number) {
    return pointKindsFor(mesh, ax).map((k) => (k === 1 ? 1 : 0));
  }
  let crackIndex: CrackSurfaceIndex | null = null;
  let crackCache: { key: string; net: CrackNetwork } | null = null;

  /**
   * The cracks' lines on the body (see surfaceTextureCracks.ts). A crack grows only over faces that can get the pattern:
   * not over the bottom or the top kept smooth, a wall switched off, outside the height band or in a mask.
   */
  function crackLines(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maskFree: ((x: number, y: number, z: number) => boolean) | null) {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const key = JSON.stringify([s.crackStyle, s.crackStart, s.crackCount, s.crackLength, s.crackWidth, s.crackBranch, s.crackJag, s.crackRough, s.crackSeed, s.axis,
      s.bottomFree, s.topFree, s.inside, s.outside, s.zoneFrom, s.zoneTo, masksKey(s.masks), s.faces, s.region, s.exceptFaces, s.exceptRegions, layout.center]);
    if (crackCache?.key === key) return crackCache.net;
    crackIndex ??= surfaceIndex(base);
    const N = crackIndex.normals;
    const v = base.vertices;
    const cosBottom = Math.cos((s.bottomFree * Math.PI) / 180), cosTop = Math.cos((s.topFree * Math.PI) / 180);
    const zFrom = base.min[2] + (s.zoneFrom / 100) * (base.size[2] || 1), zTo = base.min[2] + (s.zoneTo / 100) * (base.size[2] || 1);
    const chosen = chosenFaces(s);
    const except = exceptedFaces(s);
    const allowed = (t: number, q: number[]) => {
      const nz = N[t * 3 + 2];
      if (chosen) {
        if (!chosen[t]) return false;
      } else if (except?.[t]) return false;
      else if ((s.bottomFree > 0 && -nz >= cosBottom) || (s.topFree > 0 && nz >= cosTop)) return false;
      if (q[2] < zFrom - 1e-9 || q[2] > zTo + 1e-9) return false;
      if ((!s.outside || !s.inside) && Math.hypot(N[t * 3 + i1], N[t * 3 + i2]) >= 0.5) {
        const r1 = q[i1] - layout.center[0], r2 = q[i2] - layout.center[1];
        const rl = Math.hypot(r1, r2);
        const isInside = rl > 1e-9 && (N[t * 3 + i1] * r1 + N[t * 3 + i2] * r2) / rl < -0.3;
        if (isInside ? !s.inside : !s.outside) return false;
      }
      return !(maskFree && maskFree(q[0], q[1], q[2]));
    };
    let maxRadius = 0;
    for (let i = 0; i < v.length; i += 3) maxRadius = Math.max(maxRadius, Math.hypot(v[i + i1] - layout.center[0], v[i + i2] - layout.center[1]));
    const settings = {
      style: s.crackStyle,
      start: s.crackStart,
      count: s.crackCount,
      length: s.crackLength,
      width: s.crackWidth,
      branch: s.crackBranch,
      jag: s.crackJag,
      rough: s.crackRough,
      seed: s.crackSeed,
    };
    const net = crackNetwork(base, settings, { index: crackIndex, axis: ax, center: layout.center, lo: base.min[ax], hi: base.max[ax], maxRadius: maxRadius || 1, allowed });
    crackCache = { key, net };
    return net;
  }

  /**
   * The middle of the picked faces, on them: seen straight on from the side they face together (the area-weighted mean of
   * their normals), else the point of them nearest to their area-weighted middle.
   */
  function onChosenFaces(chosen: Uint8Array, far: number): { face: number; point: number[] } | null {
    const v = base.vertices, I = base.indices;
    const middle = [0, 0, 0], normal = [0, 0, 0];
    let area = 0;
    for (let t = 0; t < I.length; t += 3) {
      if (!chosen[t / 3]) continue;
      const cross = faceCross(v, I[t], I[t + 1], I[t + 2]);
      const a = Math.hypot(cross[0], cross[1], cross[2]) / 2;
      if (!(a > 0)) continue;
      area += a;
      for (let k = 0; k < 3; k += 1) {
        middle[k] += (a * (v[I[t] * 3 + k] + v[I[t + 1] * 3 + k] + v[I[t + 2] * 3 + k])) / 3;
        normal[k] += cross[k] / 2;
      }
    }
    if (!(area > 0)) return null;
    for (let k = 0; k < 3; k += 1) middle[k] /= area;
    const n = Math.hypot(normal[0], normal[1], normal[2]);
    // Facing one way together (a top, a side, a gentle dome): the ray from that side meets them first.
    if (n > 0.3 * area) {
      const dir = normal.map((c) => c / n);
      const seen = firstHit(base, middle.map((m, k) => m + dir[k] * far), dir.map((d) => -d));
      if (seen && chosen[seen.face]) return seen;
    }
    const nearest = nearestSurfacePoint(base, middle as [number, number, number], chosen);
    return nearest ? { face: nearest.face, point: nearest.point } : null;
  }

  /**
   * Where a text is stuck on: a ray from far out, `textAround` degrees round the axis (0 the front, 90 the right; lying
   * along x or y, 0 the top) and `textHeight` % up it, towards the axis - the first face it meets is the middle of the
   * text. The window round the text gets a margin: the unrolling and the finer grid reach a little beyond the letters.
   */
  function textPlacement(s: SurfaceTextureSettings, layout: SurfaceTextureLayout): SurfaceTextPlacement | null {
    // An image once: its box round the middle, as wide as set and as high as the image's proportions ask.
    const size = imageOnce(s) ? (layout.image ? onceSize(s, layout.image) : null) : null;
    const box = imageOnce(s) ? (size ? { minX: -size.width / 2, maxX: size.width / 2, minY: -size.height / 2, maxY: size.height / 2 } : null) : outlineBox(s.textOutline);
    if (!box) return null;
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const [front, right] = TEXT_FRONT[s.axis];
    const a = (s.textAround * Math.PI) / 180;
    const dir = front.map((f, k) => Math.cos(a) * f + Math.sin(a) * right[k]);
    const middle = [0, 0, 0];
    middle[ax] = base.min[ax] + clamp(s.textHeight / 100, 0.001, 0.999) * base.size[ax];
    middle[i1] = layout.center[0];
    middle[i2] = layout.center[1];
    const far = Math.hypot(...base.size) + 10;
    let hit = firstHit(base, middle.map((m, k) => m + dir[k] * far), dir.map((d) => -d)) ?? nearestSurfacePoint(base, middle.map((m, k) => m + dir[k] * layout.rMax));
    // Faces picked, and Around and Height aim past them (issue #1206): the middle goes onto the picked faces instead.
    // Beside them the surface stays smooth, so a text or an image there was pressed only into the edge they share.
    const chosen = chosenFaces(s);
    if (hit && chosen && !chosen[hit.face]) hit = onChosenFaces(chosen, far) ?? hit;
    if (!hit) return null;
    const width = box.maxX - box.minX, height = box.maxY - box.minY;
    const margin = Math.max(0.05 * Math.max(width, height), 1) + 1;
    const halfW = width / 2 + margin, halfH = height / 2 + margin;
    return { point: hit.point, face: hit.face, width, height, halfW, halfH, reach: Math.hypot(halfW, halfH) + 0.5 };
  }

  /**
   * Unroll the surface round a text's anchor, only in its window (see surfaceTextureUnfold.ts). The face under the anchor is
   * looked for anew in a refined mesh: its triangles are numbered differently.
   */
  function unrolled(mesh: { vertices: Float64Array; indices: Uint32Array }, place: SurfaceTextPlacement, s: SurfaceTextureSettings, face = -1, fold = false) {
    return unfoldSurface(mesh, place.point, { axis: s.axis, face, reach: place.reach, window: { halfW: place.halfW, halfH: place.halfH, turn: stuckTurn(s) }, fold });
  }

  /**
   * Input points that surely stay smooth after the layout: inside or outside walls, top, bottom, as
   * set. They need no fine grid. Decided per face first, and a point is smooth only when all its
   * faces are - a point on the rim belongs to the wall too and needs the grid there. The decision
   * per face comes along (`faces`): cut into groove strips, a bottom stays whole.
   */
  function smoothBaseVertices(s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
    const v = base.vertices;
    const I = base.indices;
    const cosBottom = Math.cos((s.bottomFree * Math.PI) / 180);
    const cosTop = Math.cos((s.topFree * Math.PI) / 180);
    const [i1, i2] = acrossAxes(s.axis);
    const points = new Uint8Array(v.length / 3).fill(1);
    const faces = new Uint8Array(I.length / 3);
    const chosen = chosenFaces(s);
    const except = exceptedFaces(s);
    const baseNormals = surfaceFaceNormals(base);
    const inner = !chosen && (!s.outside || !s.inside) ? innerWallFaces(AXIS_INDEX[s.axis], layout.center) : null;
    for (let t = 0; t < I.length; t += 3) {
      const fnx = baseNormals[t], fny = baseNormals[t + 1], fnz = baseNormals[t + 2];
      if (fnx === 0 && fny === 0 && fnz === 0) continue;
      const fn = [fnx, fny, fnz];
      let smooth = false;
      // Picked faces go before the top and bottom kept smooth and the walls; faces another layer takes stay smooth.
      if (chosen) smooth = !chosen[t / 3];
      else if (except?.[t / 3] || layout.holes?.[t / 3]) smooth = true;
      else if (s.bottomFree > 0 && -fn[2] >= cosBottom) smooth = true;
      else if (s.topFree > 0 && fn[2] >= cosTop) smooth = true;
      else if ((!s.outside || !s.inside) && Math.hypot(fn[i1], fn[i2]) >= 0.5) {
        const cx = (v[I[t] * 3 + i1] + v[I[t + 1] * 3 + i1] + v[I[t + 2] * 3 + i1]) / 3 - layout.center[0];
        const cy = (v[I[t] * 3 + i2] + v[I[t + 1] * 3 + i2] + v[I[t + 2] * 3 + i2]) / 3 - layout.center[1];
        const rl = Math.hypot(cx, cy);
        // Facing the axis, with the body across (see innerWallFaces): a wedge's slope past the middle faces it too.
        const isInside = inner![t / 3] === 1;
        // A pit in a floor (a Gridfinity socket in a hollowed box) has walls that face away from the axis, or along the way round
        // it for the ridge between two pits, but the body lies beyond them: they belong to the inside too. An outer wall has
        // nothing beyond it. Faces leaning outward look outward along the radius; the others along their own normal.
        const outward = rl > 1e-9 ? (fn[i1] * cx + fn[i2] * cy) / rl : 0;
        const level = Math.hypot(fn[i1], fn[i2]) > 0.3;
        const pit = !isInside && level && rl > 1e-9 && outward > -0.3
          && innerWall((v[I[t] * 3] + v[I[t + 1] * 3] + v[I[t + 2] * 3]) / 3, (v[I[t] * 3 + 1] + v[I[t + 1] * 3 + 1] + v[I[t + 2] * 3 + 1]) / 3, (v[I[t] * 3 + 2] + v[I[t + 1] * 3 + 2] + v[I[t + 2] * 3 + 2]) / 3, outward > 0.3 ? cx : fn[i1], outward > 0.3 ? cy : fn[i2], i1, i2);
        smooth = isInside || pit ? !s.inside : !s.outside;
      }
      if (smooth) faces[t / 3] = 1;
      else for (let k = 0; k < 3; k += 1) points[I[t + k]] = 0;
    }
    return { points, faces };
  }

  /**
   * The rims of the top and bottom that get the pattern, round the side's ends (see SurfaceRim): flat faces across the
   * axis at the body's ends, not kept smooth - and only when a side gets it too. Their pattern bends round the edge as
   * far as its depth, at least 1 mm, at most half the body's height.
   */
  function capRims(s: SurfaceTextureSettings, layout: SurfaceTextureLayout): SurfaceRim[] {
    const ax = AXIS_INDEX[s.axis];
    const [i1, i2] = acrossAxes(s.axis);
    const v = base.vertices, I = base.indices;
    const chosen = chosenFaces(s);
    const smooth = chosen ? null : smoothBaseVertices(s, layout).faces;
    const reach = Math.min(Math.max(1, s.depth), base.size[ax] / 2);
    const rims: SurfaceRim[] = [];
    const kinds = baseFaceKinds(ax);
    if (!kinds.some((k, f) => k === 1 && (chosen ? chosen[f] : !smooth![f]))) return rims;
    const fn = surfaceFaceNormals(base);
    for (const sign of [1, -1] as const) {
      const level = sign > 0 ? base.max[ax] : base.min[ax];
      let radius = 0, found = false;
      for (let f = 0; f < I.length / 3; f += 1) {
        if (chosen ? !chosen[f] : smooth![f]) continue;
        if (fn[f * 3 + ax] * sign < 0.99) continue;
        const corners = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
        if (corners.some((i) => Math.abs(v[i * 3 + ax] - level) > RIM_LEVEL)) continue;
        found = true;
        for (const i of corners) radius = Math.max(radius, Math.hypot(v[i * 3 + i1] - layout.center[0], v[i * 3 + i2] - layout.center[1]));
      }
      if (found) rims.push({ level, sign, radius, reach });
    }
    return rims;
  }

  let bedCache: { mesh: SurfaceMesh; key: string; bed: Uint8Array } | null = null;
  /**
   * Squares and triangles from the bottom edge (tileFromBottom): the points of the bed's rim round the faces that get
   * them - where such a face meets a bottom staying smooth, at the body's lowest level. There the bottom alone would keep
   * a point smooth, and the first row would end in a slope above the bed instead of reaching down into the first layer:
   * the point moves with the side, the bottom staying on the bed (see apply). 1: a point between the side and the bottom;
   * 2: a sharp edge between two sides meets the rim there (a box's corner), which keeps it smooth as any sharp edge when
   * edges are kept. 0 for every other point, and for one on a face that neither is the bed nor gets the pattern.
   */
  function bedRimPoints(mesh: SurfaceMesh, s: SurfaceTextureSettings, layout: SurfaceTextureLayout) {
    const key = JSON.stringify([s.faces, s.region, s.exceptFaces, s.bottomFree, s.topFree, s.outside, s.inside, s.edgeAngle, layout.center, Boolean(layout.holes)]);
    if (bedCache?.mesh === mesh && bedCache.key === key) return bedCache.bed;
    const bv = base.vertices, BI = base.indices;
    const chosen = chosenFaces(s);
    const smooth = chosen ? null : smoothBaseVertices(s, layout).faces;
    const gets = (f: number) => (chosen ? chosen[f] === 1 : !smooth![f]);
    const T0 = BI.length / 3;
    const unit = surfaceFaceNormals(base);
    // The bed: input faces looking straight down at the body's lowest level that stay smooth.
    const bedFace = new Uint8Array(T0);
    for (let f = 0; f < T0; f += 1) {
      if (!gets(f) && unit[f * 3 + 2] < -0.99 && [0, 1, 2].every((k) => Math.abs(bv[BI[f * 3 + k] * 3 + 2] - base.min[2]) <= RIM_LEVEL)) bedFace[f] = 1;
    }
    const v = mesh.vertices, I = mesh.indices, n = v.length / 3;
    const onBed = new Uint8Array(n), other = new Uint8Array(n), bent = new Uint8Array(n);
    const side = new Int32Array(n).fill(-1);
    const cosEdge = Math.cos((s.edgeAngle * Math.PI) / 180);
    for (let t = 0; t < I.length; t += 1) {
      const i = I[t], P = mesh.parents[(t - (t % 3)) / 3];
      if (bedFace[P]) onBed[i] = 1;
      else if (!gets(P)) other[i] = 1;
      else if (side[i] < 0) side[i] = P;
      else if (unit[P * 3] * unit[side[i] * 3] + unit[P * 3 + 1] * unit[side[i] * 3 + 1] + unit[P * 3 + 2] * unit[side[i] * 3 + 2] < cosEdge) bent[i] = 1;
    }
    const bed = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) {
      if (onBed[i] && side[i] >= 0 && !other[i] && Math.abs(v[i * 3 + 2] - base.min[2]) <= RIM_LEVEL) bed[i] = bent[i] ? 2 : 1;
    }
    bedCache = { mesh, key, bed };
    return bed;
  }

  /** Area (mm²) of the input triangles that can get the pattern (a point not surely smooth). */
  function texturableArea(smooth: Uint8Array) {
    const I = base.indices;
    let area = 0;
    for (let t = 0; t < I.length; t += 3) {
      if (smooth[I[t]] && smooth[I[t + 1]] && smooth[I[t + 2]]) continue;
      area += Math.hypot(...faceCross(base.vertices, I[t], I[t + 1], I[t + 2])) / 2;
    }
    return area;
  }

  function withNormals(key: string, mesh: SurfaceMesh, edge: number, crossMax: number, limited: boolean, slice: RefinedState["slice"], edgeAngle: number, passing = false): RefinedState {
    const { normals, crease, down, up } = normalsAndCreases(mesh.vertices, mesh.indices, edgeAngle, base, mesh.parents);
    const directions = interpolatedNormals(base, mesh, edgeAngle);
    // `passing`: cut again before a point moves (see cutUnderSlopeAsLaid), the moves are worked out there.
    const moves = passing ? directions : creaseMoves(base, mesh, directions, edgeAngle);
    return { key, mesh, normals, directions, moves, crease, down, up, adj: adjacency(mesh.vertices.length / 3, mesh.indices), edge, crossMax, limited, slice };
  }

  /** Refine for the pattern (see the top of this file). `scale` > 1 makes a preview coarser. */
  function refined(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, maxTriangles: number, scale: number): RefinedState {
    const slice = stripesAreCut(s);
    const smooth = smoothBaseVertices(s, layout);
    // All round on straight faces (a box's sides): cut per axis as flat, the rest refined as before.
    const stripes = striped(s);
    // Stone walls are refined at their edges first, then cut along the stones' outlines like the straight faces' cuts.
    const stones = s.pattern === "stones";
    const cutsFlat = stripes || stones || CELL_PATTERNS.includes(s.pattern);
    // Around a cylinder, a picked top or bottom lies flat (see SurfaceTextureLayout.flatCaps): cut like a straight face.
    const caps = layout.flatCaps ? capFaces(base, smooth.faces, AXIS_INDEX[s.axis]) : null;
    const straight = s.projection === "allRound" && cutsFlat ? straightFaces(base, smooth.faces, WALL_PATTERNS.includes(s.pattern) ? LEANING_FLAT : STRAIGHT_FLAT) : cutsFlat ? caps : null;
    // Faces the pattern is not cut into round the axis: those staying smooth and the flat top and bottom.
    const roundSkip = caps ? Uint8Array.from(smooth.faces, (sm, f) => (sm || caps[f] !== 255 ? 1 : 0)) : smooth.faces;
    // Each axis' straight faces as flat ones: turned (faceTurn) only on those seen along the body's axis.
    const axisSettings = (k: number): SurfaceTextureSettings => ({ ...s, projection: "flat", axis: SURFACE_TEXTURE_AXES[k], faceTurn: k === AXIS_INDEX[s.axis] ? s.faceTurn : 0 });
    const notOnAxis = (k: number) => Uint8Array.from(smooth.faces, (sm, f) => (sm || straight![f] !== k ? 1 : 0));
    // S-shaped tiles are cut on their slopes, which stay as coarse as bricks' faces until then (see roofTileCuts).
    const tileFaces = roofTileFaces(s, smooth.faces, layout, maxTriangles);
    let edge: number;
    // Grooves: the finest step across, for refining where the pattern fades in (see refineTransitions).
    let crossMax = 0;
    let raised = false;
    const cracks = s.pattern === "cracks";
    const text = s.pattern === "text";
    const once = imageOnce(s);
    if (cracks) {
      // Cracks: the body's own grid, refined only in the band round the lines (below).
      edge = Math.max(0.06, s.crackWidth / 2 / CRACK_STEPS[s.detail]) * scale;
    } else if (text) {
      // Text: the body's own grid, refined only in the window round the letters (below).
      edge = Math.max(0.05, (layout.text?.height ?? s.textSize) / TEXT_STEPS[s.detail]) * scale;
    } else if (once) {
      // An image once: the body's own grid, refined only in the window round the image (below), about 20 points across
      // its longer side per step of detail - more than a tile's, since it is only this once - and not finer than a nozzle
      // could print (the image's outlines get finer still, see below).
      const size = layout.text ?? onceSize(s, layout.image);
      edge = Math.max(ONCE_MIN_EDGE, Math.max(size.width, size.height) / (DETAIL_STEPS[s.detail] * 20)) * scale;
    } else if (slice) {
      // Across: the places of the profile, while cutting. Along, the pattern does not change, and the body's roundness is in
      // its own rows already - at most 6 mm (a 6 mm chord on 80 mm radius strays 0.06 mm), so refining where the pattern
      // fades in does not run over huge triangles either.
      crossMax = (layout.period * clamp(s.width, 0.2, 1)) / CROSS_STEPS[s.detail];
      edge = 6 * scale;
    } else {
      edge = Math.min(tileFaces?.all ? 10 : targetEdge(s), 10) * scale;
      // Estimate first and rather get coarser than stop at the budget. Smooth faces stay coarse and do not count.
      // Tufting covered with leather or cloth is laid in squares (see squareStart), of two triangles half as wide as long.
      const squares = s.pattern === "tufted" && s.tuftSurface !== "smooth" && s.projection !== "cylinder";
      const minEdge = Math.sqrt(squares ? (4.2 * texturableArea(smooth.points)) / (TUFT_GRID_SHARE * maxTriangles) : texturableArea(smooth.points) / (0.15 * maxTriangles));
      raised = edge < minEdge;
      if (raised) edge = minEdge;
    }
    let smoothKey = 2166136261;
    for (let i = 0; i < smooth.points.length; i += 1) smoothKey = Math.imul(smoothKey ^ smooth.points[i] ^ (i & 0xff), 16777619);
    const layoutKey = cracks
      ? JSON.stringify([s.pattern, crackCache?.key ?? null])
      : text
        ? JSON.stringify([s.pattern, layout.text ? [layout.text.point, layout.text.face] : null, s.axis, s.textTurn, outlineKey(s.textOutline)])
        : once
          ? JSON.stringify([s.pattern, s.imageTiling, layout.text ? [layout.text.point, layout.text.face, layout.text.width, layout.text.height] : null, s.axis, patternExtras(s, layout)])
        : JSON.stringify([s.pattern, s.spacing, s.width, s.profile, s.projection, s.axis, layout.cell, layout.period, layout.angle, layout.radius, layout.center, s.faceTurn, Boolean(layout.flatCaps), s.capStyle, layout.capEdge ?? null, layout.rims ?? null, patternExtras(s, layout)]);
    // A raised pattern round an outline's corners is cut along arcs as deep as the pattern stands out (cornerCuts).
    const cornerReach = s.projection === "cylinder" && layout.outline?.corners.length && standsOut(s) ? Math.max(1, s.depth) : 0;
    const key = `${layout.holes ? "holes|" : ""}${edge.toFixed(5)}|${smoothKey}|${JSON.stringify([s.faces, s.region])}|${JSON.stringify(s.exceptFaces)}|${maxTriangles}|${s.edgeAngle}|${s.detail}|${scale}|${cornerReach}|${layoutKey}`;
    if (cache?.key === key) {
      // An image softened to the grid made before (see below).
      if (s.pattern === "image" && !once) layout.image = textureImage(s, cache.edge, layout.cell);
      return cache;
    }
    let mesh: SurfaceMesh;
    const net = layout.crack;
    const place = layout.text;
    let unrolledText: RefinedState["text"] = null;
    if (text || once) {
      mesh = baseMesh(base);
      if (place) {
        // Only where the window reaches, not the inner wall of a thin vase behind it: an edge at a point of the body
        // the window does not reach is not split (new points come from edges split already, so they belong to it).
        // Not split at either end, as with smooth points: an edge never split while its neighbours are would pull
        // them into slivers.
        const first = unrolled(base, place, s, place.face);
        const nBase = base.vertices.length / 3;
        // Laid over the creases, more of the body is reached than straight on (a wide text round a body with sides: the
        // far sides come back only that way); a point either way reaches belongs to the window (#1665).
        const folded = unrolled(base, place, s, place.face, true);
        const reached = (i: number) => Number.isFinite(first.U[i]) || Number.isFinite(folded.U[i]);
        // Estimate first: the circle round the window over a triangle's area; too many - coarser.
        const budget = Math.max(1, maxTriangles - mesh.indices.length / 3);
        const estimate = (1.6 * Math.PI * place.reach ** 2) / (0.433 * edge * edge);
        if (estimate > budget) {
          edge *= Math.sqrt(estimate / budget);
          raised = true;
        }
        const [px, py, pz] = place.point;
        const reach2 = place.reach ** 2;
        // An image once fills its box, not the circle round it: an edge is split only where it reaches the window seen in the
        // plane at the anchor (on a curved body that plane takes less than the surface, so it rather reaches too far).
        const ta = (stuckTurn(s) * Math.PI) / 180, tc = Math.cos(ta), ts = Math.sin(ta);
        const inPlane = (verts: ArrayLike<number>, i: number) => {
          const ox = verts[i * 3] - px, oy = verts[i * 3 + 1] - py, oz = verts[i * 3 + 2] - pz;
          const du = ox * first.right[0] + oy * first.right[1] + oz * first.right[2];
          const dv = ox * first.up[0] + oy * first.up[1] + oz * first.up[2];
          return [du * tc + dv * ts, -du * ts + dv * tc];
        };
        const inWindow = (verts: ArrayLike<number>, a: number, b: number) => {
          const [ax, ay] = inPlane(verts, a), [bx, by] = inPlane(verts, b);
          return Math.max(ax, bx) >= -place.halfW && Math.min(ax, bx) <= place.halfW && Math.max(ay, by) >= -place.halfH && Math.min(ay, by) <= place.halfH;
        };
        // Asked the same way from both triangles of an edge, or they would split it differently.
        const near = (verts: ArrayLike<number>, p: number, q: number) => {
          const a = Math.min(p, q), b = Math.max(p, q);
          if ((a < nBase && !reached(a)) || (b < nBase && !reached(b))) return false;
          if (once && !inWindow(verts, a, b)) return false;
          const ox = verts[a * 3] - px, oy = verts[a * 3 + 1] - py, oz = verts[a * 3 + 2] - pz;
          const dx = verts[b * 3] - verts[a * 3], dy = verts[b * 3 + 1] - verts[a * 3 + 1], dz = verts[b * 3 + 2] - verts[a * 3 + 2];
          const l2 = dx * dx + dy * dy + dz * dz;
          const t = l2 > 0 ? clamp(-(ox * dx + oy * dy + oz * dz) / l2, 0, 1) : 0;
          return (ox + t * dx) ** 2 + (oy + t * dy) ** 2 + (oz + t * dz) ** 2 <= reach2;
        };
        const split = subdivide(mesh, edge, maxTriangles, null, null, near);
        mesh = { ...split, parents: Uint32Array.from(split.parents, (f) => mesh.parents[f]) };
        // An image of a drawing is cut along its outlines as a text is: the same path below, with its rings and turn.
        const cutRings = once ? onceOutline(s, { width: place.width, height: place.height }) : null;
        const rings = cutRings ?? s.textOutline;
        const turn = once ? s.imageTurn : s.textTurn;
        if (once && !cutRings) {
          // The image: finer where its grey value jumps (an outline drawn in it), rolled out anew each round. Softened to
          // the finest mesh its outlines get, as a tile is to its mesh (see textureImage), over its width: softened to
          // the coarser grid, a thin line drawn in it faded to a faint groove or to nothing (#1268).
          const fineEdge = Math.max(edge / 2.5, ONCE_MIN_EDGE / 2);
          const fine2 = (fineEdge * 1.01) ** 2;
          const image = textureImage(s, fineEdge, place.width);
          layout.image = image;
          const size = { width: place.width, height: place.height };
          let uv = unrolled(mesh, place, s);
          let got = image ? onceValues(uv.U, uv.V, s, image, size) : null;
          for (let round = 0; image && got && round < FLANK_ROUNDS && !mesh.limited; round += 1) {
            const F = got.values;
            const v = mesh.vertices, I = mesh.indices;
            const flags = new Uint8Array(v.length / 3);
            let any = false;
            for (let t = 0; t < I.length; t += 3) {
              for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) {
                const dx = v[a * 3] - v[b * 3], dy = v[a * 3 + 1] - v[b * 3 + 1], dz = v[a * 3 + 2] - v[b * 3 + 2];
                if (dx * dx + dy * dy + dz * dz <= fine2) continue;
                // A line thinner than the edge can lie between its ends, both on the ground: the image along it counts too.
                if (Math.abs(F[a] - F[b]) < ONCE_JUMP && !onceJumpsAlong(uv.U, uv.V, a, b, F[a], s, image, size)) continue;
                flags[a] = 1;
                flags[b] = 1;
                any = true;
              }
            }
            if (!any) break;
            const next = subdivide(mesh, fineEdge, maxTriangles, null, flags);
            if (next.indices.length === mesh.indices.length) break;
            const parents = Uint32Array.from(next.parents, (f) => mesh.parents[f]);
            mesh = { vertices: next.vertices, indices: next.indices, parents, limited: Boolean(mesh.limited || next.limited) };
            uv = unrolled(mesh, place, s);
            got = onceValues(uv.U, uv.V, s, image, size);
          }
          unrolledText = { values: got ? got.values : new Float32Array(mesh.vertices.length / 3), torn: uv.torn, inside: got ? got.inside : null };
        } else {
          // The letters' edges: finer where an edge crosses a letter's wall (as at the flanks of bumps), unrolled anew each
          // round. The distance is exact up to `cap`, beyond the longest edge crossing a wall.
          const fineEdge = edge / 2.5;
          const fine2 = (fineEdge * 1.01) ** 2;
          const cap = Math.max(1.5 * edge, 4 * TEXT_WALL);
          const crosses = (F: Float64Array, a: number, b: number) => (F[a] < TEXT_WALL) !== (F[b] < TEXT_WALL) || (F[a] > -TEXT_WALL) !== (F[b] > -TEXT_WALL);
          // Laid over the creases and, where one was met, straight on as well: not every body comes out better over them (a
          // rod lying across the axis tears). The one whose letters lie clearly more whole is kept (see WHOLE_MARGIN); else
          // the one that tears less, and on a tie the one straight on.
          const lay = (start: SurfaceMesh, fold: boolean) => {
            let mesh = start;
            let uv = unrolled(mesh, place, s, -1, fold);
            const creased = uv.creased;
            for (let round = 0; round < FLANK_ROUNDS && !mesh.limited; round += 1) {
              const F = textField(uv.U, uv.V, rings, turn, cap);
              const v = mesh.vertices, I = mesh.indices;
              const flags = new Uint8Array(v.length / 3);
              let any = false;
              for (let t = 0; t < I.length; t += 3) {
                for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) {
                  if (!crosses(F, a, b)) continue;
                  const dx = v[a * 3] - v[b * 3], dy = v[a * 3 + 1] - v[b * 3 + 1], dz = v[a * 3 + 2] - v[b * 3 + 2];
                  if (dx * dx + dy * dy + dz * dz <= fine2) continue;
                  flags[a] = 1;
                  flags[b] = 1;
                  any = true;
                }
              }
              if (!any) break;
              const next = subdivide(mesh, fineEdge, maxTriangles, null, flags);
              if (next.indices.length === mesh.indices.length) break;
              const parents = Uint32Array.from(next.parents, (f) => mesh.parents[f]);
              mesh = { vertices: next.vertices, indices: next.indices, parents, limited: Boolean(mesh.limited || next.limited) };
              uv = unrolled(mesh, place, s, -1, fold);
            }
            return { mesh, uv, creased };
          };
          const over = lay(mesh, true);
          let kept = over;
          if (over.creased) {
            const straightOn = lay(mesh, false);
            const wholeOver = lettersWhole(over.mesh, over.uv.U, over.uv.V, rings, turn);
            const wholeStraight = lettersWhole(straightOn.mesh, straightOn.uv.U, straightOn.uv.V, rings, turn);
            if (wholeOver < wholeStraight - WHOLE_MARGIN || (wholeOver <= wholeStraight + WHOLE_MARGIN && over.uv.torn >= straightOn.uv.torn)) kept = straightOn;
          }
          mesh = kept.mesh;
          const uv = kept.uv;
          // Then cut along both sides of every wall: the letters' edges become edges of the mesh, following the outlines
          // instead of the grid (on the grid they came out as steps). Between the cuts the wall rises; points carry the
          // distance they were cut at.
          const F = textField(uv.U, uv.V, rings, turn, cap);
          const I = mesh.indices;
          const sliced = new Uint8Array(I.length / 3);
          for (let f = 0; f < sliced.length; f += 1) {
            const a = F[I[f * 3]], b = F[I[f * 3 + 1]], c = F[I[f * 3 + 2]];
            if (Math.min(a, b, c) <= TEXT_WALL && Math.max(a, b, c) >= -TEXT_WALL) sliced[f] = 1;
          }
          const cut = sliceByField(mesh, F, (i, j) => F[j] - F[i], 1e6, [-TEXT_WALL, TEXT_WALL], sliced, null, true);
          const field = cut.field ?? F;
          // A point closer to a cut than SURFACE_MIN_EDGE is not cut beside but counts as on it: it gets the cut's depth
          // too, or it pulled a little tooth into the letter's edge.
          const slope = 2 * (TEXT_WALL - SURFACE_MIN_EDGE);
          const values = new Float32Array(field.length);
          for (let i = 0; i < field.length; i += 1) values[i] = clamp(0.5 - field[i] / slope, 0, 1);
          mesh = { vertices: cut.vertices, indices: cut.indices, parents: cut.parents, limited: mesh.limited };
          unrolledText = { values, torn: uv.torn };
        }
      }
    } else if (cracks) {
      mesh = baseMesh(base);
      if (net && net.count) {
        // Estimate first: the band (length × width and the margin) over a triangle's area; too many - coarser.
        const band = net.length * 2 * (net.maxHw + edge);
        const budget = Math.max(1, maxTriangles - mesh.indices.length / 3);
        const estimate = (1.6 * band) / (0.433 * edge * edge);
        if (estimate > budget) {
          edge *= Math.sqrt(estimate / budget);
          raised = true;
        }
        // Each edge is asked once: edges not split come back in every pass.
        const memo = new Map<number, boolean>();
        const near = (verts: ArrayLike<number>, a: number, b: number) => {
          const k = a < b ? a * 67108864 + b : b * 67108864 + a;
          let hit = memo.get(k);
          if (hit === undefined) {
            hit = crackEdgeNear(net, verts, a, b, edge);
            memo.set(k, hit);
          }
          return hit;
        };
        const split = subdivide(mesh, edge, maxTriangles, null, null, near);
        mesh = { ...split, parents: Uint32Array.from(split.parents, (f) => mesh.parents[f]) };
      }
    } else if (slice) {
      // Along first, coarse (only triangles reaching further than `edge`, smooth faces not), at contour lines rather than by
      // halving edges: the middles of diagonals would lie on chords inside the roundness. Then across.
      const open = openTips(baseMesh(base), s, layout, roundSkip);
      const F0 = stripeFields(open, s, layout);
      const I = open.indices;
      const alongSliced = new Uint8Array(I.length / 3);
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2];
        if (roundSkip[open.parents[t / 3]] || F0.pole[a] || F0.pole[b] || F0.pole[c]) continue;
        const reach = Math.max(Math.abs(F0.alongDiff(a, b)), Math.abs(F0.alongDiff(b, c)), Math.abs(F0.alongDiff(c, a)));
        if (reach > edge) alongSliced[t / 3] = 1;
      }
      const coarse = sliceByField(open, F0.along, F0.alongDiff, edge, [0], alongSliced, F0.crossDiff);
      // A round profile gets half the places across per flank; too many triangles: fewer, at least one.
      let steps = CROSS_STEPS[s.detail] / 2;
      for (;;) {
        mesh = sliceStripes(coarse, s, layout, steps, roundSkip, null, s.pattern === "knurl");
        if (s.pattern === "knurl") {
          mesh = sliceStripes(mesh, s, { ...layout, angle: -layout.angle }, steps, roundSkip, layout);
          mesh = sliceKnurlCrease(mesh, s, layout, roundSkip);
        }
        if (mesh.indices.length / 3 <= maxTriangles || s.profile !== "round" || steps <= 1) break;
        steps = Math.max(1, Math.floor(steps / 2));
        crossMax = (layout.period * clamp(s.width, 0.2, 1)) / (2 * steps);
        raised = true;
      }
      mesh.limited = mesh.indices.length / 3 > maxTriangles;
    } else {
      // Honeycomb is cut along its joints afterwards and bumps get their flanks refined: they leave half the budget for that.
      // Wrinkle paint's flanks are not refined (see targetEdge): its even grid takes the whole budget.
      // What tufting's cushions are covered with is the grid's alone to show: it takes what its cuts leave.
      // A body that comes with many triangles (a layer of texture before this one) is past the half already, and its faces
      // stayed plain: then it gets a quarter of what is left on top of its own.
      const own = base.indices.length / 3;
      const budget = s.pattern === "wrinkle" ? maxTriangles : s.pattern === "tufted" && (s.tuftSurface !== "smooth" || s.tuftFolds > 0) ? Math.floor(TUFT_GRID_SHARE * maxTriangles) : Math.floor(Math.max(maxTriangles / 2, own + (maxTriangles - own) / 4));
      // A flat top or bottom round the axis that is not cut: refined in the plane with flips (see refinePlanar), not
      // by halving the strips CAD gives it in.
      const capFree = caps && !straight ? Uint8Array.from(caps, (k) => (k === 255 ? 0 : 1)) : null;
      let start = capFree && hasNeedles(baseMesh(base), capFree) ? refinePlanar(baseMesh(base), capFree, edge, budget) : baseMesh(base);
      // Rope in rings: cut along the joints between them, or the notch frayed over the grid.
      if (caps && s.pattern === "rope") start = capRingCuts(start, s, layout, s.spacing, [0], Uint8Array.from(caps, (k) => (k === 255 ? 1 : 0)), budget, smooth.faces);
      // Bark's side round a cylinder in long strips: cut across first (see cutStrips). Not yet the other patterns': halving
      // the strips gave them a grid finer than asked for along the axis, and a weave's strands lost their straight edges
      // on the even one. Half-timbering's plaster grid and a stone wall's likewise: halved, a tower 100 mm across came out
      // in three times the triangles, which the beams' and stones' cuts then cut again. An image's too (Discussion #1347):
      // halved, a cylinder 50 mm across spent the budget on slivers and came out twice as coarse as asked, Fine no finer
      // than Medium, and the picture's outlines in steps of that grid. Wrinkle paint too: halved, a cup 40 mm across spent
      // the budget on slivers, and its ridges came out in blocks. And tufting's, whose cuts then cut every sliver.
      if ((s.pattern === "bark" || s.pattern === "timber" || s.pattern === "stones" || s.pattern === "image" || s.pattern === "wrinkle" || s.pattern === "tufted") && s.projection === "cylinder" && !layout.outline) start = cutStrips(start, s, layout, edge, smooth.faces);
      // Bricks, squares and the other patterns cut along their joints leave out triangles with a corner on the axis too,
      // and refine so coarsely that a pointed top stayed plain (see openTips).
      if (cellsAreCut(s)) start = openTips(start, s, layout, roundSkip);
      // Grooves, bricks, squares and triangles on straight faces are cut, not refined: points only on such faces (or smooth
      // ones) stay as they are.
      let keep = smooth.points;
      if (straight && (stripes || s.pattern === "bricks" || tilePattern(s))) {
        const other = new Uint8Array(smooth.points.length);
        for (let f = 0; f < straight.length; f += 1) {
          if (straight[f] !== 255 || smooth.faces[f]) continue;
          for (let k = 0; k < 3; k += 1) other[base.indices[f * 3 + k]] = 1;
        }
        keep = Uint8Array.from(smooth.points, (sm, i) => (sm || !other[i] ? 1 : 0));
      }
      // Points made on a flat top are not smooth.
      if (keep.length < start.vertices.length / 3) {
        const longer = new Uint8Array(start.vertices.length / 3);
        longer.set(keep);
        keep = longer;
      }
      const even = (e: number): SurfaceMesh => {
        const from = s.pattern === "tufted" && s.projection !== "cylinder" ? squareStart(start, e, smooth.faces) : start;
        const plain = from === start ? keep : new Uint8Array(from.vertices.length / 3);
        if (plain !== keep) plain.set(keep);
        // Tufting leaves the faces that stay smooth as they are: a box's top took as many triangles as its sides.
        const split = subdivide(from, e, budget, plain, null, null, s.pattern === "tufted" ? Uint8Array.from(from.parents, (f) => (smooth.faces[f] ? 0 : 1)) : null);
        return { ...split, parents: Uint32Array.from(split.parents, (f) => from.parents[f]) };
      };
      mesh = even(edge);
      // Halving takes up to four times the triangles in one pass: when the budget stopped it half way, the grid would be
      // uneven and the pattern neither cut nor refined. Rather a little coarser all over.
      // (Tufting's squares come out in any size asked for: a little at a time.)
      const coarser = s.pattern === "tufted" && s.projection !== "cylinder" ? 1.1 : 1.25;
      for (let tries = 0; mesh.limited && tries < 8; tries += 1) {
        edge *= coarser;
        raised = true;
        mesh = even(edge);
      }
      // A weave round the axis: coarser still where its cuts would not fit in (see WEAVE_CUT_GROWTH).
      const weaveCut = s.pattern === "weave" && s.projection === "cylinder";
      for (let tries = 0; weaveCut && !mesh.limited && (mesh.indices.length / 3) * WEAVE_CUT_GROWTH > maxTriangles && tries < 8; tries += 1) {
        edge *= 1.25;
        raised = true;
        mesh = even(edge);
      }
      // Carefully coarser but far under the budget: once more, finer.
      const goal = 0.6 * budget;
      if (raised && !mesh.limited && mesh.indices.length / 3 < 0.7 * goal) {
        const f = Math.sqrt(mesh.indices.length / 3 / goal);
        const again = even(edge * f);
        if (!again.limited) {
          mesh = again;
          edge *= f;
        }
      }
      // An image softened to the grid as it was made, after the budget made it coarser (see textureImage).
      if (s.pattern === "image") layout.image = textureImage(s, edge, layout.cell);
    }
    // Honeycomb and bumps (cylinder or flat): cut at cell borders and profile levels instead of refining the flanks. The
    // preview with half as many levels: each level cuts along the whole joint or round every bump.
    let cellSliced = false;
    let fixed: Float32Array | null = null;
    // A stone wall: its edges refined everywhere (also on straight faces, cut after), then cut round the axis or flat.
    if (stones && !mesh.limited) {
      // Finer than other flanks: a triangle wider than a joint reached from one stone's outline to the next, where the
      // cuts along them, placed by the nearer stone's measure (see stonePoint), came out a little off, in teeth. But not
      // finer than the budget holds, the outlines' length estimated (about 3.25 per stone size and mm² of wall), each mm
      // costing about 14 triangles per mm of the fine edge with its cuts: over it, the cuts on the last faces were left out.
      const outlines = (3.25 * texturableArea(smooth.points)) / s.spacing;
      const room = Math.max(1, 0.6 * maxTriangles - mesh.indices.length / 3);
      mesh = refineFlanks(mesh, s, layout, Math.max(Math.min(edge / 2.5, s.stoneJoint * 0.75), (14 * outlines) / room), maxTriangles, smooth.faces);
      if (s.projection !== "allRound" && !mesh.limited) {
        const cut = stoneCuts(mesh, s, layout, CROSS_STEPS[s.detail] / 2, maxTriangles, roundSkip);
        mesh = cut.mesh;
        fixed = cut.fixed;
      }
    }
    const cellSteps = () => {
      const full = s.pattern === "bumps" ? BUMP_RINGS[s.detail] : CROSS_STEPS[s.detail];
      return scale > 1 ? Math.ceil(full / 2) : full;
    };
    if (sitesAreCut(s) && s.pattern !== "bumps" && !mesh.limited) {
      const cut = sliceSiteCells(mesh, s, layout, cellSteps(), maxTriangles, smooth.faces);
      if (cut.reduced) raised = true;
      fixed = cut.fixed;
      mesh = { ...cut.mesh, limited: Boolean(mesh.limited || cut.mesh.indices.length / 3 > maxTriangles) };
      cellSliced = true;
    }
    // Honeycomb, cells and bumps: all sides are cut or none, a cylinder's side and its flat ends too. Asked side by side,
    // one could be cut and the next not, and with the first side over the budget the others were left coarse beside it
    // (Discussion #2232).
    const allCells = Boolean(straight) && (s.pattern === "honeycomb" || s.pattern === "cells" || s.pattern === "bumps");
    let shareOf = (_skip: Uint8Array): CutShare | null => null;
    if (allCells && !mesh.limited) {
      const before = mesh, flat = axisSettings(AXIS_INDEX[s.axis]);
      const area = cutArea(before, flat, Uint8Array.from(smooth.faces, (sm, f) => (sm || (s.projection === "allRound" && straight![f] === 255) ? 1 : 0)));
      if (tooFineToCut(area, s, layout, maxTriangles)) {
        mesh = { ...mesh, limited: true };
        raised = true;
      } else {
        const count = before.indices.length / 3;
        let toCut = 0;
        for (let f = 0; f < count; f += 1) if (!smooth.faces[before.parents[f]]) toCut += 1;
        shareOf = (skip) => {
          const part = cutArea(before, flat, skip) / (area || 1);
          return { grow: part * Math.max(0, maxTriangles - count), room: part * Math.max(0, maxTriangles - count - toCut) };
        };
      }
    }
    if (cellsAreCut(s) && !mesh.limited) {
      const cut = s.pattern === "bricks"
        ? sliceBricks(mesh, s, layout, cellSteps(), maxTriangles, roundSkip)
        : s.pattern === "timber"
          ? sliceTimber(mesh, s, layout, cellSteps(), maxTriangles, roundSkip)
          : tilePattern(s)
          ? sliceTiles(mesh, s, layout, cellSteps(), maxTriangles, roundSkip)
          : sliceCells(mesh, s, layout, cellSteps(), maxTriangles, roundSkip, shareOf(roundSkip));
      if (cut.reduced) raised = true;
      fixed = cut.fixed ?? null;
      mesh = { ...cut.mesh, limited: Boolean(mesh.limited || (straight && cut.mesh.limited) || cut.mesh.indices.length / 3 > maxTriangles) };
      cellSliced = true;
    }
    // All round on straight faces: each axis' faces cut as flat ones. Points keep their numbers from cut to cut, so the
    // bumps' values of one axis stay right after the next.
    let straightCut = false;
    /** Grooves and knurling on one axis' straight faces: cut along them coarsely, then across at the profile's places. */
    const cutRows = (from: SurfaceMesh, sk: SurfaceTextureSettings, skip: Uint8Array) => {
      crossMax = (layout.period * clamp(s.width, 0.2, 1)) / CROSS_STEPS[s.detail];
      const F0 = stripeFields(from, sk, layout);
      const I = from.indices;
      const alongSliced = new Uint8Array(I.length / 3);
      for (let t = 0; t < I.length; t += 3) {
        if (skip[from.parents[t / 3]]) continue;
        const a = I[t], b = I[t + 1], c = I[t + 2];
        if (Math.max(Math.abs(F0.alongDiff(a, b)), Math.abs(F0.alongDiff(b, c)), Math.abs(F0.alongDiff(c, a))) > 6 * scale) alongSliced[t / 3] = 1;
      }
      let cut: SurfaceMesh = sliceByField(from, F0.along, F0.alongDiff, 6 * scale, [0], alongSliced, F0.crossDiff);
      const steps = CROSS_STEPS[s.detail] / 2;
      cut = sliceStripes(cut, sk, layout, steps, skip, null, s.pattern === "knurl");
      if (s.pattern === "knurl") {
        cut = sliceStripes(cut, sk, { ...layout, angle: -layout.angle }, steps, skip, layout);
        cut = sliceKnurlCrease(cut, sk, layout, skip);
      }
      return cut;
    };
    if (straight && (!mesh.limited || (allCells && cellSliced))) {
      straightCut = true;
      for (let k = 0; k < 3; k += 1) {
        if (!straight.includes(k)) continue;
        const sk = axisSettings(k);
        const skip = notOnAxis(k);
        // A top or bottom with grooves in rings, or the side's grooves running over its rim: cut in rings (with rows inside
        // a band of them, as rows first).
        // A top or bottom: grooves in rows or rings of its own, and where the side's grooves run or fold over its rim,
        // those - as rings when they run level, else as rays.
        const onCap = stripes && s.pattern !== "siding" && k === AXIS_INDEX[s.axis];
        const runs = onCap && (layout.capEdge === "over" || layout.capEdge === "fold");
        const rays = runs && !levelGrooves(s, layout);
        if (onCap) {
          crossMax = (layout.period * clamp(s.width, 0.2, 1)) / CROSS_STEPS[s.detail];
          if (layout.capEdge !== "over" && !ringsOnCaps(s, layout)) mesh = cutRows(mesh, sk, skip);
          if (rays) {
            if (layout.capEdge === "fold" && ringsOnCaps(s, layout)) mesh = sliceRings(mesh, sk, layout, layout.period, stripeOffsets(layout.period, s, CROSS_STEPS[s.detail] / 2), skip, maxTriangles);
            mesh = rayCuts(mesh, s, layout, maxTriangles, smooth.faces, skip);
          } else mesh = capRingCuts(mesh, sk, layout, layout.period, stripeOffsets(layout.period, s, CROSS_STEPS[s.detail] / 2), skip, maxTriangles, smooth.faces);
        } else if (stripes) mesh = cutRows(mesh, sk, skip);
        else if (s.pattern === "bricks" || s.pattern === "timber" || tilePattern(s)) {
          const cut = s.pattern === "bricks" ? sliceBricks(mesh, sk, layout, cellSteps(), maxTriangles, skip) : s.pattern === "timber" ? sliceTimber(mesh, sk, layout, cellSteps(), maxTriangles, skip) : sliceTiles(mesh, sk, layout, cellSteps(), maxTriangles, skip);
          if (cut.reduced) raised = true;
          mesh = cut.mesh;
        } else if (stones) {
          const cut = stoneCuts(mesh, sk, layout, CROSS_STEPS[s.detail] / 2, maxTriangles, skip);
          const merged = new Float32Array(cut.fixed.length);
          for (let i = 0; i < merged.length; i += 1) merged[i] = Number.isNaN(cut.fixed[i]) && fixed && i < fixed.length ? fixed[i] : cut.fixed[i];
          fixed = merged;
          mesh = cut.mesh;
        } else {
          const cut = sliceCells(mesh, sk, layout, cellSteps(), maxTriangles, skip, shareOf(skip));
          if (cut.reduced) raised = true;
          if (cut.fixed) {
            const merged = new Float32Array(cut.fixed.length);
            for (let i = 0; i < merged.length; i += 1) merged[i] = Number.isNaN(cut.fixed[i]) && fixed && i < fixed.length ? fixed[i] : cut.fixed[i];
            fixed = merged;
          }
          mesh = cut.mesh;
        }
        mesh.limited = mesh.indices.length / 3 > maxTriangles;
        if (mesh.limited && !allCells) break;
      }
    }
    // A border round the rims: cut along it (see beadCuts).
    // Not for a text or an image once: their values are worked out per point above, and a point added now would have none
    // (it went with no move, and a long triangle closed the gap through the body, issue #1268).
    if (layout.capEdge === "bead" && !mesh.limited && !cracks && !stuckOn(s)) mesh = beadCuts(mesh, s, layout, maxTriangles, smooth.faces);
    // Not refined at the flanks: faces cut exactly already, and faces that stay smooth (the top of a box: its grid only
    // went finer and finer along the pattern's lines, and no point there moves).
    const cutFaces = straight ? Uint8Array.from(straight, (k, f) => (k === 255 && !smooth.faces[f] ? 0 : 1)) : tileFaces ? Uint8Array.from(smooth.faces, (sm, f) => (sm || tileFaces.group[f] >= 0 ? 1 : 0)) : smooth.faces;
    if (s.pattern === "weave" && s.projection === "cylinder" && !mesh.limited) mesh = weaveCuts(mesh, s, layout, maxTriangles, smooth.faces);
    if (s.pattern === "carbon" && s.projection === "cylinder" && !mesh.limited) mesh = carbonCuts(mesh, s, layout, maxTriangles, smooth.faces);
    if (s.projection === "cylinder" && layout.outline?.corners.length && standsOut(s) && !mesh.limited) mesh = cornerCuts(mesh, s, layout, maxTriangles, smooth.faces);
    if (s.pattern === "tufted" && !mesh.limited) mesh = tuftCuts(mesh, s, layout, edge, scale, maxTriangles, smooth.faces);
    if (!slice && !cracks && !stones && !stuckOn(s) && s.pattern !== "wrinkle" && s.pattern !== "tufted" && !mesh.limited && !cellSliced) mesh = refineFlanks(mesh, s, layout, edge / 2.5, maxTriangles, cutFaces);
    // Bumps laid evenly: cut round their rims, after their flanks were refined. A rim cut first had its sides halved by
    // the refining, and a point between two corners of the rim lies inside the bump: it stood up, a tooth on the rim.
    if (sitesAreCut(s) && s.pattern === "bumps" && !mesh.limited) {
      const cut = sliceSiteCells(mesh, s, layout, cellSteps(), maxTriangles, smooth.faces);
      fixed = cut.fixed;
      mesh = { ...cut.mesh, limited: cut.mesh.indices.length / 3 > maxTriangles };
    }
    if (tileFaces && !mesh.limited) {
      const cut = roofTileCuts(mesh, s, layout, tileFaces);
      fixed = cut.values;
      mesh = { ...cut.mesh, limited: cut.mesh.indices.length / 3 > maxTriangles };
    }
    // Cut even where the budget stopped refining (a long log): as long as the cuts still fit in (see barkLevelCuts).
    if (s.pattern === "bark") {
      const cut = barkLevelCuts(mesh, s, layout, BARK_BLUR * edge, maxTriangles, cutFaces);
      mesh = cut.mesh;
      fixed = cut.values;
    }
    // Only when they were cut: over the budget they were not.
    // S-shaped tiles' slopes are cut along their border too, not halved at it (see refineTransitions).
    const straightAxis = straightCut ? straight : tileFaces && fixed ? Uint8Array.from(tileFaces.group, (id) => (id >= 0 ? 0 : 255)) : null;
    cache = { ...withNormals(key, mesh, edge, crossMax, raised || Boolean(mesh.limited), slice ? { smoothFace: smooth.faces } : null, s.edgeAngle), text: unrolledText, fixed, straightAxis };
    return cache;
  }

  /**
   * The long straight smooth edges of the flat faces cut along their pattern (see refineTransitions): input edges between
   * such a face and a face that stays smooth, or (sharp edges kept smooth) one bending away by more than the edge angle,
   * joined where they lie on one line. Each with the face's axis and its place along it, and from where to where along
   * the line through a and b it runs; none for a face with many of them (a round rim).
   */
  function borderLines(s: SurfaceTextureSettings, layout: SurfaceTextureLayout, axisOf: Uint8Array) {
    const v = base.vertices, I = base.indices;
    const smooth = smoothBaseVertices(s, layout).faces;
    const limit = Math.cos((s.edgeAngle * Math.PI) / 180);
    const fn = surfaceFaceNormals(base);
    const unit = (f: number) => [fn[f * 3], fn[f * 3 + 1], fn[f * 3 + 2]];
    const byEdge = new Map<number, number[]>();
    for (let f = 0; f < I.length / 3; f += 1) {
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        const key = Math.min(p, q) * 67108864 + Math.max(p, q);
        const list = byEdge.get(key);
        if (list) list.push(f);
        else byEdge.set(key, [f]);
      }
    }
    // Per flat face (axis and place along it), its smooth edges; edges on one line are one line, from - to along it.
    const planes = new Map<string, { axis: number; plane: number; a: number; b: number; from: number; to: number }[]>();
    const seen = new Set<string>();
    for (let f = 0; f < I.length / 3; f += 1) {
      const axis = axisOf[f];
      if (axis === 255) continue;
      const nf = unit(f);
      const ax = AXIS_INDEX[SURFACE_TEXTURE_AXES[axis]];
      const plane = v[I[f * 3] * 3 + ax];
      const planeKey = `${axis}|${plane.toFixed(6)}`;
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        const others = (byEdge.get(Math.min(p, q) * 67108864 + Math.max(p, q)) ?? []).filter((g) => g !== f);
        const free = others.some((g) => {
          if (smooth[g]) return true;
          const ng = unit(g);
          return s.keepEdges && nf[0] * ng[0] + nf[1] * ng[1] + nf[2] * ng[2] < limit;
        });
        const key = `${planeKey}|${Math.min(p, q)}|${Math.max(p, q)}`;
        if (!free || seen.has(key)) continue;
        seen.add(key);
        let list = planes.get(planeKey);
        if (!list) planes.set(planeKey, (list = []));
        const dx = v[q * 3] - v[p * 3], dy = v[q * 3 + 1] - v[p * 3 + 1], dz = v[q * 3 + 2] - v[p * 3 + 2];
        const dl = Math.hypot(dx, dy, dz);
        if (dl === 0) continue;
        // On a line already found: it reaches further.
        const on = list.find((line) => {
          const ex = v[line.b * 3] - v[line.a * 3], ey = v[line.b * 3 + 1] - v[line.a * 3 + 1], ez = v[line.b * 3 + 2] - v[line.a * 3 + 2];
          const el = Math.hypot(ex, ey, ez);
          const distanceTo = (i: number) => {
            const px = v[i * 3] - v[line.a * 3], py = v[i * 3 + 1] - v[line.a * 3 + 1], pz = v[i * 3 + 2] - v[line.a * 3 + 2];
            return Math.hypot(py * ez - pz * ey, pz * ex - px * ez, px * ey - py * ex) / el;
          };
          return distanceTo(p) < 1e-6 && distanceTo(q) < 1e-6;
        });
        if (on) {
          const ex = v[on.b * 3] - v[on.a * 3], ey = v[on.b * 3 + 1] - v[on.a * 3 + 1], ez = v[on.b * 3 + 2] - v[on.a * 3 + 2];
          const el = Math.hypot(ex, ey, ez);
          const at = (i: number) => ((v[i * 3] - v[on.a * 3]) * ex + (v[i * 3 + 1] - v[on.a * 3 + 1]) * ey + (v[i * 3 + 2] - v[on.a * 3 + 2]) * ez) / el;
          on.from = Math.min(on.from, at(p), at(q));
          on.to = Math.max(on.to, at(p), at(q));
        } else list.push({ axis, plane, a: p, b: q, from: 0, to: dl });
      }
    }
    const lines: { axis: number; plane: number; a: number; b: number; from: number; to: number }[] = [];
    for (const list of planes.values()) {
      const long = list.filter((line) => line.to - line.from >= BORDER_LINE_MIN);
      if (long.length <= BORDER_LINES_MAX) lines.push(...long);
    }
    return lines;
  }

  /**
   * Refine more finely where the pattern fades in or out: points with 0 < weight < 1 and the
   * neighbours at the border. Grooves are cut along at contour lines (halving would also halve
   * across); otherwise edges at those points are split. The old state when there is nothing to do.
   */
  function refineTransitions(state: RefinedState, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, w: Float32Array, faded: Pick<ReturnType<typeof fadeWeights>, "distance" | "nearest">, maxEdge: number, maxTriangles: number): RefinedState {
    const { adj } = state;
    // Two borders close together: a line half way first, or a strip reaching from the one to the other had none of its
    // points where the pattern is, and it broke off or was missing there.
    const halved = endsUnderWall(s) && faded.nearest ? cutHalfWay(state.mesh, faded.nearest) : null;
    const mesh = halved?.mesh ?? state.mesh, distance = halved?.distance ?? faded.distance;
    const n = w.length;
    const flags = new Uint8Array(n);
    let any = false;
    for (let i = 0; i < n; i += 1) {
      let mark = w[i] > 0 && w[i] < 1;
      for (let e = adj.start[i]; !mark && w[i] === 0 && e < adj.start[i + 1]; e += 1) if (w[adj.nb[e]] > 0) mark = true;
      if (mark) {
        flags[i] = 1;
        any = true;
      }
    }
    if (!any && !halved) return state;
    let fine: SurfaceMesh;
    let cutMesh: SurfaceMesh = mesh;
    let pointFlags = flags;
    const axisOf = state.straightAxis;
    if (axisOf && distance) {
      // Straight faces cut along their pattern end at a border (see BORDER_WALL): cut along it and the foot of its wall.
      // Halving their long triangles cut across the grooves' profile, and the pattern ran out in teeth. First along the
      // distance to the nearest smooth place - right where it changes linearly over a triangle, as along a round rim.
      // Then each long straight smooth edge of a flat face on its own: the distance to one line is exactly linear on
      // the face. The nearest of several lines is not: over a long fan from a box's corner to its edge the border came
      // out in the wrong place, and the grooves ran up to the edge there.
      // A pattern standing out runs out up to the edge instead (see RUN_OUT_STEPS): cut where its run-out begins and ends.
      const fade = borderFade(s);
      const reach = fade + s.margin;
      const wall = Math.min(BORDER_WALL, fade);
      const levels = standsOut(s) ? [s.margin, reach].filter((level) => level > 0) : wall > 0 ? [reach - wall, reach] : [reach];
      {
        const I = mesh.indices;
        const sliced = new Uint8Array(I.length / 3);
        let any = false;
        // Round the axis the side next to a flat top or bottom ends at the same border (see weightsFor): cut along it too.
        // Its triangles there (not halved, see below) ran from the rim far down, and the pattern ran out over them in
        // teeth and splinters. Faces staying smooth have no distance to cut at.
        const round = s.projection === "cylinder";
        for (let f = 0; f < sliced.length; f += 1) {
          if (axisOf[mesh.parents[f]] === 255 && !round) continue;
          if (Math.min(distance[I[f * 3]], distance[I[f * 3 + 1]], distance[I[f * 3 + 2]]) >= reach) continue;
          sliced[f] = 1;
          any = true;
        }
        if (any) {
          const known = reach + FADE_BEYOND;
          const field = Float64Array.from(distance, (d) => Math.min(d, known));
          cutMesh = sliceByField(mesh, field, (i, j) => field[j] - field[i], 1e6, levels, sliced);
        }
      }
      const bv = base.vertices;
      // A roof's slopes lie along no axis, and the distance alone does for their eaves.
      for (const { axis, plane, a, b, from, to } of s.pattern === "roof" ? [] : borderLines(s, layout, axisOf)) {
        const ax = AXIS_INDEX[SURFACE_TEXTURE_AXES[axis]];
        const v = cutMesh.vertices, I = cutMesh.indices;
        const n0 = v.length / 3;
        // Distance to the line through a and b (input points), and the place along it.
        const dx = bv[b * 3] - bv[a * 3], dy = bv[b * 3 + 1] - bv[a * 3 + 1], dz = bv[b * 3 + 2] - bv[a * 3 + 2];
        const dl = Math.hypot(dx, dy, dz) || 1;
        const field = new Float64Array(n0);
        const along = new Float64Array(n0);
        for (let i = 0; i < n0; i += 1) {
          const px = v[i * 3] - bv[a * 3], py = v[i * 3 + 1] - bv[a * 3 + 1], pz = v[i * 3 + 2] - bv[a * 3 + 2];
          field[i] = Math.hypot(py * dz - pz * dy, pz * dx - px * dz, px * dy - py * dx) / dl;
          along[i] = (px * dx + py * dy + pz * dz) / dl;
        }
        const sliced = new Uint8Array(I.length / 3);
        let any = false;
        for (let f = 0; f < sliced.length; f += 1) {
          if (axisOf[cutMesh.parents[f]] !== axis || Math.abs(v[I[f * 3] * 3 + ax] - plane) > 1e-6) continue;
          const c = [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]];
          if (Math.min(field[c[0]], field[c[1]], field[c[2]]) >= reach) continue;
          // Only by the edge itself, not along its line beyond its ends.
          if (Math.max(along[c[0]], along[c[1]], along[c[2]]) < from - reach || Math.min(along[c[0]], along[c[1]], along[c[2]]) > to + reach) continue;
          sliced[f] = 1;
          any = true;
        }
        if (any) cutMesh = sliceByField(cutMesh, field, (i, j) => field[j] - field[i], 1e6, levels, sliced);
      }
      if (cutMesh.indices.length / 3 > maxTriangles) cutMesh.limited = true;
      // The other faces are split as before, but not at a point of a straight face: its edges into the cut band would
      // be halved across the pattern again (a smooth bottom shares the box's edge with the face above it).
      const onCut = new Uint8Array(cutMesh.vertices.length / 3);
      const J = cutMesh.indices;
      for (let f = 0; f < J.length / 3; f += 1) {
        if (axisOf[cutMesh.parents[f]] === 255) continue;
        onCut[J[f * 3]] = 1;
        onCut[J[f * 3 + 1]] = 1;
        onCut[J[f * 3 + 2]] = 1;
      }
      pointFlags = new Uint8Array(onCut.length);
      for (let i = 0; i < flags.length; i += 1) pointFlags[i] = flags[i] && !onCut[i] ? 1 : 0;
    } else if (distance && (endsInWall(s) || (s.projection === "cylinder" && standsOut(s)) || endsInSlope(s))) {
      // Round the axis the grooves end at a border with a wall too (see endsInWall): cut along it and the foot of the wall,
      // on the faces that get the pattern (the distance to a rim changes linearly over a triangle there). A pattern
      // standing out runs out up to the rim (see RUN_OUT_STEPS): cut at its steps.
      const fade = borderFade(s);
      const reach = fade + s.margin;
      const wall = Math.min(BORDER_WALL, fade);
      const steps = !endsInSlope(s) ? RUN_OUT_STEPS : fade < SLOPE_LEAST ? 1 : SLOPE_STEPS;
      const levels = standsOut(s) ? Array.from({ length: steps }, (_, k) => s.margin + ((k + 1) * fade) / steps) : wall > 0 ? [reach - wall, reach] : [reach];
      const I = mesh.indices;
      const sliced = new Uint8Array(I.length / 3);
      let any = false;
      for (let f = 0; f < sliced.length; f += 1) {
        if (state.slice?.smoothFace[mesh.parents[f]]) continue;
        if (Math.min(distance[I[f * 3]], distance[I[f * 3 + 1]], distance[I[f * 3 + 2]]) >= reach) continue;
        sliced[f] = 1;
        any = true;
      }
      if (any) {
        const known = reach + FADE_BEYOND;
        const field = Float64Array.from(distance, (d) => Math.min(d, known));
        cutMesh = endsInSlope(s) && !slopedIn1213(s) ? sliceNear(mesh, field, levels, sliced) : sliceByField(mesh, field, (i, j) => field[j] - field[i], 1e6, levels, sliced);
        if (cutMesh.indices.length / 3 > maxTriangles) cutMesh.limited = true;
        // Cut exactly, not halved as well: halving the band's triangles round the side made teeth along a wall's top and
        // a run-out's rim. On a top or bottom a run-out is still halved (the points on its cuts too): its cuts follow the
        // rim in long steps there, and rope frayed along it.
        if (!state.slice) {
          const kinds = standsOut(s) && (!endsInSlope(s) || slopedIn1213(s)) ? pointKindsFor(cutMesh, AXIS_INDEX[s.axis]) : null;
          pointFlags = Uint8Array.from({ length: cutMesh.vertices.length / 3 }, (_, i) => (kinds && kinds[i] === 2 && (i >= flags.length || flags[i]) ? 1 : 0));
        }
      }
    }
    if (endsUnderWall(s)) {
      // Under a flat wall nothing is eased down: its two cuts are all it needs.
      fine = cutMesh;
    } else if (state.slice) {
      // Round the axis (straight faces lying flat are cut above).
      const F = stripeFields(cutMesh, s, layout);
      const I = cutMesh.indices;
      const sliced = new Uint8Array(I.length / 3);
      for (let f = 0; f < sliced.length; f += 1) {
        if (!(flags[I[f * 3]] || flags[I[f * 3 + 1]] || flags[I[f * 3 + 2]])) continue;
        // Smooth faces (bottom, top) and triangles at the axis only as neighbours: they take in the points on the rim.
        const parent = cutMesh.parents[f];
        if (state.slice.smoothFace[parent] || (axisOf && axisOf[parent] !== 255) || F.pole[I[f * 3]] || F.pole[I[f * 3 + 1]] || F.pole[I[f * 3 + 2]]) continue;
        sliced[f] = 1;
      }
      // Cutting passes the input triangles through.
      fine = sliceByField(cutMesh, F.along, F.alongDiff, maxEdge, [0], sliced, F.crossDiff);
      if (cutMesh.limited || fine.indices.length / 3 > maxTriangles) fine.limited = true;
    } else if (pointFlags.includes(1)) {
      // Splitting names the triangles it split: fine -> grid -> input.
      const split = subdivide(cutMesh, maxEdge, maxTriangles, null, pointFlags);
      fine = { ...split, parents: Uint32Array.from(split.parents, (f) => cutMesh.parents[f]) };
    } else fine = cutMesh;
    if (fine.indices.length === state.mesh.indices.length) return state;
    // Splitting and cutting add points behind the others: the bumps' values keep their numbers.
    // A stone wall's points added here take its heights from the cuts' triangles they were put in (see carryStoneHeights).
    const fixed = (s.pattern === "stones" || s.pattern === "roof") && state.fixed ? carryStoneHeights(mesh, state.fixed, fine) : state.fixed;
    return { ...withNormals(state.key, fine, state.edge, state.crossMax, state.limited || Boolean(fine.limited), state.slice, s.edgeAngle, (endsInSlope(s) && !slopedIn1213(s)) || endsUnderWall(s)), fixed, straightAxis: state.straightAxis };
  }

  /**
   * Edges reaching from near one border to near another, split half way between the two: along them the distance to the
   * nearest border rises and falls again, and is only linear on either side (see nearestFree). Null when there are none.
   */
  function cutHalfWay(mesh: SurfaceMesh, { dist, src, along }: NearestFree) {
    const v = mesh.vertices, n = v.length / 3;
    const added: number[] = [], distances: number[] = [];
    const points = new EdgeTable(1024);
    const splitOf = (i: number, j: number) => {
      const p = Math.min(i, j), q = Math.max(i, j);
      const a = src[p], b = src[q];
      if (a < 0 || b < 0 || a === b) return -1;
      const known = points.get(p, q, -2);
      if (known !== -2) return known;
      let point = -1;
      const x = v[p * 3], y = v[p * 3 + 1], z = v[p * 3 + 2];
      const dx = v[q * 3] - x, dy = v[q * 3 + 1] - y, dz = v[q * 3 + 2] - z;
      const away = (t: number, sg: number) => along(x + t * dx, y + t * dy, z + t * dz, sg).distance;
      let lo = 0, hi = 1;
      for (let k = 0; k < 16; k += 1) {
        const t = (lo + hi) / 2;
        if (away(t, a) < away(t, b)) lo = t;
        else hi = t;
      }
      const there = Math.min(away(lo, a), away(lo, b));
      // Along one border it is the same distance from both ends' places on it, and as the edge says.
      if (there - dist[p] - lo * (dist[q] - dist[p]) > HALF_WAY_LEAST) {
        point = n + distances.length;
        added.push(x + lo * dx, y + lo * dy, z + lo * dz);
        distances.push(there);
      }
      points.set(p, q, point);
      return point;
    };
    const { indices, parents } = splitTriangles(mesh, splitOf);
    if (!distances.length) return null;
    const vertices = new Float64Array(v.length + added.length), distance = new Float64Array(n + distances.length);
    vertices.set(v);
    vertices.set(added, v.length);
    distance.set(dist);
    distance.set(distances, n);
    return { mesh: { vertices, indices: new Uint32Array(indices), parents: new Uint32Array(parents) } as SurfaceMesh, distance };
  }

  /**
   * As 1.213.0 has it: the line where a pattern meets the slope it ends under (see slopedIn1213), cut into the triangles: the pattern below
   * it, the slope above, each flat over a triangle. `weights`: the slope's height per point (0 to 1), given back for the points
   * added as well.
   */
  function cutUnderSlope(state: RefinedState, s: SurfaceTextureSettings, layout: SurfaceTextureLayout, weights: Float32Array<ArrayBuffer>, nearest: NearestFree, maxTriangles: number) {
    const { mesh, directions } = state;
    // Where the smooth margin ends, rounding left a hair's height: such a point counted as under the slope, and the
    // triangles on its two sides were cut differently.
    const w = weights.map((h) => (h < 1e-6 ? 0 : h));
    const all = mesh.indices;
    // Only the triangles under the slope: along the edges they share with others it lies at 0 or 1, and no line crosses.
    const under: number[] = [], rest: number[] = [], underParents: number[] = [], restParents: number[] = [];
    for (let f = 0; f < mesh.parents.length; f += 1) {
      const a = all[f * 3], b = all[f * 3 + 1], c = all[f * 3 + 2];
      const inside = Math.max(w[a], w[b], w[c]) > 0 && Math.min(w[a], w[b], w[c]) < 1;
      (inside ? under : rest).push(a, b, c);
      (inside ? underParents : restParents).push(mesh.parents[f]);
    }
    let { cut, height } = cutSlopeRidges({ vertices: mesh.vertices, indices: Uint32Array.from(under), parents: Uint32Array.from(underParents) }, rest, s, w, nearest);
    // Centred, the pattern meets the slope above the surface and the one below it.
    for (const side of s.direction === "outward" ? [0] : [1, -1]) {
      const v = cut.vertices, I = cut.indices;
      const over = (i: number, f: number) => {
        // The state has no direction for a point added: its triangle's.
        const [x, y, z] = i < w.length ? [directions[i * 3], directions[i * 3 + 1], directions[i * 3 + 2]] : triangleNormal(cut.parents[f]);
        const value = surfaceTextureValueAt(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], x, y, z, s, layout);
        return side === 0 ? value : side * (2 * value - 1);
      };
      const field = new Float64Array(v.length / 3).fill(NaN);
      for (let k = 0; k < I.length; k += 1) if (Number.isNaN(field[I[k]])) field[I[k]] = over(I[k], Math.floor(k / 3)) - height[I[k]];
      const before = height;
      // Along the edge itself the slope is 0, whatever the pattern does: no line runs into it.
      cut = sliceByField(cut, field, (i, j) => (before[i] === 0 && before[j] === 0 ? 0 : field[j] - field[i]), 1e6, [0], new Uint8Array(cut.parents.length).fill(1));
      height = new Float32Array(cut.vertices.length / 3);
      height.set(before);
      // On the line the slope is as high as the pattern.
      const lines = cut;
      for (let k = 0; k < lines.indices.length; k += 1) {
        const i = lines.indices[k];
        if (i < before.length) continue;
        const [x, y, z] = triangleNormal(lines.parents[Math.floor(k / 3)]);
        const value = surfaceTextureValueAt(lines.vertices[i * 3], lines.vertices[i * 3 + 1], lines.vertices[i * 3 + 2], x, y, z, s, layout);
        height[i] = clamp(side === 0 ? value : side * (2 * value - 1), 0, 1);
      }
    }
    const slope = height.map((h) => (h * borderFade(s) < SLOPE_FOOT ? 0 : h));
    if (height.length === w.length) return { state, slope };
    const indices = new Uint32Array(rest.length + cut.indices.length), parents = new Uint32Array(restParents.length + cut.parents.length);
    indices.set(rest);
    indices.set(cut.indices, rest.length);
    parents.set(restParents);
    parents.set(cut.parents, restParents.length);
    const limited = state.limited || parents.length > maxTriangles;
    const fine = withNormals(state.key, { vertices: cut.vertices, indices, parents }, state.edge, state.crossMax, limited, state.slice, s.edgeAngle);
    return { state: { ...fine, fixed: state.fixed, straightAxis: state.straightAxis }, slope };
  }

  /**
   * Where two edges are closer than the slopes from both are wide (a slot next to a chamfer), the slopes meet in a ridge:
   * a triangle's edge reaching from the one to the other is split there. It lay low from end to end, and the ridge came
   * out in single spikes. `rest`: the triangles not under a slope, three point numbers each; they are not split, so an
   * edge of theirs is not either.
   */
  function cutSlopeRidges(part: SurfaceMesh, rest: ArrayLike<number>, s: SurfaceTextureSettings, w: Float32Array<ArrayBuffer>, { src, toBorder }: NearestFree) {
    const v = part.vertices, I = part.indices;
    const span = slopeSpan(s);
    const added: number[] = [], heights: number[] = [];
    // Each point added: the input triangle it lies on.
    const on: number[] = [];
    const splits = new EdgeTable(I.length);
    // A triangle with all its corners on edges counts as smooth. What it shares with the others goes from edge to edge.
    const low = new EdgeTable(1024);
    for (let k = 0; k < I.length; k += 1) {
      const i = I[k], j = I[k % 3 === 2 ? k - 2 : k + 1];
      if (w[i] === 0 && w[j] === 0) low.set(i, j, 1);
    }
    for (let k = 0; low.size && k < rest.length; k += 1) {
      const i = rest[k];
      if (w[i] !== 0) continue;
      const j = rest[k % 3 === 2 ? k - 2 : k + 1];
      if (w[j] === 0 && low.has(i, j)) splits.set(i, j, -1);
    }
    const splitOf = (i: number, j: number, f: number) => {
      const known = splits.get(i, j, -2);
      if (known !== -2) return known;
      const p = Math.min(i, j), q = Math.max(i, j);
      let point = -1;
      const a = src[p], b = src[q];
      if (a >= 0 && b >= 0 && a !== b) {
        const x = v[p * 3], y = v[p * 3 + 1], z = v[p * 3 + 2];
        const dx = v[q * 3] - x, dy = v[q * 3 + 1] - y, dz = v[q * 3 + 2] - z;
        const away = (t: number, sg: number) => toBorder(x + t * dx, y + t * dy, z + t * dz, sg);
        const over = (t: number) => clamp((Math.min(away(t, a), away(t, b)) - span.from) / span.over, 0, 1) - w[p] - t * (w[q] - w[p]);
        // Two slopes meeting: in the middle of the edge at least half of what it is at the ridge.
        if (over(0.5) > SLOPE_RIDGE / 2) {
          let lo = 0, hi = 1;
          for (let k = 0; k < 12; k += 1) {
            const t = (lo + hi) / 2;
            if (away(t, a) < away(t, b)) lo = t;
            else hi = t;
          }
          const above = over(lo);
          // Not at an end of the edge itself: a second point in the same place.
          if (above > SLOPE_RIDGE && Math.min(lo, 1 - lo) * Math.hypot(dx, dy, dz) > SURFACE_MIN_EDGE / 2) {
            point = v.length / 3 + heights.length;
            added.push(x + lo * dx, y + lo * dy, z + lo * dz);
            heights.push(above + w[p] + lo * (w[q] - w[p]));
            on.push(part.parents[f]);
          }
        }
      }
      splits.set(p, q, point);
      return point;
    };
    const { indices, parents } = splitTriangles(part, splitOf);
    if (!heights.length) return { cut: part, height: w, on };
    const vertices = new Float64Array(v.length + added.length), height = new Float32Array(w.length + heights.length);
    vertices.set(v);
    vertices.set(added, v.length);
    height.set(w);
    height.set(heights, w.length);
    return { cut: { vertices, indices: new Uint32Array(indices), parents: new Uint32Array(parents) }, height, on };
  }

  /**
   * As cutUnderSlope, for the patterns that end there since 1.213.0: `values`, the pattern's per point as it goes on the
   * body (known from cutting, smoothed), come back for the points added too. `facing`: its value at a place for a normal -
   * on the edge itself, where the point's own normal lies between two faces. Slope and pattern are both flat over a
   * triangle, so the line where they meet is straight there, and what stands on it lies on both. Asked anew at the
   * points of that line, the steep side of a joint or a cell gave another value than the triangle shows there: notches.
   */
  function cutUnderSlopeAsLaid(state: RefinedState, s: SurfaceTextureSettings, values: Float32Array, facing: (x: number, y: number, z: number, normal: [number, number, number]) => number, weights: Float32Array<ArrayBuffer>, nearest: NearestFree, maxTriangles: number) {
    const { mesh } = state;
    const w = weights.map((h) => (h < 1e-6 ? 0 : h));
    const all = mesh.indices;
    const isUnder = new Uint8Array(mesh.parents.length);
    let count = 0;
    for (let f = 0; f < isUnder.length; f += 1) {
      const a = w[all[f * 3]], b = w[all[f * 3 + 1]], c = w[all[f * 3 + 2]];
      if (!(Math.max(a, b, c) > 0 && Math.min(a, b, c) < 1)) continue;
      isUnder[f] = 1;
      count += 1;
    }
    const under = new Uint32Array(count * 3), underParents = new Uint32Array(count);
    const rest = new Uint32Array(all.length - under.length), restParents = new Uint32Array(isUnder.length - count);
    for (let f = 0, u = 0, o = 0; f < isUnder.length; f += 1) {
      const [to, parentsTo, k] = isUnder[f] ? [under, underParents, u++] : [rest, restParents, o++];
      to[k * 3] = all[f * 3];
      to[k * 3 + 1] = all[f * 3 + 1];
      to[k * 3 + 2] = all[f * 3 + 2];
      parentsTo[k] = mesh.parents[f];
    }
    const ridged = cutSlopeRidges({ vertices: mesh.vertices, indices: under, parents: underParents }, rest, s, w, nearest);
    let part = ridged.cut;
    // Per point, those added behind the others.
    const height: number[] = new Array(ridged.height.length), value: number[] = new Array(values.length);
    for (let i = 0; i < height.length; i += 1) height[i] = ridged.height[i];
    for (let i = 0; i < value.length; i += 1) value[i] = values[i];
    const facingAt = (v: Float64Array, i: number, face: number) => facing(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], triangleNormal(face));
    ridged.on.forEach((face, k) => value.push(facingAt(part.vertices, w.length + k, face)));
    // Centred, the pattern meets the slope above the surface and the one below it.
    for (const side of s.direction !== "both" ? [0] : [1, -1]) {
      const v = part.vertices, before = height.length;
      const over = (value: number, i: number) => (side === 0 ? value : side * (2 * value - 1)) - height[i];
      const added: number[] = [];
      const points = new EdgeTable(1024);
      const splitOf = (i: number, j: number, f: number) => {
        const known = points.get(i, j, -2);
        if (known !== -2) return known;
        const p = Math.min(i, j), q = Math.max(i, j);
        let point = -1;
        // Along the edge itself, and where the slope has reached its full height, the triangles beyond are not split.
        const split = (height[p] > 0 || height[q] > 0) && (height[p] < 1 || height[q] < 1);
        const vp = !split ? 0 : height[p] === 0 ? facingAt(v, p, part.parents[f]) : value[p];
        const vq = !split ? 0 : height[q] === 0 ? facingAt(v, q, part.parents[f]) : value[q];
        const a = split ? over(vp, p) : 0, b = split ? over(vq, q) : 0;
        if ((a > SLOPE_MEETS && b < -SLOPE_MEETS) || (a < -SLOPE_MEETS && b > SLOPE_MEETS)) {
          const t = a / (a - b);
          const dx = v[q * 3] - v[p * 3], dy = v[q * 3 + 1] - v[p * 3 + 1], dz = v[q * 3 + 2] - v[p * 3 + 2];
          const length = Math.hypot(dx, dy, dz);
          if (Math.min(t, 1 - t) * length > SURFACE_MIN_EDGE / 2) {
            point = height.length;
            added.push(v[p * 3] + t * dx, v[p * 3 + 1] + t * dy, v[p * 3 + 2] + t * dz);
            height.push(height[p] + t * (height[q] - height[p]));
            value.push(vp + t * (vq - vp));
          }
        }
        points.set(p, q, point);
        return point;
      };
      const { indices, parents } = splitTriangles(part, splitOf);
      if (height.length === before) continue;
      const vertices = new Float64Array(v.length + added.length);
      vertices.set(v);
      vertices.set(added, v.length);
      part = { vertices, indices: new Uint32Array(indices), parents: new Uint32Array(parents) };
    }
    // A wall is so steep that a point a little up it lies well off the edge already.
    const foot = SLOPE_FOOT / (standsOut(s) ? borderFade(s) : Math.hypot(slopeSpan(s).over, s.depth));
    const slope = new Float32Array(height.length);
    for (let i = 0; i < slope.length; i += 1) slope[i] = height[i] < foot ? 0 : height[i];
    const indices = new Uint32Array(rest.length + part.indices.length), parents = new Uint32Array(restParents.length + part.parents.length);
    indices.set(rest);
    indices.set(part.indices, rest.length);
    parents.set(restParents);
    parents.set(part.parents, restParents.length);
    // Its points only move from here on, slope and values known: their directions and moves are all that is worked out anew.
    const cut: SurfaceMesh = { vertices: part.vertices, indices, parents };
    const directions = interpolatedNormals(base, cut, s.edgeAngle);
    return { state: { ...state, mesh: cut, directions, moves: creaseMoves(base, cut, directions, s.edgeAngle), limited: state.limited || parents.length > maxTriangles }, slope, values: new Float32Array(value) };
  }

  const triangleNormal = (t: number): [number, number, number] => {
    const fn = surfaceFaceNormals(base);
    return [fn[t * 3], fn[t * 3 + 1], fn[t * 3 + 2]];
  };

  // The points a pattern laid evenly lies round (see evenSites), kept while they stay the same.
  let sitesCache: { key: string; sites: SurfaceSites } | null = null;
  function sitesFor(s: SurfaceTextureSettings) {
    const key = evenSitesKey(s);
    if (sitesCache?.key !== key) sitesCache = { key, sites: evenSites(base, s) };
    return sitesCache.sites;
  }

  // Whether the body is round and domed, per axis: asked once, not on every change of a setting.
  const roundness = new Map<SurfaceTextureAxis, { round: boolean; domed: boolean }>();
  // An angular body's outline round each axis (see SurfaceTextureLayout.outline), by axis and edge angle.
  const outlines = new Map<string, SurfaceOutline | null>();
  // The inside faces of the body's holes, by edge angle.
  const holes = new Map<number, Uint8Array | null>();
  function apply(input: unknown, options: SurfaceTextureOptions = {}): SurfaceTextureResult {
    return putOn(normalizeSurfaceTexture(input), options, true);
  }
  /** Put on as `asked`; without `evenly` tufting does not lie evenly either, for a body that is not like a ball. */
  function putOn(asked: SurfaceTextureSettings, options: SurfaceTextureOptions, evenly: boolean): SurfaceTextureResult {
    const roundAxis = asked.projection === "auto" || asked.projection === "cylinder";
    if (roundAxis && !roundness.has(asked.axis)) roundness.set(asked.axis, roundBodyInfo(base, asked.axis));
    const { round, domed } = roundness.get(asked.axis) ?? { round: false, domed: false };
    const outlineKey = `${asked.axis}|${asked.edgeAngle}`;
    const outlined = roundAxis && (!round || asked.pattern === "tufted");
    if (outlined && !outlines.has(outlineKey)) outlines.set(outlineKey, surfaceTextureOutline(base, asked));
    const outline = outlined ? cornered(outlines.get(outlineKey) ?? null, round) : null;
    // "auto" decided for this body: evenly spread on a domed round body for direction-free patterns, round the axis on
    // other round bodies or angular ones standing along it, else all round. Everything below sees the choice.
    let s: SurfaceTextureSettings = asked.projection === "auto" ? { ...asked, projection: resolveAutoProjection(base, asked, round, domed && evenly, outline) } : asked;
    // Evenly on a ball the cushions are as wide as high, their seams straight (do not mutate `asked`, which fallback reuses).
    if (s.pattern === "tufted" && s.projection === "even") s = { ...s, tuftHeight: 0, tuftCurve: 0 };
    const preview = Boolean(options.preview);
    const maxTriangles = Math.max(1000, Math.round(options.maxTriangles ?? (preview ? SURFACE_TEXTURE_PREVIEW_TRIANGLES : SURFACE_TEXTURE_MAX_TRIANGLES)));
    const maskFree = maskTest(s.masks);
    // Points the masks keep smooth do not count for the axis: a masked handle does not pull it aside.
    let baseSkip: Uint8Array | null = null;
    if (maskFree) {
      baseSkip = new Uint8Array(base.vertices.length / 3);
      for (let i = 0; i < baseSkip.length; i += 1) baseSkip[i] = maskFree(base.vertices[i * 3], base.vertices[i * 3 + 1], base.vertices[i * 3 + 2]) ? 1 : 0;
    }
    const layout = makeSurfaceTextureLayout(base, s, baseSkip, s.projection === "cylinder" ? outline : null, laidRoundSites(s) ? sitesFor(s) : null);
    if (holesStaySmooth(s, asked.projection)) {
      if (!holes.has(s.edgeAngle)) holes.set(s.edgeAngle, holeInsideFaces(base, s.edgeAngle));
      layout.holes = holes.get(s.edgeAngle);
    }
    // Squares and triangles centred on, or starting at the bottom of, the faces that get them - picked ones too, not the
    // whole body (see fitTiles).
    if (tilePattern(s)) {
      const smooth = smoothBaseVertices(s, layout).points;
      const kept = Uint8Array.from(smooth, (sm, i) => (sm || baseSkip?.[i] ? 0 : 1));
      if (kept.includes(1)) fitTiles(base, s, kept, layout);
    }
    // Cushions as well.
    if (s.pattern === "tufted") {
      const smooth = smoothBaseVertices(s, layout).points;
      const kept = Uint8Array.from(smooth, (sm, i) => (sm || baseSkip?.[i] ? 0 : 1));
      if (kept.includes(1)) fitTufts(base, s, kept, layout);
      if (s.projection === "even" && !(layout.tuftBall && (asked.projection === "even" || layout.tuftBall.uneven <= TUFT_BALL_UNEVEN))) return putOn({ ...asked, projection: "auto" }, options, false);
    }
    // A top or bottom round the axis with the pattern (picked, or not kept smooth): the pattern lies flat there or runs
    // in rings (see SurfaceTextureLayout.flatCaps). With only such faces picked, nothing goes round the axis.
    let goesRound = layout.around !== null;
    if (s.projection === "cylinder" && !stuckOn(s)) {
      const chosen = chosenFaces(s);
      layout.flatCaps = Boolean(capFaces(base, chosen ? chosen.map((c) => (c ? 0 : 1)) : smoothBaseVertices(s, layout).faces, AXIS_INDEX[s.axis]));
      if (chosen && layout.flatCaps) {
        const ax = AXIS_INDEX[s.axis];
        const fn = surfaceFaceNormals(base);
        goesRound = chosen.some((c, f) => Boolean(c) && Math.abs(fn[f * 3 + ax]) <= 0.8);
      }
    }
    if (s.pattern === "tufted" && layout.flatCaps) layout.tuftCaps = tuftCapEdges(s, layout);
    if (s.pattern === "tufted" && s.projection === "allRound" && layout.tufts) layout.tuftSides = tuftSideEdges(s, layout);
    if (layout.flatCaps) {
      layout.inRims = capRims(s, layout);
      layout.capEdge = capEdgeMode(s, layout);
      if (layout.capEdge) {
        layout.rims = capRims(s, layout);
        if (!layout.rims.length) layout.capEdge = null;
      }
    }
    if (s.pattern === "cracks") layout.crack = crackLines(s, layout, maskFree);
    if (stuckOn(s)) layout.text = textPlacement(s, layout);
    // A region's outline is cut into the mesh, so the pattern ends right at it (see regionCut).
    const r = bandCut(regionCut(refined(s, layout, maxTriangles, preview ? 1.5 : 1), s, maxTriangles), s, maxTriangles);

    // A text goes where it was put, and so does an image once: what stays smooth for a pattern all over (bottom, top, a
    // wall, the height band, sharp edges) does not hold it back - masks do.
    const placed = stuckOn(s);
    // Squares and triangles from the bottom edge: their first row reaches down onto the bed (see bedRimPoints).
    const fromBed = tilePattern(s) && s.tileFromBottom;
    const sidePoints = (mesh: SurfaceMesh) => sidePointsFor(mesh, AXIS_INDEX[s.axis]);
    /** Weight per point: 0 = smooth, 1 = the full pattern, faded in over `fade` mm (straight faces: see BORDER_WALL). */
    const weightsFor = (state: RefinedState) => {
      const { mesh, normals, down, up, adj } = state;
      const crease = s.pattern === "tufted" ? sharpCreases(state.crease, mesh.indices, mesh.parents, base, s.edgeAngle) : state.crease;
      const v = mesh.vertices;
      const n = v.length / 3;
      const zMin = base.min[2];
      const zH = base.size[2] || 1;
      const zFrom = zMin + (s.zoneFrom / 100) * zH;
      const zTo = zMin + (s.zoneTo / 100) * zH;
      // Cut along the band's ends (see bandCut), the points on them belong to what stays smooth: they are its border.
      const onEnd = endsUnderWall(s) ? SURFACE_MIN_EDGE : -1e-9;
      const cosBottom = Math.cos((s.bottomFree * Math.PI) / 180);
      const cosTop = Math.cos((s.topFree * Math.PI) / 180);
      const [i1, i2] = acrossAxes(s.axis);
      // Picked faces: a point on any face not picked stays smooth, so the pattern ends at the faces' edges.
      const chosen = placed ? null : chosenFaces(s);
      // Faces another layer takes end the pattern the same way, and so do the inside faces of a hole (see holesStaySmooth).
      const except = placed || chosen ? null : exceptedFaces(s);
      // Regions end it at their outlines: outside its own, inside the later layers' (see regionFreePoints).
      const regionFree = regionFreePoints(mesh, s);
      let notChosen: Uint8Array | null = null;
      if (chosen || except || layout.holes) {
        notChosen = new Uint8Array(n);
        const I = mesh.indices;
        for (let f = 0; f < I.length / 3; f += 1) {
          if (chosen ? chosen[mesh.parents[f]] : !except?.[mesh.parents[f]] && !layout.holes?.[mesh.parents[f]]) continue;
          notChosen[I[f * 3]] = 1;
          notChosen[I[f * 3 + 1]] = 1;
          notChosen[I[f * 3 + 2]] = 1;
        }
      }
      // Along an angular body's outline the pattern runs round the edges between its sides (see SurfaceTextureLayout.outline):
      // those are not kept smooth.
      const wrapped = layout.outline ? sidePoints(mesh) : null;
      // Where the side's rows run over a rim, or a border runs round it (see SurfaceTextureSettings.capEdge), neither.
      const kinds = layout.capEdge ? pointKindsFor(mesh, AXIS_INDEX[s.axis]) : null;
      const overRim = (i: number) => Boolean(kinds && kinds[i] === 3 && layout.rims!.some((rim) => Math.abs(v[i * 3 + AXIS_INDEX[s.axis]] - rim.level) <= RIM_LEVEL));
      // Bark all round (a board, a box) keeps its edges smooth anyway: its furrows pulled an edge in past the points beside
      // it on the other face, which turned over in spikes there. Round a log its ends' rims slide along (see edgeRounding).
      const keepsEdges = s.keepEdges || (s.pattern === "bark" && s.projection === "allRound");
      // Bricks run round a box's corners (their sharp edges are not kept smooth), but where a wall meets a top or bottom
      // with bricks of its own, the joints of the two cannot meet: the rim pulled the wall's top course into wedges. That
      // rim stays smooth, as with keepEdges (a rim whose top or bottom stays smooth is smooth anyway).
      const brickRims = s.pattern === "bricks" && !keepsEdges ? (kinds ?? pointKindsFor(mesh, AXIS_INDEX[s.axis])) : null;
      const kept = (i: number) => (keepsEdges || (brickRims !== null && (brickRims[i] & 3) === 3)) && crease[i] === 1 && !(wrapped && wrapped[i]) && !overRim(i);
      // Squares and triangles from the bottom edge reach down onto the bed: its rim round their faces is not kept smooth
      // by the bottom, only by a sharp edge between two sides there (see bedRimPoints).
      const bed = fromBed ? bedRimPoints(mesh, s, layout) : null;
      const keptAt = (i: number) => (bed && bed[i] ? bed[i] === 2 && keepsEdges && !(wrapped && wrapped[i]) : kept(i));
      // Whether a point facing the axis lies on an inner wall (see innerWallFaces): as its input triangles facing the axis
      // say where they agree (a cup's inner wall), else seen from the point itself (where a wall across ends).
      let ofPoint: { start: Uint32Array; faces: Uint32Array } | null = null;
      const acrossPoint = (i: number, h1: number, h2: number) => {
        if (!ofPoint) {
          const I = mesh.indices;
          const start = new Uint32Array(n + 1);
          for (let k = 0; k < I.length; k += 1) start[I[k] + 1] += 1;
          for (let k = 0; k < n; k += 1) start[k + 1] += start[k];
          const faces = new Uint32Array(I.length);
          const fill = start.slice(0, n);
          for (let k = 0; k < I.length; k += 1) faces[fill[I[k]]++] = mesh.parents[Math.floor(k / 3)];
          ofPoint = { start, faces };
        }
        const inner = innerWallFaces(AXIS_INDEX[s.axis], layout.center);
        const fn = surfaceFaceNormals(base);
        let seen = 0;
        for (let k = ofPoint.start[i]; k < ofPoint.start[i + 1]; k += 1) {
          const t = ofPoint.faces[k];
          const n1 = fn[t * 3 + i1], n2 = fn[t * 3 + i2];
          if (Math.hypot(n1, n2) < 0.5) continue;
          // The sides of a hole in the wall look past the axis: the wall says where the point lies.
          if (!inner[t] && n1 * (v[i * 3 + i1] - layout.center[0]) + n2 * (v[i * 3 + i2] - layout.center[1]) >= -0.3 * Math.hypot(v[i * 3 + i1] - layout.center[0], v[i * 3 + i2] - layout.center[1])) continue;
          seen |= inner[t] ? 1 : 2;
          if (seen === 3) break;
        }
        return seen === 1 ? true : seen === 2 ? false : innerWall(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], h1, h2, i1, i2);
      };
      const w0 = new Uint8Array(n);
      for (let i = 0; i < n; i += 1) {
        const z = v[i * 3 + 2];
        let free = false;
        if (maskFree && maskFree(v[i * 3], v[i * 3 + 1], z)) free = true;
        else if (regionFree && regionFree[i]) free = true;
        else if (placed) free = false;
        else if (notChosen && notChosen[i] === 1 && !bed?.[i]) free = true;
        // Picked faces go before what stays smooth; with only faces another layer takes, the rest keeps the height band,
        // the smooth top and bottom and the walls (issue #1983).
        else if (chosen) free = keptAt(i);
        else if (keptAt(i)) free = true;
        else if (s.bottomFree > 0 && down[i] >= cosBottom && !bed?.[i]) free = true;
        else if (s.topFree > 0 && up[i] >= cosTop) free = true;
        else if ((s.zoneFrom > 0 && z < zFrom + onEnd) || (s.zoneTo < 100 && z > zTo - onEnd)) free = true;
        else if (!s.outside || !s.inside) {
          // A side wall (normal mostly across the axis): when it faces the axis, it is inside.
          const h1 = normals[i * 3 + i1], h2 = normals[i * 3 + i2];
          if (Math.hypot(h1, h2) >= 0.5) {
            const r1 = v[i * 3 + i1] - layout.center[0], r2 = v[i * 3 + i2] - layout.center[1];
            const rl = Math.hypot(r1, r2);
            // Facing the axis is not enough: the body has to stand across, as in a cup (see bodyAcross).
            const isInside = rl > 1e-9 && (h1 * r1 + h2 * r2) / rl < -0.3 && acrossPoint(i, h1, h2);
            if (isInside ? !s.inside : !s.outside) free = true;
          }
        }
        w0[i] = free ? 0 : 1;
      }
      // Round the axis with a flat top or bottom (cut as a straight face), the side ends at a border with a wall as well.
      const walled = endsInWall(s) || (Boolean(state.straightAxis) && s.projection === "cylinder");
      // Where the pattern ends at a border with a wall, its distance is needed even with no fade (see borderFade).
      const bordered = Boolean(state.straightAxis || walled) && !standsOut(s);
      const sloped = endsInSlope(s);
      const faded = fadeWeights(v, mesh.indices, adj, w0, bordered || sloped ? borderFade(s) : s.fade, s.margin, sloped && !slopedIn1213(s) ? longestIntoFade(v, mesh.indices, w0) : state.straightAxis || walled ? FADE_BEYOND : 0, endsUnderWall(s));
      if (sloped && faded.distance) for (let i = 0; i < n; i += 1) if (w0[i] === 1) faded.weights[i] = clamp((faded.distance[i] - s.margin) / borderFade(s), 0, 1);
      // Straight faces cut along their pattern: a border with a short wall instead of the fade (see BORDER_WALL) - unless
      // the pattern stands out, which runs out up to the edge. Grooves and knurling round the axis likewise (see endsInWall).
      const axisOf = state.straightAxis;
      if ((axisOf || walled) && faded.distance && !standsOut(s)) {
        const fade = borderFade(s);
        const reach = fade + s.margin;
        const wall = Math.min(BORDER_WALL, fade);
        const snap = endsUnderWall(s) ? Math.min(SURFACE_MIN_EDGE + 1e-6, wall / 7) : 0;
        // Per point the axis of a straight face it lies on (255: none).
        const axisAt = new Uint8Array(n).fill(255);
        const I = mesh.indices;
        for (let f = 0; axisOf && f < I.length / 3; f += 1) {
          const k = axisOf[mesh.parents[f]];
          if (k === 255) continue;
          axisAt[I[f * 3]] = k;
          axisAt[I[f * 3 + 1]] = k;
          axisAt[I[f * 3 + 2]] = k;
        }
        for (let i = 0; i < n; i += 1) {
          // Round the axis with a flat top or bottom, the side keeps its wall too (not only the flat faces).
          if ((axisOf && axisAt[i] === 255 && !walled) || w0[i] === 0) continue;
          const d = faded.distance[i];
          // A point the cut along the wall's foot or top took for one on it (see sliceByField) is on it: a hair inside, it
          // pulled the smooth strip beside it in.
          faded.weights[i] = d >= reach - snap ? 1 : wall > 0 && d > reach - wall + snap ? (d - (reach - wall)) / wall : 0;
        }
        // Bumps the border would cut stay off whole: a half bump at the frame looked like a mistake.
        if (axisOf && s.pattern === "bumps") {
          const radius = (layout.cell / 2) * s.width;
          const near = nearBorder(v, freeBorder(I, w0), reach + radius);
          const off = new Map<string, boolean>();
          for (let i = 0; i < n; i += 1) {
            const k = axisAt[i];
            if (k === 255 || faded.weights[i] === 0) continue;
            const ax = AXIS_INDEX[SURFACE_TEXTURE_AXES[k]];
            const [i1, i2] = acrossAxes(SURFACE_TEXTURE_AXES[k]);
            const p = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
            // Faces seen along the body's axis have the pattern turned (see faceTurn).
            const turned = k === AXIS_INDEX[s.axis];
            const [pu, pv] = turned ? turnOnFace(p[i1], p[i2], s, layout) : [p[i1], p[i2]];
            const site = bumpSite(pu, pv, layout.cell, s.bumpGrid);
            if (Math.hypot(pu - site.x, pv - site.y) >= radius) continue;
            // Opposite faces share their sites: the face's place along its axis tells them apart.
            const key = `${site.key}|${k}|${Math.round(p[ax] * 1000)}`;
            let drop = off.get(key);
            if (drop === undefined) {
              const middle = p.slice();
              [middle[i1], middle[i2]] = turned ? turnOnFace(site.x, site.y, s, layout, true) : [site.x, site.y];
              drop = near(middle);
              off.set(key, drop);
            }
            if (drop) faded.weights[i] = 0;
          }
        }
      }
      // Round an angular body's outline, a bump cut in right on a corner was folded round it into a heart, half on either
      // side: such bumps stay off whole, as at a border.
      if (s.pattern === "bumps" && !standsOut(s) && s.projection === "cylinder" && layout.outline?.corners.length) {
        const radius = (layout.cell / 2) * s.width;
        const turn = 2 * Math.PI * layout.radius;
        const ax = AXIS_INDEX[s.axis];
        const cornerU = layout.outline.corners.map((c) => aroundAngle(layout, c.at[0], c.at[1]) * layout.radius);
        for (let i = 0; i < n; i += 1) {
          if (faded.weights[i] === 0 || Math.abs(normals[i * 3 + ax]) > 0.8) continue;
          const u = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius, w = v[i * 3 + ax];
          const site = bumpSite(u, w, layout.cell, s.bumpGrid);
          if (Math.hypot(u - site.x, w - site.y) >= radius) continue;
          if (cornerU.some((at) => Math.abs(site.x - at - turn * Math.round((site.x - at) / turn)) < radius)) faded.weights[i] = 0;
        }
      }
      // Round the axis, a bump the border would cut (at the rim of a top kept smooth, at a band's edge) stays off whole
      // too, as on straight faces: cut off by the border's wall, a half hole along an angular body's rim looked like a
      // mistake (issue #955).
      if (s.pattern === "bumps" && s.projection === "cylinder") {
        const radius = (layout.cell / 2) * s.width;
        const turn = 2 * Math.PI * layout.radius;
        const ax = AXIS_INDEX[s.axis];
        // Per point in a bump the bump's place round the axis and up it, the same on both sides of the seam.
        const siteKey = (i: number) => {
          if (Math.abs(normals[i * 3 + ax]) > 0.8) return -1;
          const u = aroundAngle(layout, v[i * 3 + i1], v[i * 3 + i2]) * layout.radius, w = v[i * 3 + ax];
          const site = bumpSite(u, w, layout.cell, s.bumpGrid);
          if (Math.hypot(u - site.x, w - site.y) >= radius) return -1;
          const round = Math.max(1, Math.round((2 * turn) / layout.cell));
          const kx = ((Math.round((2 * site.x) / layout.cell) % round) + round) % round;
          return kx * 1e6 + Math.round((2 * site.y) / layout.cell) + 5e5;
        };
        const keys = new Float64Array(n);
        const cut = new Set<number>();
        for (let i = 0; i < n; i += 1) {
          keys[i] = siteKey(i);
          if (keys[i] >= 0 && faded.weights[i] < 1 - 1e-9) cut.add(keys[i]);
        }
        if (cut.size) for (let i = 0; i < n; i += 1) if (keys[i] >= 0 && cut.has(keys[i])) faded.weights[i] = 0;
      }
      return faded;
    };

    /** The pattern's values that do not come from the point alone: known from cutting, or smoothed over the mesh. */
    const valuesOf = (state: RefinedState) => {
      const fixedValue = state.fixed ?? null;
      // Bark cut along its levels comes with its values (see barkLevelCuts): smoothed over neighbours, they would leave the
      // cuts. Over the budget it was not cut and is smoothed as wood is.
      const barkCut = s.pattern === "bark" && fixedValue ? fixedValue : null;
      const passes = barkCut ? 0 : (SMOOTHED_PASSES[s.pattern] ?? 0);
      const coarse = passes > 0 && state.limited && state.edge > 1.5 * targetEdge(s);
      const blur = coarse ? LIMITED_BLUR * state.edge : s.pattern === "bark" ? BARK_BLUR * state.edge : s.pattern === "topographic" ? TOPO_BLUR * state.edge : 0;
      const smoothedValue = passes || blur > 0 ? smoothedValues(state, s, layout, passes, blur, barkCut) : null;
      const { vertices: v } = state.mesh, { directions } = state;
      const valueAt = (i: number) => {
        if (smoothedValue) return smoothedValue[i];
        const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
        const nx = directions[i * 3], ny = directions[i * 3 + 1], nz = directions[i * 3 + 2];
        const known = fixedValue && i < fixedValue.length ? fixedValue[i] : NaN;
        // Values known from cutting (cells, bumps) are the pattern's alone: a border round a rim goes over them.
        if (Number.isNaN(known)) return surfaceTextureValueAt(x, y, z, nx, ny, nz, s, layout);
        return layout.capEdge === "bead" ? beadOver(known, surfaceTextureBeadAt(x, y, z, [nx, ny, nz][AXIS_INDEX[s.axis]], s, layout)) : known;
      };
      return { blur: smoothedValue ? blur : 0, smoothed: smoothedValue !== null, valueAt };
    };

    let state = r;
    // Under the slope every point's value is known (see cutUnderSlopeAsLaid).
    let laid: { values: Float32Array; blur: number } | undefined;
    let faded = weightsFor(state);
    let weights = faded.weights;
    const firstWeights = weights;
    // The groove grid: triangles along it are up to a few mm long. Where the pattern fades out (rim, smooth faces), the
    // fade over such a long triangle would smear and look restless. There - only there - it is refined finely; on the
    // straight faces of an angular body cut along lines of equal distance to the edge.
    // A pattern standing out: its run-out, finer still (see RUN_OUT_STEPS).
    // Bark all round fades out at the edges it keeps (see weightsFor): over its grid's triangles there in teeth.
    // Hammered dents fade out along the edges they stop at as well (a box's top and bottom, its corners): over the
    // grid's triangles the fade ran out in a row of teeth there, so it is refined as finely as a run-out.
    if (r.crossMax > 0 || r.straightAxis || standsOut(s) || endsInWall(s) || (s.pattern === "bark" && s.projection === "allRound") || s.pattern === "hammered") {
      const weightKey = JSON.stringify([r.key, s.bottomFree, s.topFree, s.zoneFrom, s.zoneTo, s.keepEdges, s.edgeAngle, s.fade, s.direction, s.margin, s.outside, s.inside, layout.center, masksKey(s.masks), s.faces, s.region, s.exceptFaces, s.exceptRegions,
        // Cut where the pattern itself reaches the slope: whatever changes its shape cuts anew.
        s.easedRunOut, ...(!endsInSlope(s) && !endsUnderWall(s) ? [] : slopedIn1213(s) ? [s.pattern, s.spacing, s.width, s.profile, s.angle, s.faceTurn, s.capStyle, s.capEdge, s.knurlLines, s.axis]
          : [{ ...s, depth: endsUnderWall(s) ? s.depth : 0, masks: [], textOutline: [], imageOwn: s.imageOwn ? ownImageKey(s.imageOwn) : null }])]);
      const runOut = standsOut(s) || s.pattern === "hammered" ? Math.min(0.5, Math.max(s.fade, 0.25) / (endsInSlope(s) ? SLOPE_STEPS : RUN_OUT_STEPS)) : Math.min(0.5, Math.max(s.fade, 0.25) / 2);
      const cached = fadeCache?.key === weightKey ? fadeCache : null;
      state = cached?.state ?? refineTransitions(r, s, layout, weights, faded, Math.max(2 * r.crossMax, runOut), maxTriangles);
      if (cached?.slope) weights = cached.slope;
      else if (state !== r) {
        faded = weightsFor(state);
        weights = faded.weights;
      }
      laid = cached?.laid;
      if (!cached) {
        if ((endsInSlope(s) || endsUnderWall(s)) && faded.nearest) {
          if (slopedIn1213(s)) {
            const sloped = cutUnderSlope(state, s, layout, weights, faded.nearest, maxTriangles);
            [state, weights] = [sloped.state, sloped.slope];
          } else {
            if (s.pattern === "bricks") layout.brickJointsOff = brickJointsOff(state.mesh, weights, state.directions, s, layout);
            const { valueAt, blur, smoothed } = valuesOf(state);
            const facing = (x: number, y: number, z: number, [nx, ny, nz]: [number, number, number]) => circleValue(x, y, z, nx, ny, nz, s, layout, blur);
            // The points added for the slope lie on the triangles the pattern was cut into: their values too, as a stone
            // wall's (see carryStoneHeights). Asked anew on a joint's steep side they stood up in spikes.
            const known = r.mesh.vertices.length / 3;
            const laidBefore = state === r || smoothed || s.pattern === "stones" || (s.pattern === "roof" && r.fixed) ? null : valuesOf(r);
            const carried = laidBefore && carryHeights(r.mesh, known, (i, f) => {
              const p = r.mesh.vertices;
              return firstWeights[i] > 0 ? laidBefore.valueAt(i) : facing(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], triangleNormal(r.mesh.parents[f]));
            }, state.mesh, (i) => firstWeights[i] === 1);
            const laidAt = (weight: number, i: number) => (weight === 0 ? 0 : carried && i >= known && !Number.isNaN(carried[i]) ? carried[i] : valueAt(i));
            const sloped = cutUnderSlopeAsLaid(state, s, Float32Array.from(weights, laidAt), facing, weights, faded.nearest, maxTriangles);
            [state, weights, laid] = [sloped.state, sloped.slope, { values: sloped.values, blur }];
          }
          fadeCache = { key: weightKey, state, slope: weights, laid };
        } else fadeCache = { key: weightKey, state };
      }
    }

    const { mesh, directions, moves } = state;
    // Bricks: no stubs of head joints where a border cuts a course or a brick down to a sliver (see brickJointsOff).
    layout.brickJointsOff = s.pattern === "bricks" ? brickJointsOff(mesh, weights, directions, s, layout) : undefined;
    const v = mesh.vertices;
    const n = v.length / 3;
    const out = new Float64Array(v.length);
    // Cutting and merging can leave points no triangle uses: they do not count as textured.
    const used = new Uint8Array(n);
    for (let t = 0; t < mesh.indices.length; t += 1) used[mesh.indices[t]] = 1;
    let textured = 0;
    // Cracks with gold: how deep the notch is at each point; the points moved along `moves`.
    const gold = s.pattern === "cracks" && s.crackGold && s.direction === "inward" && Boolean(layout.crack?.count);
    const notch = gold ? new Float64Array(n) : null;
    // Text and an image once: the values come from the unrolled plane, not from a projection.
    const textValue = stuckOn(s) && state.text ? state.text.values : null;
    // An image once has landed where points of its box got it (its dark parts count too).
    const onceInside = imageOnce(s) && state.text ? (state.text.inside ?? null) : null;
    const { blur, smoothed, valueAt } = laid ? { blur: laid.blur, smoothed: false, valueAt: (i: number) => laid!.values[i] } : valuesOf(state);
    let lettered = 0;
    // Bark round a log with its ends: the end's rim slides in with the bark's furrows (see edgeRounding), or the furrows
    // pulled the rim in past the end's points beside it, and its triangles there turned over in spikes.
    const logRims = s.pattern === "bark" && Boolean(layout.inRims?.length);
    const roundCorner = (layout.outline && layout.outline.corners.length) || layout.capEdge || logRims ? edgeRounding(layout, s, pointKindsFor(mesh, AXIS_INDEX[s.axis]), directions) : null;
    const moveFor = (value: number) => (s.direction === "outward" ? s.depth * value : s.direction === "inward" ? -s.depth * value : s.depth * (value - 0.5));
    const sloped = endsInSlope(s) || endsUnderWall(s);
    const movedBy = (weight: number, value: number) => (sloped ? (s.direction === "inward" ? -s.depth : s.depth) * underSlope(value, weight, s) : weight * moveFor(value));
    // The move at a point on an edge, for the point now moved (its weight) and a face's normal: a text's values are not
    // known there - the point's own move stands in.
    let footW = 0;
    // Smoothed values (bark, wood) there as on a circle round the foot (see circleValue), unsmoothed over neighbours.
    const footDepth: SurfaceFootDepth = textValue ? () => NaN : (foot, normal) => movedBy(footW, circleValue(foot[0], foot[1], foot[2], normal[0], normal[1], normal[2], s, layout, blur));
    // Bricks, bark and wood on a sharp edge: each side moved as deep as its own pattern lies there, the point where they
    // meet. With one move for both (see creaseMoves), a joint on the top beside a brick on the side pulled the edge into
    // the top, and its brick faces down into fans; a log's rim took the bark's deep furrows for its end too, in spikes.
    // Squares and triangles too: a box's edge between a tile on one side and a gap on the other.
    // Half-timbering and stone walls too: a corner post or stone on one side, plaster or mortar on the other.
    const sides = s.pattern === "bricks" || s.pattern === "timber" || s.pattern === "stones" || tilePattern(s) || s.pattern === "bark" || s.pattern === "wood" ? creaseSides(base, mesh, s.edgeAngle) : null;
    // The bed's rim under squares and triangles from the bottom edge (see bedRimPoints): the side moves, the bottom stays
    // on the bed - moved along both faces' normals the point went below it, and the bed held it back where it was.
    const bed = fromBed ? bedRimPoints(mesh, s, layout) : null;
    // Bricks laid unevenly with the pattern as a part of its own (where the joints are the pattern, not the bricks): per point the share of its move that is the joint's,
    // not the brick's own sinking (see brickValue). The part is the joints alone; a brick lying deeper stays in the
    // body's colour (Discussion #2683: with every brick a little deeper, the part was a skin over the whole roof).
    const jointShare = s.patternPart && !gold && s.pattern === "bricks" && !bricksStand(s) && s.brickVary > 0 && !textValue && !smoothed ? new Float64Array(n).fill(1) : null;
    const evenBricks = jointShare ? { ...s, brickVary: 0 } : s;
    const inwardDepth = s.direction === "inward" ? s.depth : s.direction === "both" ? s.depth / 2 : 0;
    const smallest = Math.min(...base.size.filter((size) => size > 0));
    const checkWall = inwardDepth > 0 && 2 * inwardDepth <= smallest;
    const inwardMoved: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
      const nx = directions[i * 3], ny = directions[i * 3 + 1], nz = directions[i * 3 + 2];
      let d = 0;
      const wi = weights[i];
      if (wi > 0) {
        textured += used[i];
        const value = textValue ? textValue[i] : valueAt(i);
        if (textValue && (onceInside ? onceInside[i] : value > 0.5)) lettered += used[i];
        d = movedBy(wi, value);
        if (checkWall && used[i] && d <= -0.25 * inwardDepth) inwardMoved.push(i);
        if (notch) notch[i] = wi * s.depth * value;
        if (jointShare && value > 1e-9) jointShare[i] = clamp(surfaceTextureValueAt(x, y, z, nx, ny, nz, evenBricks, layout) / value, 0, 1);
      }
      if (roundCorner && d !== 0) {
        footW = wi;
        if (roundCorner(i, x, y, z, d, out, footDepth)) continue;
      }
      const meet = wi > 0 && sides?.get(i);
      const onBed = Boolean(bed && bed[i]);
      if (meet) {
        const m = creaseMeet(meet, Array.from({ length: meet.length / 3 }, (_, k) => (onBed && meet[k * 3 + 2] < -0.9 ? 0 : movedBy(wi, circleValue(x, y, z, meet[k * 3], meet[k * 3 + 1], meet[k * 3 + 2], s, layout, blur)))));
        if (m) {
          out[i * 3] = x + m[0];
          out[i * 3 + 1] = y + m[1];
          out[i * 3 + 2] = onBed ? z : z + m[2];
          continue;
        }
      }
      out[i * 3] = x + moves[i * 3] * d;
      out[i * 3 + 1] = y + moves[i * 3 + 1] * d;
      out[i * 3 + 2] = onBed ? z : z + moves[i * 3 + 2] * d;
    }
    // With the bottom kept smooth, nothing belongs below the bed (the slicer would cut it off, or the first layer stick
    // badly). With a patterned bottom it sinks on purpose, as does a text put on the bottom itself - and a picked face
    // pointing down (the bottom picked: a raised rope there was pressed flat again).
    const onBottom = placed && Boolean(layout.text && layout.text.point[2] <= base.min[2] + 1e-6);
    const picked = placed ? null : chosenFaces(s);
    let bottomPicked = false;
    if (picked) {
      const fn = surfaceFaceNormals(base);
      for (let f = 0; f < picked.length && !bottomPicked; f += 1) {
        if (!picked[f]) continue;
        bottomPicked = fn[f * 3 + 2] < -0.5;
      }
    }
    const keepOnBed = placed ? !onBottom : picked ? !bottomPicked : s.bottomFree > 0;
    const bedClamped = keepOnBed ? clampToBed(out, v, mesh.indices, base.min[2]) : 0;
    // Tiny edges (left over from fitting to the profile) are pulled together: slicers merge such close points themselves
    // and throw away the triangles without area - which tore edges open.
    let indices = mesh.indices;
    if (s.pattern === "tufted") indices = combTufts(v, out, indices);
    let capped = false;
    for (let round = 0; round < 3; round += 1) {
      for (let pass = 0; pass < 12; pass += 1) {
        const c = collapseShortEdges(out, indices, SURFACE_MIN_EDGE);
        indices = c.indices;
        if (c.merged === 0) break;
      }
      const fixed = fixCaps(out, indices);
      if (fixed === indices) break;
      indices = fixed;
      capped = true;
    }
    if (capped) indices = dropFins(indices);
    // The gold: a closed body on the bottom of the notch, its top `crackRecess` mm below the surface.
    const fillBody = notch ? crackFillBody(out, indices, notch, moves, s.crackRecess) : null;
    const fill = fillBody && fillBody.indices.length ? { vertices: screenToInsidePositions(fillBody.vertices), indices: fillBody.indices } : null;
    // The pattern as a part of its own: between the surface as it was and as it is now (the cracks' gold is theirs).
    const ownPart = s.patternPart && !gold && (s.direction === "outward" || s.direction === "inward");
    // Of tufting the buttons alone: they stand on the lowest the pattern goes, the cushions round them stay the body's.
    const seats = ownPart && buttonsApart(s) ? buttonSeats() : null;
    const partBody = seats ? patternPartBody(seats, out, indices, true) : ownPart ? patternPartBody(v, out, indices, s.direction === "outward", jointShare) : null;
    const under = seats && partBody?.indices.length ? { vertices: screenToInsidePositions(seats), indices: mergeFlatPoints(seats, indices).indices } : null;
    const part = partBody && partBody.indices.length ? { vertices: screenToInsidePositions(partBody.vertices), indices: partBody.indices } : null;
    // Flat pieces (faces kept smooth, the flats between bumps) need no fine grid: their inner points are merged away.
    indices = mergeFlatPoints(out, indices).indices;
    // The points merged away leave their neighbours' triangles lying anyhow (not where a part shares them point by point).
    if (s.pattern === "tufted" && !s.patternPart) indices = flipSmoother(v, out, indices);
    // A groove's flanks across a round body's facets are flat but for a hair. The body's own points stay: its roundness is theirs.
    // Not with the pattern as a part of its own: the two share their floor, point by point.
    if (mergesNearlyFlat(s) && !s.patternPart) indices = mergeNearlyFlat(out, indices, (i) => i < base.vertices.length / 3, Math.min(NEARLY_FLAT[s.detail], s.depth * NEARLY_FLAT_DEPTH)).indices;
    let tooDeep = 2 * inwardDepth > smallest;
    if (!tooDeep && inwardMoved.length) {
      const step = Math.max(1, Math.floor(inwardMoved.length / WALL_CHECK_SAMPLES));
      for (let k = 0; k < inwardMoved.length; k += step) {
        const i = inwardMoved[k];
        const thickness = wallAt(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], directions[i * 3], directions[i * 3 + 1], directions[i * 3 + 2]);
        if (inwardDepth >= thickness - SURFACE_MIN_WALL) {
          tooDeep = true;
          break;
        }
      }
    }
    // Squares and triangles keep their size round a body too; their gap is rounded instead (see stats.tiles).
    // Laid evenly the points come as a whole number over the body's surface: the spacing they have (see sitesFor).
    const spacing = s.projection === "even" && (layout.sites || layout.tuftBall) ? layout.cell : s.projection === "cylinder" && !tilePattern(s) ? (CELL_PATTERNS.includes(s.pattern) || s.pattern === "tufted" ? layout.cell : layout.period) : s.spacing;
    return {
      vertices: screenToInsidePositions(out),
      indices,
      stats: {
        triangles: indices.length / 3,
        limited: r.limited || state.limited,
        around: goesRound ? layout.around : null,
        spacing,
        spacingMin: goesRound && layout.around ? (spacing * layout.rMin) / layout.radius : null,
        spacingMax: goesRound && layout.around ? (spacing * layout.rMax) / layout.radius : null,
        nothing: textured === 0,
        tooDeep,
        bedClamped,
        removed: base.removed,
        cracks: layout.crack ? { lines: layout.crack.lines.length, length: layout.crack.length } : null,
        text: s.pattern === "text" ? { placed: lettered > 0, torn: state.text?.torn ?? 0 } : null,
        image: imageOnce(s) ? { placed: lettered > 0, torn: state.text?.torn ?? 0 } : null,
        bricks: s.pattern === "bricks" && layout.rows && layout.rowHeight ? { courses: layout.rows, height: layout.rowHeight } : null,
        tiles: tilePattern(s) && layout.tiles ? { size: layout.tiles.size, gap: layout.tiles.gap } : null,
        timber: s.pattern === "timber" && layout.timber ? timberStats(s, layout.timber) : null,
        projection: s.projection as Exclude<SurfaceTextureProjection, "auto">,
      },
      fill,
      part,
      under,
    };

    /** The points as they came out, those on a button down on the floor of the pattern. */
    function buttonSeats() {
      const seats = Float64Array.from(out);
      layout.tuftAsksButtons = true;
      for (let i = 0; i < n; i += 1) {
        if (!used[i] || weights[i] <= 0) continue;
        if (surfaceTextureValueAt(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], directions[i * 3], directions[i * 3 + 1], directions[i * 3 + 2], s, layout) < 0.5) continue;
        const d = movedBy(weights[i], s.direction === "inward" ? 1 : 0);
        for (let k = 0; k < 3; k += 1) seats[i * 3 + k] = v[i * 3 + k] + moves[i * 3 + k] * d;
      }
      layout.tuftAsksButtons = false;
      return seats;
    }
  }

  return { base, apply };
}

/**
 * How far into the body the part reaches where two of its pieces would only touch along an edge (see patternPartBody),
 * mm: below anything a print shows.
 */
const PART_TOUCH_SINK = 0.01;
/**
 * A point that moved by less than this, mm, stays where it was for the part: its two sides would lie on each other, a
 * slicer or a file would take them for one, and where a pattern runs out the part would end in a skin no print shows,
 * which the view draws flickering on the body (a long thin triangle from the rim of a side across the top).
 */
const PART_STILL = 0.01;

/**
 * The pattern as a part of its own (SurfaceTextureSettings.patternPart): the closed body between the points as they were
 * (`before`, on the body's surface) and where they are now (`after`), over the finished triangles. It is the gold's body
 * (see surfaceFillBody) filled right up to the surface: each point goes the way it moved and as far, so one side lies
 * exactly on the textured surface and the other on the surface as it was, and the points that did not move are shared
 * by both - the border, where the part ends on the body without a step. Raised, it goes from the body out to the
 * relief; cut in, from the notch's floor out to the surface as it was.
 *
 * Where an edge whose two ends did not move lies between two triangles that both have a point that did (a knurl's
 * valley, two joints meeting at a brick's corner), two pieces of the part would meet along it with nothing between
 * them - four faces on one edge, which a slicer or a boolean takes for a broken mesh. There the side towards the body
 * sinks PART_TOUCH_SINK into it at those two points, the part's outside staying where it is: the pieces are joined by
 * a thin web inside the body. Its flat pieces (the bottom of a raised pattern on a flat face, the floor of a joint) are
 * merged as the body's are.
 */
export function patternPartBody(before: ArrayLike<number>, after: ArrayLike<number>, indices: Uint32Array, raised: boolean, share: ArrayLike<number> | null = null) {
  const count = Math.min(before.length, after.length) / 3;
  // The side towards the body is `from`: the body's surface when raised, the notch's floor when cut in.
  const from = Array.from((raised ? before : after) as ArrayLike<number>).slice(0, count * 3);
  const to = Array.from((raised ? after : before) as ArrayLike<number>).slice(0, count * 3);
  // `share`, per point: how much of its move is the part's (bricks laid unevenly: the joint's, not the brick's own
  // sinking). The rest stays with the body: the part's far side comes that much short of the surface as it was.
  if (share) {
    for (let i = 0; i < count && i < share.length; i += 1) {
      for (let k = 0; k < 3; k += 1) to[i * 3 + k] = from[i * 3 + k] + (to[i * 3 + k] - from[i * 3 + k]) * share[i];
    }
  }
  // A point that moved by less than PART_STILL counts as one that did not: its two sides would be two points in one place.
  // So does one the texture moved the other way, into the body when raised (a corner it rounds): there the part would
  // be turned inside out; the body keeps its corner. Which way is out: the surface as it was, round the point.
  const outward = new Float64Array(count * 3);
  for (let t = 0; t < indices.length; t += 3) {
    const cross = faceCross(before, indices[t], indices[t + 1], indices[t + 2]);
    for (let k = 0; k < 3; k += 1) for (let c = 0; c < 3; c += 1) outward[indices[t + k] * 3 + c] += cross[c];
  }
  for (let i = 0; i < count; i += 1) {
    const dx = to[i * 3] - from[i * 3], dy = to[i * 3 + 1] - from[i * 3 + 1], dz = to[i * 3 + 2] - from[i * 3 + 2];
    if (Math.hypot(dx, dy, dz) < PART_STILL || dx * outward[i * 3] + dy * outward[i * 3 + 1] + dz * outward[i * 3 + 2] <= 0) for (let k = 0; k < 3; k += 1) to[i * 3 + k] = from[i * 3 + k];
  }
  const moved = (i: number) => to[i * 3] !== from[i * 3] || to[i * 3 + 1] !== from[i * 3 + 1] || to[i * 3 + 2] !== from[i * 3 + 2];
  const faces = Uint32Array.from(indices);
  const inPart = (t: number) => moved(faces[t * 3]) || moved(faces[t * 3 + 1]) || moved(faces[t * 3 + 2]);
  // The edges between two points that did not move, and the triangles of the part along them.
  const key = (a: number, b: number) => (a < b ? a * count + b : b * count + a);
  const along = new Map<number, number[]>();
  for (let t = 0; t < faces.length / 3; t += 1) {
    if (!inPart(t)) continue;
    for (let k = 0; k < 3; k += 1) {
      const p = faces[t * 3 + k], q = faces[t * 3 + ((k + 1) % 3)];
      if (!moved(p) && !moved(q)) along.set(key(p, q), [...(along.get(key(p, q)) ?? []), t]);
    }
  }
  // Round each point at such an edge, its triangles in the part come in fans (joined over edges from the point); the fan
  // with the edge sinks there, along its own normal. Another fan round the same point gets a point of its own, which
  // stays: sunk too, it would close its own side with walls on the same upright edge.
  const touching = new Map<number, Set<number>>();
  along.forEach((tris, edge) => {
    if (tris.length < 2) return;
    for (const point of [Math.floor(edge / count), edge % count]) touching.set(point, new Set([...(touching.get(point) ?? []), ...tris]));
  });
  const sunk = new Map<number, number[]>();
  if (touching.size) {
    const round = new Map<number, number[]>();
    for (let t = 0; t < faces.length / 3; t += 1) {
      if (!inPart(t)) continue;
      for (let k = 0; k < 3; k += 1) if (touching.has(faces[t * 3 + k])) round.set(faces[t * 3 + k], [...(round.get(faces[t * 3 + k]) ?? []), t]);
    }
    const copies: number[] = [];
    round.forEach((tris, point) => {
      // The fans: triangles sharing an edge from the point.
      const fan = new Map<number, number>(tris.map((t) => [t, t]));
      const find = (t: number): number => (fan.get(t) === t ? t : find(fan.get(t)!));
      const byEdge = new Map<number, number>();
      for (const t of tris) {
        for (let k = 0; k < 3; k += 1) {
          const other = faces[t * 3 + k];
          if (other === point) continue;
          const seen = byEdge.get(other);
          if (seen === undefined) byEdge.set(other, t);
          else fan.set(find(t), find(seen));
        }
      }
      const fans = new Map<number, number[]>();
      for (const t of tris) fans.set(find(t), [...(fans.get(find(t)) ?? []), t]);
      let kept = false;
      fans.forEach((members) => {
        const sinks = members.some((t) => touching.get(point)!.has(t));
        let at = point;
        if (kept || !sinks) {
          // A point of its own for this fan, where the point stands.
          at = count + copies.length / 3;
          copies.push(from[point * 3], from[point * 3 + 1], from[point * 3 + 2]);
          for (const t of members) for (let k = 0; k < 3; k += 1) if (faces[t * 3 + k] === point) faces[t * 3 + k] = at;
        }
        if (!sinks) return;
        kept = true;
        const normal = [0, 0, 0];
        for (const t of members) {
          const cross = faceCross(to, indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2]);
          for (let k = 0; k < 3; k += 1) normal[k] += cross[k];
        }
        const length = Math.hypot(normal[0], normal[1], normal[2]);
        if (length > 0) sunk.set(at, [0, 1, 2].map((k) => from[point * 3 + k] - (normal[k] / length) * PART_TOUCH_SINK));
      });
    });
    // One by one, not push(...copies): a large body has more points than a call can take (a worker's stack is small).
    for (let i = 0; i < copies.length; i += 1) {
      from.push(copies[i]);
      to.push(copies[i]);
    }
  }
  const n = from.length / 3;
  const way = new Float64Array(n * 3);
  const far = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const dx = to[i * 3] - from[i * 3], dy = to[i * 3 + 1] - from[i * 3 + 1], dz = to[i * 3 + 2] - from[i * 3 + 2];
    const length = Math.hypot(dx, dy, dz);
    far[i] = length;
    if (length > 0) {
      way[i * 3] = dx / length;
      way[i * 3 + 1] = dy / length;
      way[i * 3 + 2] = dz / length;
    }
  }
  const body = surfaceFillBody(from, faces, far, way, 0, sunk);
  const vertices = Float64Array.from(body.vertices);
  return { vertices, indices: mergeFlatPoints(vertices, body.indices).indices };
}

/** Texture a body once: its triangles (inside frame) in, the textured triangles out. */
export function applySurfaceTexture(positions: ArrayLike<number>, settings: unknown, options: SurfaceTextureOptions = {}) {
  return createSurfaceTextureSession(positions).apply(settings, options);
}

/** A result as a flat list of triangles (nine numbers each), as an imported mesh keeps it. */
export function surfaceTexturePositions(result: Pick<SurfaceTextureResult, "vertices" | "indices">) {
  const { vertices, indices } = result;
  // Written straight into the list that goes to the page: a plain list first cost a second copy of every corner.
  const out = new Float64Array(indices.length * 3);
  for (let t = 0; t < indices.length; t += 1) {
    const s = indices[t] * 3;
    out[t * 3] = vertices[s];
    out[t * 3 + 1] = vertices[s + 1];
    out[t * 3 + 2] = vertices[s + 2];
  }
  return out;
}
