import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { pictureFrameMesh } from "@/lib/pictureFrame/frameGeometry";
import { pictureFrameSettingsKey, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

/**
 * The picture frame as a shape of the editor (Discussion #2448). The frame lies on its back: the sight opening in the
 * ground plane, x across, the picture's top towards -z (away from the viewer seen from the front), the face up in y.
 * Its box is the frame's own size, which its settings give; a box drawn larger or smaller stretches it, and a change of
 * a setting builds it anew and fits the box to it (pictureFrameSettingsPatch in pictureFrameEdit.ts).
 */

type Sized = { width?: number; depth?: number; height: number; size?: number };
type FrameFields = { pictureFrame?: PictureFrameSettings };

const BUILD_CACHE_SIZE = 12;
const buildCache = new Map<string, { triangles: Float32Array; size: { width: number; depth: number; height: number } }>();

/**
 * The frame at its own size in the editor's frame: its triangles, nine numbers each, centred in x and z and standing on
 * y = 0, and the size of the box round them. The size is measured on the body, not taken from the settings: a chamfered
 * edge or a profile that never quite reaches its top leaves the body a little lower than the moulding's height.
 */
function naturalBuild(settings?: PictureFrameSettings | null) {
  const key = pictureFrameSettingsKey(settings);
  const cached = buildCache.get(key);
  if (cached) return cached;
  const { positions, indices } = pictureFrameMesh(settings);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxH = 0;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]);
    maxX = Math.max(maxX, positions[i]);
    minY = Math.min(minY, positions[i + 1]);
    maxY = Math.max(maxY, positions[i + 1]);
    maxH = Math.max(maxH, positions[i + 2]);
  }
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
  const build = { triangles, size: { width: Math.max(0.01, maxX - minX), depth: Math.max(0.01, maxY - minY), height: Math.max(0.01, maxH) } };
  buildCache.set(key, build);
  while (buildCache.size > BUILD_CACHE_SIZE) buildCache.delete(buildCache.keys().next().value!);
  return build;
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

/** The frame as the view draws it, and the mesh the editor's other tools take (editorMeshCore). */
export function createPictureFrameGeometry(shape: FrameFields & Sized): THREE.BufferGeometry {
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(pictureFrameTriangles(shape), 3));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
