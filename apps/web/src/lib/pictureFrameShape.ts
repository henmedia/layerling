import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { freeManifold, loadedManifoldRuntime, manifoldRevision, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { pictureFrameMesh } from "@/lib/pictureFrame/frameGeometry";
import { pictureFrameHangerLayout, PICTURE_FRAME_KEYHOLE, type PictureFrameKeyhole } from "@/lib/pictureFrame/frameHangers";
import { pictureFrameTurnAlong, pictureFrameTurnBar, pictureFrameTurnBox, pictureFrameTurnLayout, pictureFrameTurnStops, PICTURE_FRAME_TURN } from "@/lib/pictureFrame/frameHolders";
import { pictureFrameSettingsKey, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { pictureFrameKnuckleOutline, pictureFramePair } from "@/lib/pictureFrame/framePair";

/**
 * The picture frame as a shape of the editor (Discussion #2448). The frame lies on its back: the sight opening in the
 * ground plane, x across, the picture's top towards -z (away from the viewer seen from the front), the face up in y.
 * Its box is the frame's own size, which its settings give; a box drawn larger or smaller stretches it, and a change of
 * a setting builds it anew and fits the box to it (pictureFrameSettingsPatch in pictureFrameEdit.ts).
 *
 * Keyhole hangers (Discussion #2690) are cut into the back with the mesh kernel (Manifold). Until it has loaded the
 * frame is drawn without them and drawn again once it is there (pictureFrameKernelRevision counts for the caches).
 * So are the pockets of the turn buttons that hold the backing (Discussion #2883), and the buttons themselves are joined
 * in as bodies of their own, lying in their pockets as they print. A frame for two pictures (framePair.ts) is put together
 * from the frame of one by the same kernel; until it has loaded, the two frames are drawn whole beside each other.
 */

type Sized = { width?: number; depth?: number; height: number; size?: number };
type FrameFields = { pictureFrame?: PictureFrameSettings };

const BUILD_CACHE_SIZE = 12;
const BUILD_CACHE_BYTES = 96 * 1024 * 1024;
const buildCache = new Map<string, { triangles: Float32Array; size: { width: number; depth: number; height: number }; centre: { x: number; y: number } }>();

export function clearPictureFrameCache() {
  buildCache.clear();
}
registerSessionCacheCleanup(clearPictureFrameCache);

/**
 * The frame at its own size in the editor's frame: its triangles, nine numbers each, centred in x and z and standing on
 * y = 0, and the size of the box round them. The size is measured on the body, not taken from the settings: a chamfered
 * edge or a profile that never quite reaches its top leaves the body a little lower than the moulding's height.
 */
function naturalBuild(settings?: PictureFrameSettings | null) {
  const key = `${pictureFrameSettingsKey(settings)}|kernel:${pictureFrameKernelRevision(settings)}`;
  // Also when it is kept as it is drawn before the kernel is there: who asks for it whole is told by that (madeWhole).
  if (pictureFrameNeedsKernel(settings) && !loadedManifoldRuntime()) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the frame stays as it is.
    }
  }
  const cached = buildCache.get(key);
  if (cached) {
    buildCache.delete(key);
    buildCache.set(key, cached);
    return cached;
  }
  const { positions, indices } = withHangers(settings);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxH = 0;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    maxY = Math.max(maxY, positions[i + 1]);
    maxH = Math.max(maxH, positions[i + 2]);
  }
  // The knuckles of a hinge that closes flat stand out above the face. Drawn without them, before the kernel has loaded,
  // the frame has the finished one's box already.
  const { hinge } = pictureFramePair(settings);
  if (hinge) maxH = Math.max(maxH, hinge.axis + hinge.radius);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const triangles = new Float32Array(indices.length * 3);
  for (let k = 0; k < indices.length; k += 1) {
    const p = indices[k] * 3;
    // (x, y, height) of the generator to (x, height, -y): a turn, so the triangles keep facing out.
    triangles[k * 3] = positions[p] - cx;
    triangles[k * 3 + 1] = positions[p + 2];
    triangles[k * 3 + 2] = -(positions[p + 1] - cy);
  }
  const build = { triangles, size: { width: Math.max(0.01, maxX - minX), depth: Math.max(0.01, maxY - minY), height: Math.max(0.01, maxH) }, centre: { x: cx, y: cy } };
  buildCache.set(key, build);
  trimByteLru(buildCache, BUILD_CACHE_SIZE, BUILD_CACHE_BYTES, (entry) => entry.triangles.byteLength);
  return build;
}

/**
 * Whether the frame's drawing depends on the mesh kernel having loaded: 1 once it is there and the frame has hangers
 * to cut, turn buttons or two pictures, else 0. For cache keys, so a frame drawn without them is drawn again with them.
 */
export function pictureFrameKernelRevision(settings?: PictureFrameSettings | null) {
  return pictureFrameNeedsKernel(settings) ? manifoldRevision() : 0;
}

function pictureFrameNeedsKernel(settings?: PictureFrameSettings | null) {
  return pictureFramePair(settings).kind !== "one" || pictureFrameHangerLayout(settings).keyholes.length > 0 || pictureFrameTurnLayout(settings).buttons.length > 0;
}

/** A closed outline of a slot `width` wide whose two round ends lie `length` apart straight up from (x, y). */
function stadium(x: number, y: number, width: number, length: number): [number, number][] {
  const r = width / 2;
  const steps = 16;
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = Math.PI + (Math.PI * i) / steps;
    points.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const a = (Math.PI * i) / steps;
    points.push([x + r * Math.cos(a), y + length + r * Math.sin(a)]);
  }
  return points;
}

/**
 * Two frames for two pictures as they are drawn before the kernel has loaded: whole, side by side, in one list, the right
 * one mirrored as in the finished frame. Their box is the finished frame's.
 */
function besideEachOther(mesh: { positions: Float32Array; indices: Uint32Array }, shift: number) {
  const points = mesh.positions.length;
  const positions = new Float32Array(2 * points);
  for (let i = 0; i < points; i += 1) {
    positions[i] = mesh.positions[i] - (i % 3 ? 0 : shift);
    positions[points + i] = i % 3 ? mesh.positions[i] : shift - mesh.positions[i];
  }
  const indices = new Uint32Array(2 * mesh.indices.length);
  indices.set(mesh.indices);
  // Mirrored triangles are wound the other way round, so they still face outwards.
  for (let i = 0; i < mesh.indices.length; i += 3) {
    indices.set([mesh.indices[i], mesh.indices[i + 2], mesh.indices[i + 1]].map((point) => point + points / 3), mesh.indices.length + i);
  }
  return { positions, indices };
}

/**
 * The frame's mesh, put together for two pictures, with its keyhole slots and its turn buttons' pockets cut into the back
 * and the turn buttons in them, in the generator's frame. With none of these, before the kernel has loaded, or if the
 * kernel fails, it is the plain mesh.
 */
function withHangers(settings?: PictureFrameSettings | null): { positions: Float32Array; indices: Uint32Array } {
  const single = pictureFrameMesh(settings);
  const pair = pictureFramePair(settings);
  const { keyholes } = pictureFrameHangerLayout(settings);
  const turn = pictureFrameTurnLayout(settings);
  if (pair.kind === "one" && !keyholes.length && !turn.buttons.length) return single;
  const runtime = loadedManifoldRuntime();
  if (!runtime) {
    requestManifoldRuntime();
    return pair.kind === "one" ? single : besideEachOther(single, pair.shift);
  }
  const made: Array<{ delete?: () => void }> = [];
  const keep = <T extends { delete?: () => void }>(value: T) => (made.push(value), value);
  // A prism of the outline from z0 to z1.
  const prism = (outline: [number, number][], z0: number, z1: number) => keep(keep(keep(new runtime.CrossSection([outline])).extrude(z1 - z0)).translate([0, 0, z0]));
  const cutters = (hole: PictureFrameKeyhole) => {
    const { head, shank } = PICTURE_FRAME_KEYHOLE;
    // Through the lip: the round hole for the head and the narrow slot above it; behind it the chamber the head slides
    // along. They overlap a little, and start below the back, so no face of a cut lies exactly on another.
    return [
      prism(stadium(hole.x, hole.y, head, 0), -1, hole.lip + 0.01),
      prism(stadium(hole.x, hole.y, shank, hole.travel), -1, hole.lip + 0.01),
      prism(stadium(hole.x, hole.y, head, hole.travel), hole.lip, hole.lip + hole.chamber),
    ];
  };
  const sides = 48;
  const h = turn.heights;
  const k = PICTURE_FRAME_TURN;
  try {
    const source = new runtime.Mesh({ numProp: 3, vertProperties: single.positions, triVerts: single.indices });
    source.merge();
    let body = keep(new runtime.Manifold(source));
    if (pair.kind !== "one") {
      let left = keep(body.translate([-pair.shift, 0, 0]));
      if (pair.kind === "joined") left = keep(left.trimByPlane([-1, 0, 0], 0));
      let right = keep(left.mirror([1, 0, 0]));
      if (pair.hinge) {
        const { hinge } = pair;
        // The outline's (x, height) runs along the axis: a quarter turn lays the extrusion along y, from `from` to `to`.
        const along = (outline: [number, number][], from: number, to: number) =>
          keep(keep(keep(keep(new runtime.CrossSection([outline])).extrude(to - from)).rotate([90, 0, 0])).translate([0, to, 0]));
        const round = (radius: number) => Array.from({ length: 32 }, (_, i): [number, number] => {
          const a = (2 * Math.PI * (i + 0.5)) / 32;
          return [radius * Math.cos(a), hinge.axis + radius * Math.sin(a)];
        });
        const outline = pictureFrameKnuckleOutline(hinge).points;
        const mirrored = outline.map(([x, z]): [number, number] => [-x, z]).reverse();
        for (const side of ["left", "right"] as const) {
          const own = hinge.knuckles.filter((knuckle) => knuckle.side === side);
          const knuckles = own.map(({ from, to }) => along(side === "right" ? outline : mirrored, from, to));
          const bores = own.map(({ from, to }) => along(round(side === "right" ? hinge.loose : hinge.tight), from - 1, to + 1));
          const frame = side === "right" ? right : left;
          const whole = keep(keep(runtime.Manifold.union([frame, ...knuckles])).subtract(keep(runtime.Manifold.union(bores))));
          if (side === "right") right = whole;
          else left = whole;
        }
      }
      // The halves meet on one plane with the same points on both sides, the hinged frames keep apart.
      body = keep(pair.kind === "joined" ? left.add(right) : runtime.Manifold.compose([left, right]));
    }
    for (const hole of keyholes) for (const cutter of cutters(hole)) body = keep(body.subtract(cutter));
    if (turn.buttons.length) {
      // One revolved pocket+neck+chamber cavity per unique bar half, combined with each button's 4 grooves,
      // then subtracted from the frame in a single batch instead of 7 sequential full-frame booleans per button.
      const revolveAtOrigin = (profile: [number, number][]) => keep(keep(new runtime.CrossSection([profile])).revolve(sides));
      const cavitiesByHalf = new Map<number, ReturnType<typeof revolveAtOrigin>>();
      const cavityFor = (half: number) => {
        let base = cavitiesByHalf.get(half);
        if (!base) {
          const pocket = half + k.pocketPlay;
          base = revolveAtOrigin([
            [0, -1],
            [pocket, -1],
            [pocket, h.ceiling],
            [h.hole, h.ceiling],
            [h.hole, h.neckTop],
            [h.chamberRadius, h.chamberTop],
            [0, h.chamberTop],
          ]);
          cavitiesByHalf.set(half, base);
        }
        return base;
      };
      const buttonCutters = turn.buttons.map((button) => {
        const { x, y } = button;
        const cavity = keep(cavityFor(button.half).translate([x, y, 0]));
        const grooves = pictureFrameTurnStops(button).map(([dx, dy]) =>
          prism(pictureFrameTurnBox(x + dx * h.detent, y + dy * h.detent, dx, dy, k.bumpLength + 2 * k.play, k.bumpWidth + 2 * k.play), h.ceiling - 0.01, h.grooveTop),
        );
        return keep(runtime.Manifold.union([cavity, ...grooves]));
      });
      // Pockets keep >= k.wall apart (frameHolders.ts), so the per-button cutters are mutually disjoint.
      const allCutters = buttonCutters.length === 1 ? buttonCutters[0] : keep(runtime.Manifold.compose(buttonCutters));
      body = keep(body.subtract(allCutters));
      const r1 = k.pin + (h.headTop - h.headStart);
      const basePin = revolveAtOrigin([
        [0, h.barTop - 0.01],
        [k.pin, h.barTop - 0.01],
        [k.pin, h.headStart],
        [r1, h.headTop],
        [0, h.headTop],
      ]);
      const parts = turn.buttons.map((button) => {
        const { x, y } = button;
        const [tx, ty] = pictureFrameTurnAlong(button);
        // The bar on the bed along the wall, its pin and head, and the bump on its top pointing along it.
        const bar = prism(pictureFrameTurnBar(x, y, tx, ty, button.half, k.width), 0, h.barTop);
        const pin = keep(basePin.translate([x, y, 0]));
        const bump = prism(pictureFrameTurnBox(x + tx * h.detent, y + ty * h.detent, tx, ty, k.bumpLength, k.bumpWidth), h.barTop - 0.01, h.bumpTop);
        return keep(runtime.Manifold.union([bar, pin, bump]));
      });
      // Each button clears the frame by >= TURN_PLAY and every other button by >= k.wall, so compose is exact.
      body = keep(runtime.Manifold.compose([body, ...parts]));
    }
    const out = body.getMesh();
    const positions = new Float32Array(out.numVert * 3);
    for (let vertex = 0; vertex < out.numVert; vertex += 1) {
      for (let axis = 0; axis < 3; axis += 1) positions[vertex * 3 + axis] = out.vertProperties[vertex * out.numProp + axis];
    }
    return { positions, indices: Uint32Array.from(out.triVerts) };
  } catch (error) {
    // Told, not thrown: who only asks for the frame's size has it all the same, and who keeps the body is told by madeWhole.
    noteManifoldFault(error);
    return pair.kind === "one" ? single : besideEachOther(single, pair.shift);
  } finally {
    for (const value of made) freeManifold(value);
  }
}

/** The frame's own size in the editor's frame: the outside width (x), the outside height of the picture's side (z), the body's height (y). */
export function pictureFrameNaturalSize(settings?: PictureFrameSettings | null) {
  return { ...naturalBuild(settings).size };
}

/** The frame's triangles at the size of its box, nine numbers each. */
export function pictureFrameTriangles(shape: FrameFields & Sized): Float32Array {
  const { triangles: source, size: natural } = naturalBuild(shape.pictureFrame);
  const ratio = (value: number | undefined, own: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value / own : 1);
  const sx = ratio(shape.width ?? shape.size, natural.width);
  const sy = ratio(shape.height, natural.height);
  const sz = ratio(shape.depth ?? shape.size, natural.depth);
  if (Math.abs(sx - 1) < 1e-9 && Math.abs(sy - 1) < 1e-9 && Math.abs(sz - 1) < 1e-9) return source;
  const out = new Float32Array(source.length);
  for (let i = 0; i < source.length; i += 3) {
    out[i] = source[i] * sx;
    out[i + 1] = source[i + 1] * sy;
    out[i + 2] = source[i + 2] * sz;
  }
  return out;
}

/**
 * The boxes round the frame's keyhole slots in the shape's own frame (before it is placed and turned), at the size of its
 * box: x across, y up from the back, z with the picture's top towards -z, as pictureFrameTriangles draws them. Each
 * holds the round hole, the slot above it and the chamber behind the lip, down to the back. Empty without hangers.
 */
export function pictureFrameKeyholeBoxes(shape: FrameFields & Sized): Array<{ min: [number, number, number]; max: [number, number, number] }> {
  const { keyholes } = pictureFrameHangerLayout(shape.pictureFrame);
  if (!keyholes.length) return [];
  const { size: natural, centre } = naturalBuild(shape.pictureFrame);
  const ratio = (value: number | undefined, own: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value / own : 1);
  const sx = ratio(shape.width ?? shape.size, natural.width);
  const sy = ratio(shape.height, natural.height);
  const sz = ratio(shape.depth ?? shape.size, natural.depth);
  const r = PICTURE_FRAME_KEYHOLE.head / 2;
  return keyholes.map((hole) => {
    // The generator's (x, y, height) to the editor's (x, height, -y), as naturalBuild turns the triangles.
    const xs = [(hole.x - r - centre.x) * sx, (hole.x + r - centre.x) * sx];
    const zs = [-(hole.y + hole.travel + r - centre.y) * sz, -(hole.y - r - centre.y) * sz];
    return { min: [Math.min(...xs), 0, Math.min(...zs)], max: [Math.max(...xs), (hole.lip + hole.chamber) * sy, Math.max(...zs)] };
  });
}

/**
 * The boxes round the frame's turn buttons' pockets and chambers in the shape's own frame, at the size of its box,
 * as pictureFrameTriangles draws them. Empty without turn buttons.
 */
export function pictureFrameTurnBoxes(shape: FrameFields & Sized): Array<{ min: [number, number, number]; max: [number, number, number] }> {
  const { buttons, heights } = pictureFrameTurnLayout(shape.pictureFrame);
  if (!buttons.length) return [];
  const { size: natural, centre } = naturalBuild(shape.pictureFrame);
  const ratio = (value: number | undefined, own: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value / own : 1);
  const sx = ratio(shape.width ?? shape.size, natural.width);
  const sy = ratio(shape.height, natural.height);
  const sz = ratio(shape.depth ?? shape.size, natural.depth);
  return buttons.map((button) => {
    const r = button.half + PICTURE_FRAME_TURN.pocketPlay;
    const xs = [(button.x - r - centre.x) * sx, (button.x + r - centre.x) * sx];
    const zs = [-(button.y + r - centre.y) * sz, -(button.y - r - centre.y) * sz];
    return { min: [Math.min(...xs), 0, Math.min(...zs)], max: [Math.max(...xs), heights.chamberTop * sy, Math.max(...zs)] };
  });
}

/**
 * The boxes round the knuckles of the hinge between two pictures, in the shape's own frame and at the size of its box, as
 * pictureFrameTriangles draws them. Empty without a hinge.
 */
export function pictureFrameHingeBoxes(shape: FrameFields & Sized): Array<{ min: [number, number, number]; max: [number, number, number] }> {
  const { hinge } = pictureFramePair(shape.pictureFrame);
  if (!hinge) return [];
  const { size: natural, centre } = naturalBuild(shape.pictureFrame);
  const ratio = (value: number | undefined, own: number) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value / own : 1);
  const sx = ratio(shape.width ?? shape.size, natural.width);
  const sy = ratio(shape.height, natural.height);
  const sz = ratio(shape.depth ?? shape.size, natural.depth);
  return hinge.pins.map(({ from, to }) => ({
    min: [-hinge.reach * sx, 0, -(to - centre.y) * sz],
    max: [hinge.reach * sx, (hinge.axis + hinge.radius) * sy, -(from - centre.y) * sz],
  }));
}

/** The frame as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createPictureFrameGeometry(shape: FrameFields & Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(pictureFrameTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
