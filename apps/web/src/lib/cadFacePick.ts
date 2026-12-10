import type { ResolvedAppTheme } from "@/lib/appTheme";

/**
 * Picking whole CAD faces for the Delete face tool (#451): every triangle of
 * the prepared body's tessellation knows the face it came from, so a click on
 * a triangle picks the face, and a curved face lights up as one piece.
 */

/** What the viewport needs to pick faces: the prepared body's tessellation in the scene, the face of each triangle, and the faces picked so far. */
export type CadFacePick = {
  shapeId: string;
  positions: Float32Array;
  indices: Uint32Array;
  triangleFaces: Int32Array;
  selectedFaceIds: number[];
  /** The body's own colour, so the picked faces can be lit in a colour that stands out from it (Discussion #1705). */
  bodyColor?: string;
};

/**
 * The colour picked faces are lit in. It is the editor's blue, unless the body
 * itself is blue or cyan - an imported body is #0098c7 by default - because then
 * the picked faces would hardly show on it (Discussion #1705). Such a body gets
 * a warm orange instead, laid on more strongly, as a see-through orange over blue
 * turns muddy. A grey or nearly white body keeps the blue. The opacities are
 * for the picked faces and for the face under the pointer.
 */
export function cadFaceHighlightColor(bodyColor: string | null | undefined, theme: ResolvedAppTheme) {
  const blue = { color: theme === "dark" ? "#69d9ff" : "#079bc6", picked: 0.55, hover: 0.3 };
  const orange = { color: theme === "dark" ? "#ffb02e" : "#f06a00", picked: 0.85, hover: 0.5 };
  const match = /^#?([0-9a-f]{6})$/i.exec(bodyColor?.trim().slice(0, 7) ?? "") ?? /^#?([0-9a-f]{3})$/i.exec(bodyColor?.trim() ?? "");
  if (!match) return blue;
  const hex = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join("") : match[1];
  const [red, green, blueChannel] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(red, green, blueChannel);
  const min = Math.min(red, green, blueChannel);
  // Too grey (or too dark) to have a hue of its own: the blue shows well on it.
  if (max - min < 0.15 || max < 0.2) return blue;
  const hue = max === red ? 60 * (((green - blueChannel) / (max - min)) % 6) : max === green ? 60 * ((blueChannel - red) / (max - min) + 2) : 60 * ((red - green) / (max - min) + 4);
  const degrees = (hue + 360) % 360;
  return degrees >= 165 && degrees <= 255 ? orange : blue;
}

/**
 * The face id (its place in the body's face list) of every triangle. The
 * kernel's face groups are [start, count, faceHash] triples, start and count
 * in index entries (three per triangle), not in the face list's order; a face
 * is found by its hash. Faces that share a hash are taken in list order, the
 * group's own place first. A triangle of no known face gets -1.
 */
export function cadTriangleFaces(groups: ArrayLike<number>, faceHashes: number[], triangleCount: number) {
  const triangleFaces = new Int32Array(triangleCount).fill(-1);
  const taken = new Set<number>();
  // The faces of each hash in list order, with a cursor past the taken ones: the same face as a search of the whole
  // list from its start, without that search for every group (quadratic when the kernel's order differs; Antigravity
  // round 33).
  const byHash = new Map<number, { ids: number[]; next: number }>();
  faceHashes.forEach((hash, id) => {
    const entry = byHash.get(hash);
    if (entry) entry.ids.push(id);
    else byHash.set(hash, { ids: [id], next: 0 });
  });
  const firstFree = (hash: number) => {
    const entry = byHash.get(hash);
    if (!entry) return -1;
    while (entry.next < entry.ids.length && taken.has(entry.ids[entry.next])) entry.next += 1;
    return entry.next < entry.ids.length ? entry.ids[entry.next] : -1;
  };
  for (let group = 0; group * 3 < groups.length; group += 1) {
    const start = groups[group * 3];
    const count = groups[group * 3 + 1];
    const hash = groups[group * 3 + 2];
    const face = faceHashes[group] === hash && !taken.has(group)
      ? group
      : firstFree(hash);
    if (face < 0) continue;
    taken.add(face);
    const first = Math.floor(start / 3);
    const end = Math.min(triangleCount, first + Math.floor(count / 3));
    triangleFaces.fill(face, first, end);
  }
  return triangleFaces;
}

/** The corners of every triangle of the given faces, three per triangle, for an unindexed highlight mesh. */
export function cadFaceHighlightPositions(positions: ArrayLike<number>, indices: ArrayLike<number>, triangleFaces: ArrayLike<number>, faceIds: number[]) {
  const wanted = new Set(faceIds);
  const triangles: number[] = [];
  for (let triangle = 0; triangle < triangleFaces.length; triangle += 1) {
    if (wanted.has(triangleFaces[triangle])) triangles.push(triangle);
  }
  const corners = new Float32Array(triangles.length * 9);
  triangles.forEach((triangle, slot) => {
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = indices[triangle * 3 + corner];
      const at = slot * 9 + corner * 3;
      corners[at] = positions[vertex * 3];
      corners[at + 1] = positions[vertex * 3 + 1];
      corners[at + 2] = positions[vertex * 3 + 2];
    }
  });
  return corners;
}
