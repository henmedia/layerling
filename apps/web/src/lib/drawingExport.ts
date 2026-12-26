import * as THREE from "three";
import { drawingInfoText, type DrawingInfo, type DrawingPrintPaper } from "@/lib/drawingInfo";
import { GridWelder } from "@/lib/gridWeld";
import { drawingRotation, isClosedOrientedMesh, projectDrawingMeshes, type DrawingLine, type DrawingMesh, type DrawingPoint, type DrawingPoint3, type DrawingProjection } from "@/lib/drawingProjection";
import { dimensionRoom, drawingDimensionPrimitives, HALF_WIDTH_KANA, resolveDrawingDimensions, sheetTextWidth, WIDE_SHEET_LETTER, type ResolvedDrawingDimension } from "@/lib/drawingDimensions";
import { isolated, outlinedLinesForPdf, type DrawingTextOutliner, type TextOutline, withoutAccents } from "@/lib/drawingTextOutlines";

export type DrawingHole = { center: DrawingPoint; diameter: number };
type Stroke = { kind: "line"; a: DrawingPoint; b: DrawingPoint; width: number; dash?: number[] };
type Label = { kind: "text"; at: DrawingPoint; text: string; size: number; anchor?: "middle" };
type Primitive = Stroke | Label;
/**
 * `id` is the letter of the view in the bore table (F, T, R); `name` is what the sheet calls it. `dimensions` are the
 * ones picked by hand that still fit the view (drawingDimensions.ts), `room` how far they reach past its overall size.
 */
export type DrawingView = {
  id: "F" | "T" | "R"; name: string; projection: DrawingProjection; holes: DrawingHole[];
  dimensions?: ResolvedDrawingDimension[]; room?: { left: number; right: number; top: number; bottom: number };
};
/** One sheet: its size in mm and what is drawn on it. */
export type DrawingSheet = {
  width: number; height: number; primitives: Primitive[];
  /** "ISO A3" and the like, or null when the sheet had to grow past A0. */
  paper: string | null;
};
/**
 * The drawing on one sheet, all three views (the SVG), and `pages`, the sheets the PDF is printed
 * on: that same sheet, or pages of the printer's paper with the views split over them when the one sheet is bigger.
 * Lines the PDF's fonts cannot write are in `outlines`, by their text (drawingTextOutlines.ts); where nothing can
 * outline them, the pages are in English (drawingLabelsForPdf).
 */
export type GeneratedDrawing = DrawingSheet & {
  title: string; views: DrawingView[]; pages: DrawingSheet[];
  /** The dimensions picked by hand that are drawn, and how many were left out because they no longer fit the part. */
  dimensions: ResolvedDrawingDimension[]; droppedDimensions: number;
  outlines?: ReadonlyMap<string, TextOutline>;
};

/** The words on the sheet. English is the default; the editor hands in the interface language's own. */
export type DrawingLabels = {
  front: string; top: string; right: string;
  bores: string; id: string; view: string; diameter: string;
  firstAngle: string; customSheet: string; revision: string; drawnBy: string;
  scale: string; units: string; sheet: string; notes: string; notesLines: string[];
};
export const DRAWING_LABELS_EN: DrawingLabels = {
  front: "Front", top: "Top", right: "Right side",
  bores: "CIRCULAR BORES — positions from each view's lower-left corner (mm)",
  id: "ID", view: "View", diameter: "Diameter",
  firstAngle: "FIRST ANGLE", customSheet: "CUSTOM SHEET", revision: "DRAWING / REVISION", drawnBy: "DRAWN BY / DATE",
  scale: "SCALE", units: "DIMENSIONS IN", sheet: "SHEET", notes: "NOTES",
  notesLines: ["Print at 100% / actual size.", "Mesh-derived nominal geometry.", "Bores parallel to view axes only.", "Threads, depths and tolerances", "are not automatically dimensioned."],
};

/** One row of the bore table: the position is measured from the lower-left corner of the view's overall size. */
export type DrawingBoreRow = { id: string; view: string; diameter: number; x: number; y: number };
export function drawingBoreRows(drawing: Pick<GeneratedDrawing, "views">): DrawingBoreRow[] {
  return drawing.views.flatMap((view) => view.holes.map((hole, i) => ({
    id: `${view.id}${i + 1}`,
    view: view.name,
    diameter: hole.diameter,
    x: hole.center[0] + view.projection.width / 2,
    y: view.projection.height / 2 - hole.center[1],
  })));
}

/** The circle [x, y, radius] through the point at `start` and the two that stand farthest off it, if every point is on it. */
function circleFrom(ring: readonly THREE.Vector3[], start: number): [number, number, number] | null {
  const a = ring[start]!;
  const b = ring.reduce((best, p) => p.distanceToSquared(a) > best.distanceToSquared(a) ? p : best, a);
  const c = ring.reduce((best, p) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
    > Math.abs((b.x - a.x) * (best.y - a.y) - (b.y - a.y) * (best.x - a.x)) ? p : best, a);
  const bx = b.x - a.x, by = b.y - a.y, cx = c.x - a.x, cy = c.y - a.y;
  const determinant = 2 * (bx * cy - by * cx);
  if (Math.abs(determinant) < 1e-9) return null;
  const x = a.x + (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / determinant;
  const y = a.y + (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / determinant;
  const radius = Math.hypot(a.x - x, a.y - y);
  return radius < 1e-4 || ring.some((p) => Math.abs(Math.hypot(p.x - x, p.y - y) - radius) > Math.max(0.001, radius * 0.0001)) ? null : [x, y, radius];
}

/**
 * Fallback bore fit when a curved surface or cross-bore slices mid-facet across a polygonal cylinder,
 * placing intersection vertices inside the circumscribed circle by up to the chord sagitta R*(1-cos(pi/N)).
 * Every wall face of a regular N-gon bore still lies at the same inward apothem from its centre.
 */
function circleFromWalls(
  componentWalls: readonly { normal: THREE.Vector3; midpoint: THREE.Vector3 }[],
  ring: readonly THREE.Vector3[],
): [number, number, number] | null {
  if (componentWalls.length < 8) return null;
  let mx0 = 0, my0 = 0;
  for (const wall of componentWalls) { mx0 += wall.midpoint.x; my0 += wall.midpoint.y; }
  mx0 /= componentWalls.length;
  my0 /= componentWalls.length;
  let s00 = 0, s01 = 0, s02 = 0, s11 = 0, s12 = 0, s22 = 0;
  let b0 = 0, b1 = 0, b2 = 0;
  for (const wall of componentWalls) {
    const nx = wall.normal.x, ny = wall.normal.y;
    const rhs = nx * (wall.midpoint.x - mx0) + ny * (wall.midpoint.y - my0);
    s00 += nx * nx; s01 += nx * ny; s02 += nx;
    s11 += ny * ny; s12 += ny; s22 += 1;
    b0 += nx * rhs; b1 += ny * rhs; b2 += rhs;
  }
  const det = s00 * (s11 * s22 - s12 * s12) - s01 * (s01 * s22 - s12 * s02) + s02 * (s01 * s12 - s11 * s02);
  if (Math.abs(det) < 1e-9) return null;
  const x = mx0 + (b0 * (s11 * s22 - s12 * s12) - s01 * (b1 * s22 - s12 * b2) + s02 * (b1 * s12 - s11 * b2)) / det;
  const y = my0 + (s00 * (b1 * s22 - s12 * b2) - b0 * (s01 * s22 - s12 * s02) + s02 * (s01 * b2 - b1 * s02)) / det;
  const apothem = -(s00 * (s11 * b2 - b1 * s12) - s01 * (s01 * b2 - b1 * s02) + b0 * (s01 * s12 - s11 * s02)) / det;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(apothem) || apothem < 1e-4) return null;
  const planeTol = Math.max(0.001, apothem * 0.0002);
  const normalAngles = new Set<number>();
  for (const wall of componentWalls) {
    const dist = wall.normal.x * (x - wall.midpoint.x) + wall.normal.y * (y - wall.midpoint.y);
    if (Math.abs(dist - apothem) > planeTol) return null;
    normalAngles.add(Math.round(Math.atan2(wall.normal.y, wall.normal.x) * 100));
  }
  if (normalAngles.size < 8) return null;
  let minR = Infinity, maxR = 0;
  for (const p of ring) {
    const r = Math.hypot(p.x - x, p.y - y);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
  }
  if (minR < apothem - planeTol || maxR > apothem / Math.cos(Math.PI / 8) + planeTol) return null;
  return [x, y, maxR];
}

/** Recognize complete, inward-facing cylindrical walls, not outside bosses.
 * Connected walls are fitted in view space so booleans/imported meshes work too.
 * Only round bores parallel to a standard view axis are called out. */
export function findDrawingHoles(meshes: readonly DrawingMesh[], rotation: DrawingPoint3, center: DrawingPoint3): DrawingHole[] {
  const matrix = drawingRotation(rotation);
  const holes: DrawingHole[] = [];
  for (const mesh of meshes) {
    // The corners turned into the view and moved to its middle, in flat lists and number for number as
    // THREE.Vector3.applyMatrix4 and sub give them: a vector per corner and two more per triangle, and a text per
    // corner to weld them, were most of the time here, three times per drawing and with up to 400,000 triangles.
    const e = matrix.elements;
    const count = mesh.vertices.length;
    const vx = new Float64Array(count);
    const vy = new Float64Array(count);
    const vz = new Float64Array(count);
    for (let i = 0; i < count; i += 1) {
      const point = mesh.vertices[i]!;
      const x = point[0], y = point[1], z = point[2];
      const w = 1 / (e[3]! * x + e[7]! * y + e[11]! * z + e[15]!);
      vx[i] = (e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * w - center[0];
      vy[i] = (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * w - center[1];
      vz[i] = (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!) * w - center[2];
    }
    // The upright wall triangles first; a body without any (most bodies seen from most sides) is done here.
    const x0 = count > 0 ? vx[0]! : 0;
    const y0 = count > 0 ? vy[0]! : 0;
    const z0 = count > 0 ? vz[0]! : 0;
    let signedVolume6 = 0;
    const wallFaces: number[] = [];
    const wallNormals: THREE.Vector3[] = [];
    const wallMidpoints: THREE.Vector3[] = [];
    for (let f = 0; f < mesh.faces.length; f += 1) {
      const face = mesh.faces[f]!;
      const ia = face[0], ib = face[1], ic = face[2];
      const ux = vx[ib]! - vx[ia]!, uy = vy[ib]! - vy[ia]!, uz = vz[ib]! - vz[ia]!;
      const wx = vx[ic]! - vx[ia]!, wy = vy[ic]! - vy[ia]!, wz = vz[ic]! - vz[ia]!;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      signedVolume6 += (vx[ia]! - x0) * nx + (vy[ia]! - y0) * ny + (vz[ia]! - z0) * nz;
      const lengthSq = nx * nx + ny * ny + nz * nz;
      if (lengthSq < 1e-18) continue;
      const scale = 1 / (Math.sqrt(lengthSq) || 1);
      if (Math.abs(nz * scale) > 1e-5) continue;
      wallFaces.push(f);
      wallNormals.push(new THREE.Vector3(nx * scale, ny * scale, nz * scale));
      wallMidpoints.push(new THREE.Vector3((vx[ia]! + vx[ib]! + vx[ic]!) * (1 / 3), (vy[ia]! + vy[ib]! + vy[ic]!) * (1 / 3), (vz[ia]! + vz[ib]! + vz[ic]!) * (1 / 3)));
    }
    if (wallFaces.length === 0) continue;
    // Corners at the same place (to 1/100000 mm) are one: the first of them, counted over all corners of the mesh.
    const welder = new GridWelder(count);
    const firstOf: number[] = [];
    const ids = new Int32Array(count);
    for (let i = 0; i < count; i += 1) {
      const id = welder.id(Math.round(vx[i]! * 100000), Math.round(vy[i]! * 100000), Math.round(vz[i]! * 100000));
      if (welder.added) firstOf.push(i);
      ids[i] = firstOf[id]!;
    }
    // A closed imported mesh wound inside out as a whole has negative signed volume: turn its wall normals outward
    // so bores stay bores and round posts are not mistaken for bores. Open surfaces keep their original normals.
    if (signedVolume6 < -1e-9 && isClosedOrientedMesh(mesh.faces, ids)) {
      for (const normal of wallNormals) normal.negate();
    }
    const corner = new Map<number, THREE.Vector3>();
    const vertices = (id: number) => {
      let point = corner.get(id);
      if (!point) {
        point = new THREE.Vector3(vx[id], vy[id], vz[id]);
        corner.set(id, point);
      }
      return point;
    };
    const walls = wallFaces.map((f, index) => {
      const face = mesh.faces[f]!;
      return { ids: [ids[face[0]]!, ids[face[1]]!, ids[face[2]]!], normal: wallNormals[index]!, midpoint: wallMidpoints[index]! };
    });
    /** The walls of `among` in connected pieces, two walls being neighbours when they share one of their keys. */
    const connected = (among: readonly number[], keysOf: (wall: number) => readonly number[]) => {
      const adjacent = new Map<number, number[]>();
      for (const wall of among) for (const key of keysOf(wall)) { const list = adjacent.get(key); if (list) list.push(wall); else adjacent.set(key, [wall]); }
      const visited = new Set<number>();
      const components: number[][] = [];
      for (const start of among) {
        if (visited.has(start)) continue;
        const component = [start]; visited.add(start);
        for (let i = 0; i < component.length; i++) {
          for (const key of keysOf(component[i]!)) for (const neighbor of adjacent.get(key)!) {
            if (!visited.has(neighbor)) { visited.add(neighbor); component.push(neighbor); }
          }
        }
        components.push(component);
      }
      return components;
    };
    /** Whether these walls are one round hole, which is then listed. */
    const takeHole = (component: readonly number[]) => {
      const points = new Map<string, THREE.Vector3>();
      component.forEach((i) => walls[i]!.ids.forEach((id) => {
        const p = vertices(id);
        points.set(`${Math.round(p.x * 100000)},${Math.round(p.y * 100000)}`, p);
      }));
      const ring = [...points.values()];
      if (ring.length < 8) return false;
      // Three well-separated points determine the circle; every vertex must fit. From another start when they do not: a
      // corner beside the bore that nicks its rim leaves a point a hair off the circle, and one drawn through it misses.
      // When a curved surface or cross-bore cuts mid-facet across a polygonal cylinder, fall back to fitting the wall planes.
      const circle = [0, 1 / 3, 2 / 3].reduce<[number, number, number] | null>((found, share) => found ?? circleFrom(ring, Math.floor(ring.length * share)), null)
        ?? circleFromWalls(component.map((i) => walls[i]!), ring);
      if (!circle) return false;
      const [x, y, radius] = circle;
      const angles = ring.map((p) => Math.atan2(p.y - y, p.x - x)).sort((a, b) => a - b);
      if (angles.some((angle, i) => (i + 1 < angles.length ? angles[i + 1]! : angles[0]! + 2 * Math.PI) - angle > Math.PI / 2)) return false;
      if (!component.every((i) => {
        const wall = walls[i]!;
        return wall.normal.x * (wall.midpoint.x - x) + wall.normal.y * (wall.midpoint.y - y) < -radius * 0.5;
      })) return false;
      const hole: DrawingHole = { center: [x, -y], diameter: radius * 2 };
      if (!holes.some((h) => Math.hypot(h.center[0] - x, h.center[1] + y) < 0.001 && Math.abs(h.diameter - hole.diameter) < 0.001)) holes.push(hole);
      return true;
    };
    const edgesOf = (wall: number) => {
      const [a, b, c] = walls[wall]!.ids as [number, number, number];
      const key = (u: number, v: number) => (u < v ? u * count + v : v * count + u);
      return [key(a, b), key(b, c), key(c, a)];
    };
    for (const component of connected(walls.map((_, index) => index), (wall) => walls[wall]!.ids)) {
      if (takeHole(component)) continue;
      // Not round as a whole: a bore may touch another wall in a single corner. Walls joined by an edge are tried alone;
      // not from the start, since an imported mesh may hold the halves of one bore together by corners only.
      const pieces = connected(component, edgesOf);
      if (pieces.length > 1) pieces.forEach(takeHole);
    }
  }
  if (holes.length > 200) throw new Error("This drawing has more than 200 circular holes. Select a smaller part.");
  return holes.sort((a, b) => a.center[1] - b.center[1] || a.center[0] - b.center[0] || a.diameter - b.diameter);
}

const number = (n: number) => String(Number(n.toFixed(5)));
const dimension = (n: number) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2);

/**
 * Merges overlapping collinear segments and removes hidden portions covered by visible edges, so a drawing
 * never plots a dashed hidden edge underneath a solid visible edge or draws a shared line twice.
 */
function deduplicateDrawingLines(source: readonly DrawingLine[]): DrawingLine[] {
  const ANGLE_TOL = 1e-4;
  const DIST_TOL = 1e-3;
  const MERGE_TOL = 1e-4;
  const MIN_LEN = 1e-4;
  type Group = { ox: number; oy: number; ux: number; uy: number; visible: Array<[number, number]>; hidden: Array<[number, number]> };
  const groups: Group[] = [];
  const buckets = new Map<string, number[]>();
  const angleStep = 1e-3;
  const distStep = 1e-2;
  const bucketKey = (aBin: number, dBin: number) => `${aBin},${dBin}`;

  for (const edge of source) {
    const dx = edge.b[0] - edge.a[0];
    const dy = edge.b[1] - edge.a[1];
    const len = Math.hypot(dx, dy);
    if (len < MIN_LEN) continue;
    let ux = dx / len;
    let uy = dy / len;
    if (uy < -1e-9 || (Math.abs(uy) <= 1e-9 && ux < 0)) {
      ux = -ux;
      uy = -uy;
    }
    const rawAngle = Math.atan2(uy, ux);
    const angle = rawAngle < 0 ? 0 : rawAngle; // in [0, pi]
    const nx = -uy;
    const ny = ux;
    const offset = edge.a[0] * nx + edge.a[1] * ny;
    const maxABin = Math.round(Math.PI / angleStep);
    let aBin = Math.round(angle / angleStep);
    let effOffset = offset;
    if (aBin >= maxABin) {
      aBin = 0;
      effOffset = -offset;
    }
    const dBin = Math.round(effOffset / distStep);

    let matched: Group | null = null;
    const candidateBins: Array<[number, number]> = [];
    for (let da = -1; da <= 1; da += 1) {
      let ab = aBin + da;
      let flipped = false;
      if (ab < 0) { ab += maxABin; flipped = true; }
      else if (ab >= maxABin) { ab -= maxABin; flipped = true; }
      const dbCenter = flipped ? Math.round(-effOffset / distStep) : dBin;
      for (let dd = -1; dd <= 1; dd += 1) candidateBins.push([ab, dbCenter + dd]);
    }
    for (const [ab, db] of candidateBins) {
      const list = buckets.get(bucketKey(ab, db));
      if (!list) continue;
      for (const idx of list) {
        const g = groups[idx]!;
        if (Math.abs(g.ux * uy - g.uy * ux) > ANGLE_TOL) continue;
        const gnx = -g.uy, gny = g.ux;
        const da1 = Math.abs((edge.a[0] - g.ox) * gnx + (edge.a[1] - g.oy) * gny);
        const db1 = Math.abs((edge.b[0] - g.ox) * gnx + (edge.b[1] - g.oy) * gny);
        if (da1 <= DIST_TOL && db1 <= DIST_TOL) {
          matched = g;
          break;
        }
      }
      if (matched) break;
    }
    if (!matched) {
      matched = { ox: edge.a[0], oy: edge.a[1], ux, uy, visible: [], hidden: [] };
      const idx = groups.length;
      groups.push(matched);
      const key = bucketKey(aBin, dBin);
      const list = buckets.get(key);
      if (list) list.push(idx);
      else buckets.set(key, [idx]);
    }
    const ta = (edge.a[0] - matched.ox) * matched.ux + (edge.a[1] - matched.oy) * matched.uy;
    const tb = (edge.b[0] - matched.ox) * matched.ux + (edge.b[1] - matched.oy) * matched.uy;
    const interval: [number, number] = ta <= tb ? [ta, tb] : [tb, ta];
    if (edge.hidden) matched.hidden.push(interval);
    else matched.visible.push(interval);
  }

  const mergeIntervals = (intervals: Array<[number, number]>): Array<[number, number]> => {
    if (intervals.length <= 1) return intervals;
    intervals.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const out: Array<[number, number]> = [intervals[0]!];
    for (let i = 1; i < intervals.length; i += 1) {
      const cur = intervals[i]!;
      const last = out[out.length - 1]!;
      if (cur[0] <= last[1] + MERGE_TOL) last[1] = Math.max(last[1], cur[1]);
      else out.push(cur);
    }
    return out;
  };

  const subtractIntervals = (base: readonly [number, number][], cut: readonly [number, number][]): Array<[number, number]> => {
    if (!cut.length) return [...base];
    const out: Array<[number, number]> = [];
    for (const [start, end] of base) {
      let cur = start;
      for (const [cs, ce] of cut) {
        if (ce <= cur + MERGE_TOL) continue;
        if (cs >= end - MERGE_TOL) break;
        if (cs > cur + MIN_LEN) out.push([cur, cs]);
        cur = Math.max(cur, ce);
        if (cur >= end - MIN_LEN) break;
      }
      if (end - cur > MIN_LEN) out.push([cur, end]);
    }
    return out;
  };

  const result: DrawingLine[] = [];
  for (const g of groups) {
    const visible = mergeIntervals(g.visible);
    const hidden = subtractIntervals(mergeIntervals(g.hidden), visible);
    const emit = (intervals: readonly [number, number][], isHidden: boolean) => {
      for (const [t0, t1] of intervals) {
        if (t1 - t0 < MIN_LEN) continue;
        result.push({
          a: [g.ox + g.ux * t0, g.oy + g.uy * t0],
          b: [g.ox + g.ux * t1, g.oy + g.uy * t1],
          hidden: isHidden,
        });
      }
    };
    emit(hidden, true);
    emit(visible, false);
  }
  return result;
}

/** A sheet's size from ISO A4 up, landscape; an index past A0 means a sheet grown to fit. */
const PAPERS: Array<[number, number]> = [[297, 210], [420, 297], [594, 420], [841, 594], [1189, 841]];
/**
 * The papers a printer takes, landscape, and what the title block calls them: ISO A4 and A3, and
 * for the printers in the USA and Canada Letter (8.5 x 11 in) and Tabloid (11 x 17 in) - an A4 page
 * hangs over a Letter sheet at 100 % and is no longer 1:1 shrunk to fit it (PR #2005).
 */
export const PRINT_PAPERS: Record<DrawingPrintPaper, { width: number; height: number; name: string }> = {
  A4: { width: 297, height: 210, name: "ISO A4" },
  A3: { width: 420, height: 297, name: "ISO A3" },
  Letter: { width: 279.4, height: 215.9, name: "US Letter" },
  Tabloid: { width: 431.8, height: 279.4, name: "US Tabloid" },
};
const LEFT = 20, MARGIN = 10, GAP = 12, TITLE_HEIGHT = 36, ROW_EXTRA = 28, CELL_MIN = 100;
const TABLE_TEXT = 2.5;

type SheetPlan = {
  width: number; height: number;
  /** What the title block calls the sheet, null for one grown past A0; `rank` orders the sheets by size. */
  paper: string | null; rank: number;
  leftCell: number; rightCell: number; upperRow: number; lowerRow: number;
  /** How far the dimensions picked by hand reach above the tallest view of each row: the views sit that far down. */
  upperAbove: number; lowerAbove: number;
  /** What each row keeps under its tallest view: room for the overall size, caption and dimensions below. */
  upperBelow: number; lowerBelow: number;
  tableInCell: boolean; tableWidth: number; tableHeight: number;
};

/**
 * How a sheet's lines are measured, and put together from words of the interface and text typed by the user. `room` is
 * what a line takes up where others are placed beside it.
 */
type SheetText = { width: (value: string) => number; room: (value: string) => number; line: (words: (own: (value: string) => string) => string) => string };
const PLAIN_SHEET_TEXT: SheetText = { width: sheetTextWidth, room: sheetTextWidth, line: (words) => words((value) => value) };

/** The bore table's column widths, from the widest entry of each column, and the table's width and height. */
function boreTableSize(rows: readonly DrawingBoreRow[], labels: DrawingLabels, sheetText: SheetText) {
  const width = (value: string) => sheetText.room(value) * TABLE_TEXT + 4;
  const columns = [
    Math.max(width(labels.id), ...rows.map((row) => width(row.id))),
    Math.max(width(labels.view), ...rows.map((row) => width(row.view))),
    Math.max(width(labels.diameter), ...rows.map((row) => width(dimension(row.diameter)))),
    Math.max(width("X"), ...rows.map((row) => width(dimension(row.x)))),
    Math.max(width("Y"), ...rows.map((row) => width(dimension(row.y)))),
  ];
  const sum = columns.reduce((total, column) => total + column, 0);
  return { columns, width: sum + 3, height: rows.length ? 18 + rows.length * 5 : 0 };
}

/**
 * How the views of one sheet sit: the right side view in the left column, the front above the top
 * in the right one (first angle), and the bore table either in the cell left of the top view, which
 * is otherwise empty, or under the views. The smallest ISO sheet wins; with `onPaper` (one of
 * PRINT_PAPERS), the sheet is that paper, and views that do not fit it are no plan at all.
 */
function planSheet(views: readonly DrawingView[], table: { width: number; height: number }, onPaper: (typeof PRINT_PAPERS)[DrawingPrintPaper] | null): SheetPlan | null {
  const entry = (id: DrawingView["id"]) => views.find((candidate) => candidate.id === id);
  const view = (id: DrawingView["id"]) => entry(id)?.projection;
  const front = view("F"), top = view("T"), side = view("R");
  // Dimensions picked by hand widen a view's cell on both sides (it stays centred) and its row above and below.
  const cellWidth = (id: DrawingView["id"]) => {
    const found = entry(id);
    if (!found) return 0;
    const room = found.room;
    return found.projection.width + 2 * Math.max(16, (room?.left ?? 0) + 4, (room?.right ?? 0) + 4);
  };
  const rowOf = (ids: DrawingView["id"][]) => {
    const inRow = ids.map(entry).filter((found): found is DrawingView => Boolean(found));
    if (!inRow.length) return { height: 0, above: 0, below: 0 };
    const above = Math.max(0, ...inRow.map((found) => (found.room?.top ? found.room.top + 3 : 0)));
    const below = Math.max(ROW_EXTRA, ...inRow.map((found) => (found.room?.bottom ? found.room.bottom + 10 : 0)));
    return { height: above + Math.max(...inRow.map((found) => found.projection.height)) + below, above, below };
  };
  const upper = rowOf(["F", "R"]), lower = rowOf(["T"]);
  const upperRow = upper.height;
  const rightCell = front || top ? Math.max(CELL_MIN, cellWidth("F"), cellWidth("T")) : 0;
  const sideCell = side ? Math.max(CELL_MIN, cellWidth("R")) : 0;
  const plans: SheetPlan[] = [];
  for (const tableInCell of table.height && top ? [true, false] : [false]) {
    const leftCell = Math.max(sideCell, tableInCell ? table.width : 0);
    const lowerRow = top ? Math.max(lower.height, tableInCell ? table.height : 0) : 0;
    const requiredWidth = LEFT + leftCell + (leftCell && rightCell ? GAP : 0) + rightCell + MARGIN;
    const requiredHeight = 15 + upperRow + (upperRow && lowerRow ? GAP : 0) + lowerRow + (tableInCell ? 0 : table.height) + 6 + TITLE_HEIGHT + MARGIN;
    // The table under the views runs from the left frame; it needs that width too.
    const tableRoom = tableInCell ? 0 : LEFT + table.width + MARGIN;
    const fits = (w: number, h: number) => w >= Math.max(requiredWidth, tableRoom) && h >= requiredHeight;
    const layout = { leftCell, rightCell, upperRow, lowerRow, upperAbove: upper.above, lowerAbove: lower.above, upperBelow: upper.below, lowerBelow: lower.below, tableInCell, tableWidth: table.width, tableHeight: table.height };
    if (onPaper) {
      // A page for the printer is that paper itself, the views spread over it.
      if (fits(onPaper.width, onPaper.height)) plans.push({ width: onPaper.width, height: onPaper.height, paper: onPaper.name, rank: 0, ...layout });
      continue;
    }
    const paperIndex = PAPERS.findIndex(([w, h]) => fits(w, h));
    const [width, height] = PAPERS[paperIndex] ?? [Math.ceil(Math.max(requiredWidth, tableRoom)), Math.ceil(requiredHeight)];
    const paper = paperIndex >= 0 ? `ISO A${4 - paperIndex}` : null;
    plans.push({ width, height, paper, rank: paperIndex < 0 ? PAPERS.length : paperIndex, ...layout });
  }
  if (!plans.length) return null;
  // The smaller sheet; on the same sheet, the table beside the top view.
  return plans.reduce((best, plan) => (plan.rank < best.rank || (plan.rank === best.rank && plan.width * plan.height < best.width * best.height) ? plan : best));
}

/** First-angle engineering sheet(s), one unit = 1 mm: larger parts use larger sheets rather than changing scale. */
export function generateDrawing(
  meshes: readonly DrawingMesh[],
  title: string,
  labels: DrawingLabels = DRAWING_LABELS_EN,
  /** What the title block says besides the name (drawingInfo.ts); an empty field shows a dash. */
  info: Partial<DrawingInfo> = {},
  /** The day the sheet is dated; the day of the export unless a test fixes it. */
  today = new Date(),
  /** The paper the printer takes: every page of the PDF is this paper, or the drawing is the one bigger sheet. */
  printPaper: DrawingPrintPaper = "A4",
  /** What draws the lines the PDF's fonts cannot write; without it (no canvas) they are written as well as those can. */
  outliner: DrawingTextOutliner | null = null,
): GeneratedDrawing {
  const presets: { id: DrawingView["id"]; name: string; rotation: DrawingPoint3 }[] = [
    { id: "F", name: labels.front, rotation: [0, 0, 0] }, { id: "T", name: labels.top, rotation: [90, 0, 0] }, { id: "R", name: labels.right, rotation: [0, -90, 0] },
  ];
  const views: DrawingView[] = presets.map(({ id, name, rotation }) => {
    const projection = projectDrawingMeshes(meshes, rotation);
    return { id, name, projection, holes: findDrawingHoles(meshes, rotation, projection.center) };
  });
  // The dimensions picked by hand (forum, Lofo 628562) that still fit the views; each view gets its own.
  const { resolved: dimensions, dropped: droppedDimensions } = resolveDrawingDimensions(views, info.dimensions ?? []);
  for (const view of views) {
    view.dimensions = dimensions.filter((dimension) => dimension.view === view.id);
    if (view.dimensions.length) view.room = dimensionRoom(view.projection, view.dimensions.flatMap((dimension) => drawingDimensionPrimitives(view.projection, dimension)));
  }
  const printerPaper = PRINT_PAPERS[printPaper] ?? PRINT_PAPERS.A4;
  // The sheet and the PDF's pages of these views in these words; only this part depends on the words.
  const layout = (sheetViews: DrawingView[], sheetLabels: DrawingLabels, sheetText = PLAIN_SHEET_TEXT) => {
    const sheetFor = (subset: DrawingView[], onPaper: typeof printerPaper | null) => {
      const rows = drawingBoreRows({ views: subset });
      const plan = planSheet(subset, boreTableSize(rows, sheetLabels, sheetText), onPaper);
      return plan ? { subset, rows, plan } : null;
    };
    const whole = sheetFor(sheetViews, null)!;
    // The pages a PDF is printed on, each exactly the printer's paper - a browser fits any other page
    // size to the paper and the drawing would no longer be 1:1. A drawing bigger than the paper is
    // split over pages of it, as long as each page's views fit one: front and side, then the top; or
    // front and top, then the side; or one view a page. Otherwise the one bigger sheet.
    const byId = (ids: string) => sheetViews.filter((entry) => ids.includes(entry.id));
    let pagePlans: Array<NonNullable<typeof whole>> = [whole];
    for (const split of [["FTR"], ["FR", "T"], ["FT", "R"], ["F", "T", "R"]]) {
      const planned = split.map((ids) => sheetFor(byId(ids), printerPaper));
      if (planned.every(Boolean)) {
        pagePlans = planned as Array<NonNullable<typeof whole>>;
        break;
      }
    }
    const draw = (entry: NonNullable<typeof whole>, sheetNumber: number, sheetCount: number) =>
      drawSheet(entry.subset, entry.rows, entry.plan, title, sheetLabels, info, today, sheetNumber, sheetCount, sheetText);
    const single = draw(whole, 1, 1);
    return { single, pages: pagePlans[0] === whole ? [single] : pagePlans.map((entry, index) => draw(entry, index + 1, pagePlans.length)) };
  };
  const { single, pages } = layout(views, labels);
  // Words the PDF's fonts have no letters for (Russian, Arabic, Hebrew, Thai: Antigravity round 28) came out as
  // "?????" all over the PDF. They are outlined in the device's fonts, and so is a title or name typed in such letters;
  // without an outliner the pages are laid out in English. The SVG keeps the interface language either way.
  const pdfLabels = drawingLabelsForPdf(labels, outliner);
  const pdfViews = pdfLabels === labels ? views : views.map((view) => ({ ...view, name: pdfLabels[VIEW_LABEL[view.id]] }));
  let pdfPages = pdfLabels === labels ? pages : layout(pdfViews, pdfLabels).pages;
  const outlines = new Map<string, TextOutline>();
  const needsOutline = (value: string) => outliner !== null && !pdfCanWrite(value, outliner.language);
  if (outliner && pdfPages.some((page) => page.primitives.some((p) => p.kind === "text" && needsOutline(p.text)))) {
    const width = (value: string) => {
      const line = needsOutline(value) ? outliner.outline(value) : null;
      if (!line) return sheetTextWidth(value);
      outlines.set(value, line);
      return line.width;
    };
    // Only an outlined line has the marks that keep a title or a date in its own order beside right-to-left words.
    const line: SheetText["line"] = (words) => {
      const plain = words((value) => value);
      if (!needsOutline(plain)) return plain;
      const wrapped = words(isolated);
      return outliner.outline(wrapped) ? wrapped : plain;
    };
    // A line that only lacks accents keeps the room it always had, so the lines beside it stay where they were.
    const room = (value: string) => (pdfCanWrite(value, outliner.language, true) ? sheetTextWidth(value) : width(value));
    pdfPages = layout(pdfViews, pdfLabels, { width, room, line }).pages;
    // Lines the layout did not have to measure.
    for (const page of pdfPages) for (const p of page.primitives) if (p.kind === "text") width(p.text);
  }
  return { ...single, title, views, pages: pdfPages, dimensions, droppedDimensions, ...(outlines.size ? { outlines } : {}) };
}

const VIEW_LABEL = { F: "front", T: "top", R: "right" } as const;

/**
 * The words for the PDF: these, when the PDF can write every letter of them - in Helvetica (WinAnsi, accents taken
 * off where it has no such letter and nothing can outline it), in an East Asian font or as an outline in one of the device's fonts - otherwise
 * the English ones.
 */
export function drawingLabelsForPdf(labels: DrawingLabels, outliner: DrawingTextOutliner | null = null): DrawingLabels {
  const words = Object.values(labels).flat().join("");
  return [...words].every((c) => c === "?" || pdfText(c) !== "?" || eastAsianFont(c, undefined) !== null || outliner?.has(c)) ? labels : DRAWING_LABELS_EN;
}

function drawSheet(
  views: readonly DrawingView[], boreRows: readonly DrawingBoreRow[], plan: SheetPlan, title: string, labels: DrawingLabels,
  info: Partial<DrawingInfo>, today: Date, sheetNumber: number, sheetCount: number, sheetText: SheetText,
): DrawingSheet {
  const textWidth = sheetText.width;
  const { width, height, paper, leftCell, rightCell, upperRow, lowerRow, upperAbove, lowerAbove, upperBelow, lowerBelow, tableInCell } = plan;
  // PDF's default user-space maximum is 200 inches per side.
  if (width > 5080 || height > 5080) throw new Error("The 1:1 drawing exceeds 5,080 mm. Select a smaller part.");
  const primitives: Primitive[] = [];
  const line = (a: DrawingPoint, b: DrawingPoint, width = 0.18, dash?: number[]) => primitives.push({ kind: "line", a, b, width, dash });
  const text = (at: DrawingPoint, text: string, size = 3, anchor?: "middle") => primitives.push({ kind: "text", at, text, size, anchor });
  const rectangle = (x: number, y: number, w: number, h: number, weight = 0.25) => {
    line([x, y], [x + w, y], weight); line([x + w, y], [x + w, y + h], weight);
    line([x + w, y + h], [x, y + h], weight); line([x, y + h], [x, y], weight);
  };
  const titleTop = height - MARGIN - TITLE_HEIGHT;
  const drawingBottom = titleTop - (tableInCell ? 0 : plan.tableHeight) - 6;
  const availableHeight = drawingBottom - 15;
  const rows = (upperRow ? 1 : 0) + (lowerRow ? 1 : 0);
  const rowSpace = (availableHeight - upperRow - lowerRow) / (rows + 1);
  const columnGap = leftCell && rightCell ? GAP : 0;
  const extraWidth = width - MARGIN - LEFT - leftCell - columnGap - rightCell;
  const columns = (leftCell ? 1 : 0) + (rightCell ? 1 : 0);
  const leftWidth = leftCell + extraWidth / columns;
  const rightWidth = rightCell + extraWidth / columns;
  const sideX = LEFT + (leftCell ? leftWidth / 2 : 0);
  const frontX = LEFT + (leftCell ? leftWidth + columnGap : 0) + rightWidth / 2;
  const upperTop = 15 + rowSpace;
  const lowerTop = upperTop + (upperRow ? upperRow + rowSpace : 0);
  // Each row's views stand in the middle of what is left of the row once the room for dimensions above and the
  // overall size, caption and dimensions below is kept; a taller bore table beside the top view centres it.
  const upperY = upperTop + upperAbove + (upperRow - upperAbove - upperBelow) / 2;
  const lowerY = lowerTop + lowerAbove + (lowerRow - lowerAbove - lowerBelow) / 2;

  rectangle(LEFT, MARGIN, width - LEFT - MARGIN, height - MARGIN * 2, 0.45);
  for (let zone = 0; zone < 4; zone++) {
    text([LEFT + (width - LEFT - MARGIN) * (zone + 0.5) / 4, MARGIN - 3], String(zone + 1), 2.5, "middle");
  }
  const arrow = (tip: DrawingPoint, direction: DrawingPoint) => {
    const [dx, dy] = direction;
    line(tip, [tip[0] + dx * 2 - dy * 0.7, tip[1] + dy * 2 + dx * 0.7]);
    line(tip, [tip[0] + dx * 2 + dy * 0.7, tip[1] + dy * 2 - dx * 0.7]);
  };
  views.forEach((view) => {
    const ox = view.id === "R" ? sideX : frontX;
    const oy = view.id === "T" ? lowerY : upperY;
    const p = view.projection;
    const translate = ([x, y]: DrawingPoint): DrawingPoint => [ox + x, oy + y];
    // Draw hidden edges first so visible edges remain crisp, without duplicate or overlapping collinear segments.
    deduplicateDrawingLines(p.lines).forEach((edge) => line(translate(edge.a), translate(edge.b), edge.hidden ? 0.13 : 0.25, edge.hidden ? [2, 1] : undefined));
    const x0 = ox - p.width / 2, x1 = ox + p.width / 2, y0 = oy - p.height / 2, y1 = oy + p.height / 2;
    const dy = y1 + 10, dx = x1 + 10;
    const viewTexts: Array<[number, number, number, number]> = [];
    const trackText = (at: DrawingPoint, value: string, size = 3, anchor?: "middle") => {
      const w = sheetText.room(value) * size;
      const left = anchor === "middle" ? at[0] - w / 2 : at[0];
      viewTexts.push([left, at[1] - size, left + w, at[1]]);
    };
    line([x0, y1 + 1], [x0, dy + 2]); line([x1, y1 + 1], [x1, dy + 2]);
    line([x0, dy], [x1, dy]); arrow([x0, dy], [1, 0]); arrow([x1, dy], [-1, 0]);
    const widthText = dimension(p.width);
    text([(x0 + x1) / 2, dy - 1.5], widthText, 3, "middle");
    trackText([(x0 + x1) / 2, dy - 1.5], widthText, 3, "middle");
    line([x1 + 1, y0], [dx + 2, y0]); line([x1 + 1, y1], [dx + 2, y1]);
    line([dx, y0], [dx, y1]); arrow([dx, y0], [0, 1]); arrow([dx, y1], [0, -1]);
    const heightText = dimension(p.height);
    text([dx + 1.5, (y0 + y1) / 2], heightText);
    trackText([dx + 1.5, (y0 + y1) / 2], heightText, 3);
    // The dimensions picked by hand, then the caption below everything the view has under it.
    for (const dimension of view.dimensions ?? []) {
      for (const primitive of drawingDimensionPrimitives(p, dimension)) {
        if (primitive.kind === "line") primitives.push({ ...primitive, a: translate(primitive.a), b: translate(primitive.b) });
        else {
          const at = translate(primitive.at);
          primitives.push({ ...primitive, at });
          trackText(at, primitive.text, primitive.size, primitive.anchor);
        }
      }
    }
    const captionChars = Array.from(title);
    const captionTitle = captionChars.length > 36 ? `${captionChars.slice(0, 33).join("")}...` : title;
    const caption = sheetText.line((own) => `${own(captionTitle)} — ${view.name} · ${own("1:1")}`);
    const cellWidth = view.id === "R" ? leftWidth : rightWidth;
    const captionAt: DrawingPoint = [ox, y1 + Math.max(20, (view.room?.bottom ?? 0) + 7)];
    const captionSize = Math.min(3, (cellWidth - 8) / textWidth(caption));
    text(captionAt, caption, captionSize, "middle");
    trackText(captionAt, caption, captionSize, "middle");
    // Draw one center crosshair per distinct bore centre (using the largest diameter for concentric counterbores).
    const crossCenters: Array<{ x: number; y: number; diameter: number }> = [];
    for (const hole of view.holes) {
      const [hx, hy] = translate(hole.center);
      const existing = crossCenters.find((c) => Math.hypot(c.x - hx, c.y - hy) < 0.01);
      if (existing) existing.diameter = Math.max(existing.diameter, hole.diameter);
      else crossCenters.push({ x: hx, y: hy, diameter: hole.diameter });
    }
    for (const c of crossCenters) {
      const extent = c.diameter / 2 + 2;
      line([c.x - extent, c.y], [c.x + extent, c.y], 0.13, [3, 1, 0.4, 1]);
      line([c.x, c.y - extent], [c.x, c.y + extent], 0.13, [3, 1, 0.4, 1]);
    }
    const labelSize = 2.5;
    const labelPad = 0.5;
    const candidateDirs: ReadonlyArray<readonly [number, number]> = [[1, -1], [-1, -1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [0, 1]];
    const candidateExtra = [3, 6.5, 10.5, 15, 20];
    view.holes.forEach((hole, i) => {
      const [hx, hy] = translate(hole.center);
      // Keep labels in the table; leader IDs sit just outside the bore, clear of other labels.
      const id = `${view.id}${i + 1}`;
      const idWidth = textWidth(id) * labelSize;
      const radius = hole.diameter / 2;
      let chosenTip: DrawingPoint = [hx + radius + 3, hy - radius - 3];
      let chosenAt: DrawingPoint = chosenTip;
      let placed = false;
      for (const extra of candidateExtra) {
        for (const [sx, sy] of candidateDirs) {
          const tip: DrawingPoint = [hx + sx * (radius + extra), hy + sy * (radius + extra)];
          const at: DrawingPoint = sx < 0 ? [tip[0] - idWidth, tip[1]] : tip;
          const bx0 = at[0] - labelPad, by0 = at[1] - labelSize - labelPad, bx1 = at[0] + idWidth + labelPad, by1 = at[1] + labelPad;
          if (at[0] < LEFT + 0.5 || at[0] + idWidth > width - MARGIN - 0.5 || at[1] - labelSize < MARGIN + 0.5 || at[1] > titleTop - 0.5) continue;
          if (viewTexts.some(([ox0, oy0, ox1, oy1]) => bx0 < ox1 && ox0 < bx1 && by0 < oy1 && oy0 < by1)) continue;
          chosenTip = tip;
          chosenAt = at;
          placed = true;
          break;
        }
        if (placed) break;
      }
      line([hx, hy], chosenTip, 0.13);
      text(chosenAt, id, labelSize);
      trackText(chosenAt, id, labelSize);
    });
  });
  if (boreRows.length) {
    const { columns: widths } = boreTableSize(boreRows, labels, sheetText);
    // In the cell beside the top view, centred in its row, or under the views; from the left frame.
    const tableX = LEFT;
    const tableTop = tableInCell ? lowerTop + (lowerRow - plan.tableHeight) / 2 : drawingBottom;
    const tableRight = tableInCell ? LEFT + leftWidth : width - MARGIN;
    const starts = widths.map((_, i) => tableX + 3 + widths.slice(0, i).reduce((sum, w) => sum + w, 0));
    text([tableX + 3, tableTop + 5], labels.bores, Math.min(TABLE_TEXT, (tableRight - tableX - 4) / Math.max(1, textWidth(labels.bores))));
    line([tableX, tableTop + 8], [tableRight, tableTop + 8]);
    [labels.id, labels.view, labels.diameter, "X", "Y"].forEach((head, i) => text([starts[i]!, tableTop + 12], head, TABLE_TEXT));
    boreRows.forEach((row, i) => {
      const y = tableTop + 17 + i * 5;
      [row.id, row.view, dimension(row.diameter), dimension(row.x), dimension(row.y)].forEach((value, column) => text([starts[column]!, y], value, TABLE_TEXT));
    });
  }
  const blockWidth = Math.min(180, (width - LEFT - MARGIN) * 0.7);
  const blockX = width - MARGIN - blockWidth;
  rectangle(blockX, titleTop, blockWidth, TITLE_HEIGHT, 0.35);
  line([blockX, titleTop + 14], [width - MARGIN, titleTop + 14]);
  line([blockX, titleTop + 25], [width - MARGIN, titleTop + 25]);
  line([blockX + blockWidth / 2, titleTop + 14], [blockX + blockWidth / 2, titleTop + 25]);
  for (let column = 1; column < 3; column++) line([blockX + blockWidth * column / 3, titleTop + 25], [blockX + blockWidth * column / 3, height - MARGIN]);
  text([blockX + 3, titleTop + 4], sheetText.line((own) => `${paper ? own(`LAYERLING · ${paper}`) : `LAYERLING · ${labels.customSheet}`} · ${labels.firstAngle}`), 2);
  const displayChars = Array.from(title);
  const displayTitle = sheetText.line((own) => own(displayChars.length > 64 ? `${displayChars.slice(0, 61).join("")}...` : title));
  text([blockX + 3, titleTop + 10], displayTitle, Math.min(4, (blockWidth - 6) / Math.max(1, textWidth(displayTitle))));
  // Number / revision and name / date as typed in the export window (forum, Lofo): a long entry shrinks to fit
  // its half of the block, as the title does, and an empty one keeps the dash the sheet always had.
  const filled = (value: string | undefined) => drawingInfoText(value) || "—";
  const cellText = (at: DrawingPoint, value: string) => text(at, value, Math.min(2.5, (blockWidth / 2 - 4) / Math.max(1, textWidth(value))));
  text([blockX + 2, titleTop + 17], labels.revision, 1.8);
  cellText([blockX + 2, titleTop + 22], sheetText.line((own) => `${own(filled(info.number))} / ${own(filled(info.revision))}`));
  text([blockX + blockWidth / 2 + 2, titleTop + 17], labels.drawnBy, 1.8);
  const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  cellText([blockX + blockWidth / 2 + 2, titleTop + 22], sheetText.line((own) => `${own(filled(info.drawnBy))} / ${own(date)}`));
  [ [labels.scale, "1:1"], [labels.units, "mm"], [labels.sheet, `${sheetNumber} / ${sheetCount}`] ].forEach(([label, value], i) => {
    const x = blockX + blockWidth * i / 3 + 2;
    text([x, titleTop + 28], label, 1.8); text([x, titleTop + 33], value, 2.5);
  });
  // Keep the manufacturing caveats separate from the drawing's title block.
  text([LEFT + 2, titleTop + 6], labels.notes, 1.8);
  labels.notesLines.forEach((note, i) => text([LEFT + 2, titleTop + 11 + i * 4], note, 1.8));
  return { width, height, primitives, paper };
}

function xml(value: string) {
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function drawingToSvg(drawing: GeneratedDrawing): string {
  const { width, height, title, primitives } = drawing;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${number(width)}mm" height="${number(height)}mm" viewBox="0 0 ${number(width)} ${number(height)}">`,
    `<title>${xml(title)}</title><desc>Layerling 1:1 dimensioned first-angle drawing</desc>`,
    '<rect width="100%" height="100%" fill="white"/>',
    ...primitives.map((p) => p.kind === "line"
      ? `<path d="M ${p.a.map(number).join(" ")} L ${p.b.map(number).join(" ")}" fill="none" stroke="black" stroke-width="${p.width}"${p.dash ? ` stroke-dasharray="${p.dash.join(" ")}"` : ""}/>`
      : `<text x="${number(p.at[0])}" y="${number(p.at[1])}"${p.anchor ? ` text-anchor="${p.anchor}"` : ""} font-family="Helvetica, Arial, sans-serif" font-size="${p.size}" fill="black">${xml(p.text)}</text>`),
    '</svg>',
  ].join("\n");
}

// Standard PDF Helvetica uses WinAnsi, with ASCII-only escaped literals so xref
// offsets are byte-exact. SVG keeps the full Unicode title.
const WIN_ANSI_EXTRAS: Record<string, number> = { "€": 128, "–": 150, "—": 151, "‘": 145, "’": 146, "“": 147, "”": 148 };
const inWinAnsi = (c: string) => {
  const code = c.codePointAt(0)!;
  return WIN_ANSI_EXTRAS[c] !== undefined || (code >= 32 && code <= 126) || (code >= 160 && code <= 255);
};
function pdfText(value: string) {
  return [...value].map((c) => {
    // Standard Helvetica lacks some Czech/Polish letters. Where they cannot be outlined, keep their base
    // letter readable in PDF rather than writing '?'; SVG retains the original Unicode.
    const printable = inWinAnsi(c) ? c : withoutAccents(c);
    const extra = WIN_ANSI_EXTRAS[printable];
    const code = extra ?? printable.codePointAt(0)!;
    if (code > 255 || code < 32 || (extra === undefined && code >= 127 && code <= 159)) return "?";
    if (code > 126) return `\\${code.toString(8).padStart(3, "0")}`;
    return /[()\\]/.test(printable) ? `\\${printable}` : printable;
  }).join("");
}

/**
 * The East Asian PDF fonts: the standard CJK fonts of PDF readers (Adobe's Japan1, GB1, CNS1 and Korea1 character
 * collections), named and not embedded, so the reader supplies the letters as it does for Helvetica.
 */
type EastAsianFont = "ja" | "zh-cn" | "zh-tw" | "ko";
const EAST_ASIAN_FONTS: Record<EastAsianFont, { name: string; encoding: string; ordering: string; supplement: number; widths: string; descriptor: string }> = {
  "ja": { name: "HeiseiKakuGo-W5", encoding: "UniJIS-UCS2-H", ordering: "Japan1", supplement: 2, widths: " /W [231 632 500]", descriptor: "/Flags 4 /FontBBox [-92 -250 1010 922] /ItalicAngle 0 /Ascent 752 /Descent -221 /CapHeight 737 /StemV 114" },
  "zh-cn": { name: "STSong-Light", encoding: "UniGB-UCS2-H", ordering: "GB1", supplement: 2, widths: "", descriptor: "/Flags 6 /FontBBox [-25 -254 1000 880] /ItalicAngle 0 /Ascent 752 /Descent -271 /CapHeight 737 /StemV 58" },
  "zh-tw": { name: "MSung-Light", encoding: "UniCNS-UCS2-H", ordering: "CNS1", supplement: 1, widths: "", descriptor: "/Flags 6 /FontBBox [-160 -249 1015 888] /ItalicAngle 0 /Ascent 752 /Descent -271 /CapHeight 737 /StemV 58" },
  "ko": { name: "HYGothic-Medium", encoding: "UniKS-UCS2-H", ordering: "Korea1", supplement: 1, widths: "", descriptor: "/Flags 4 /FontBBox [-6 -145 1003 880] /ItalicAngle 0 /Ascent 752 /Descent -271 /CapHeight 737 /StemV 58" },
};
const EAST_ASIAN_ORDER: EastAsianFont[] = ["ja", "zh-cn", "zh-tw", "ko"];
const HANGUL = /[\u1100-\u11ff\u3131-\u318e\ua960-\ua97f\uac00-\ud7a3\ud7b0-\ud7ff\uffa0-\uffdc]/u;
const KANA = /[\u3041-\u30ff\u31f0-\u31ff\u32d0-\u32fe\uff61-\uff9f]/u;

/**
 * The East Asian font a letter is written in, or null for Helvetica. Hangul is Korean and kana Japanese whatever the
 * interface language; the Han letters and punctuation the scripts share follow the interface language, since a
 * Chinese 图 and a Japanese 図 come from different fonts (Japanese where the language says nothing).
 */
function eastAsianFont(c: string, language: string | undefined): EastAsianFont | null {
  if (HANGUL.test(c)) return "ko";
  if (KANA.test(c)) return "ja";
  if (!WIDE_SHEET_LETTER.test(c) && !HALF_WIDTH_KANA.test(c)) return null;
  return language === "zh-cn" || language === "zh-tw" || language === "ko" ? language : "ja";
}

/** The letters of each East Asian character set, two bytes each: a character outside its own set is missing from the font. */
const EAST_ASIAN_SETS: Record<EastAsianFont, { encoding: string; trail: number }> = {
  "ja": { encoding: "euc-jp", trail: 0xa1 }, "zh-cn": { encoding: "gbk", trail: 0xa1 }, "zh-tw": { encoding: "big5", trail: 0x40 }, "ko": { encoding: "euc-kr", trail: 0xa1 },
};
const eastAsianLetters = new Map<EastAsianFont, ReadonlySet<string>>();
function eastAsianFontHas(font: EastAsianFont, c: string) {
  // Kana and Hangul are complete in their fonts; the older sets list only the common Hangul syllables.
  if (KANA.test(c) || HANGUL.test(c)) return true;
  let letters = eastAsianLetters.get(font);
  if (!letters) {
    const { encoding, trail } = EAST_ASIAN_SETS[font];
    const found = new Set<string>();
    try {
      const decoder = new TextDecoder(encoding);
      for (let lead = 0xa1; lead <= 0xfe; lead++) for (let second = trail; second <= 0xfe; second++) found.add(decoder.decode(Uint8Array.of(lead, second)));
    } catch {
      // A platform without this encoding: the font is taken to have the letter.
    }
    eastAsianLetters.set(font, letters = found);
  }
  return letters.size === 0 || letters.has(c);
}

/** Whether the PDF's own fonts have every letter of a line, with its accents or, with `plain`, without those they lack. */
function pdfCanWrite(value: string, language: string | undefined, plain = false) {
  return [...value].every((c) => {
    const font = eastAsianFont(c, language);
    return font ? eastAsianFontHas(font, c) : c === "?" || ((plain || inWinAnsi(c)) && pdfText(c) !== "?");
  });
}

/**
 * UCS-2 codes as a hex string, for the UCS2 encodings of the East Asian fonts: every UTF-16 code unit, so a letter
 * outside the Basic Multilingual Plane keeps both halves rather than leaving the string with a lone high surrogate.
 */
export const ucs2Hex = (value: string) => `<${Array.from({ length: value.length }, (_, i) => value.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0")).join("")}>`;

/**
 * A line of text as runs of Helvetica (/F1) and the East Asian fonts (/F2 ...): those letters cannot be written in
 * WinAnsi, so they go in their own font.
 */
function pdfTextRuns(value: string, size: string, language: string | undefined, fontKey: (font: EastAsianFont) => string) {
  const runs: Array<{ font: EastAsianFont | null; text: string }> = [];
  for (const c of value) {
    const font = eastAsianFont(c, language);
    const last = runs[runs.length - 1];
    if (last && last.font === font) last.text += c;
    else runs.push({ font, text: c });
  }
  return runs.map((run) => run.font ? `/${fontKey(run.font)} ${size} Tf ${ucs2Hex(run.text)} Tj` : `/F1 ${size} Tf (${pdfText(run.text)}) Tj`).join(" ");
}

/**
 * A document information string: plain when every letter is printable Latin-1 (where PDFDocEncoding and WinAnsi
 * agree), otherwise UTF-16BE, so Cyrillic, Greek, Polish, East Asian titles and dashes or quotes stay readable.
 */
function pdfInfoText(value: string) {
  if ([...value].every((c) => { const code = c.codePointAt(0)!; return (code >= 32 && code <= 126) || (code >= 160 && code <= 255); })) return `(${pdfText(value)})`;
  return `<FEFF${[...value].map((c) => c.charCodeAt(0) < 32 ? "" : [...Array(c.length).keys()].map((i) => c.charCodeAt(i).toString(16).toUpperCase().padStart(4, "0")).join("")).join("")}>`;
}

/**
 * Direct vector PDF download, using the same millimetre primitives as SVG: one page per sheet of `pages`.
 * `language`, the interface language, picks the font of the Han letters (Japanese, Simplified or Traditional Chinese, Korean).
 */
export function drawingToPdf(drawing: GeneratedDrawing, language?: string): Uint8Array {
  const pt = 72 / 25.4;
  const n = (mm: number) => number(mm * pt);
  const sheets = drawing.pages.length ? drawing.pages : [drawing];
  // Only the East Asian fonts a sheet has letters of, so other PDFs stay as they were.
  const used = new Set<EastAsianFont>();
  for (const sheet of sheets) for (const p of sheet.primitives) if (p.kind === "text" && !drawing.outlines?.has(p.text)) for (const c of p.text) { const font = eastAsianFont(c, language); if (font) used.add(font); }
  const fontsUsed = EAST_ASIAN_ORDER.filter((font) => used.has(font));
  const fontKey = (font: EastAsianFont) => `F${2 + fontsUsed.indexOf(font)}`;
  // Lines those fonts cannot write are drawn as outlines.
  const outlined = [...new Set(sheets.flatMap((sheet) => sheet.primitives.flatMap((p) => (p.kind === "text" && drawing.outlines?.has(p.text) ? [p.text] : []))))];
  const outlinedIndex = new Map(outlined.map((text, index) => [text, index]));
  const lineWidth = (text: string) => drawing.outlines?.get(text)?.width ?? sheetTextWidth(text);
  // 1 catalog, 2 pages, 3 font, 4 info, then a page and its content for each sheet, then three for each East Asian font, then the outlined lines.
  const pageId = (index: number) => 5 + index * 2;
  const fontId = (index: number) => pageId(sheets.length) + index * 3;
  const outlineKey = `F${2 + fontsUsed.length}`;
  const shapes = outlined.length ? outlinedLinesForPdf(outlined.map((text) => drawing.outlines!.get(text)!), fontId(fontsUsed.length), outlineKey) : null;
  const textLine = (p: Label, height: number) => {
    const x = n(p.at[0] - (p.anchor === "middle" ? lineWidth(p.text) * p.size / 2 : 0)), y = n(height - p.at[1]);
    const index = outlinedIndex.get(p.text);
    return shapes && index !== undefined ? shapes.draw(index, x, y, p.size * pt) : `BT 1 0 0 1 ${x} ${y} Tm ${pdfTextRuns(p.text, n(p.size), language, fontKey)} ET`;
  };
  const streams = sheets.map((sheet) => sheet.primitives.map((p) => p.kind === "line"
    ? `${n(p.width)} w [${(p.dash ?? []).map(n).join(" ")}] 0 d ${n(p.a[0])} ${n(sheet.height - p.a[1])} m ${n(p.b[0])} ${n(sheet.height - p.b[1])} l S`
    : textLine(p, sheet.height)).join("\n") + "\n");
  const fonts = ["/F1 3 0 R", ...fontsUsed.map((font, index) => `/${fontKey(font)} ${fontId(index)} 0 R`), ...(shapes?.fonts ? [shapes.fonts] : [])].join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>",
    `<< /Type /Pages /Kids [${sheets.map((_, index) => `${pageId(index)} 0 R`).join(" ")}] /Count ${sheets.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Title ${pdfInfoText(drawing.title)} /Creator (Layerling) >>`,
    ...sheets.flatMap((sheet, index) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(sheet.width)} ${n(sheet.height)}] /Resources << /Font << ${fonts} >>${shapes ? ` /XObject << ${shapes.resources} >>` : ""} >> /Contents ${pageId(index) + 1} 0 R >>`,
      `<< /Length ${streams[index]!.length} >>\nstream\n${streams[index]}endstream`,
    ]),
    ...fontsUsed.flatMap((key, index) => {
      const font = EAST_ASIAN_FONTS[key];
      return [
        `<< /Type /Font /Subtype /Type0 /BaseFont /${font.name}-${font.encoding} /Encoding /${font.encoding} /DescendantFonts [${fontId(index) + 1} 0 R] >>`,
        `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /${font.name} /CIDSystemInfo << /Registry (Adobe) /Ordering (${font.ordering}) /Supplement ${font.supplement} >> /FontDescriptor ${fontId(index) + 2} 0 R /DW 1000${font.widths} >>`,
        `<< /Type /FontDescriptor /FontName /${font.name} ${font.descriptor} >>`,
      ];
    }),
    ...(shapes?.objects ?? []),
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, i) => { offsets.push(output.length); output += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  output += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // One character per byte: everything is ASCII except the compressed outlines.
  return Uint8Array.from(output, (c) => c.charCodeAt(0));
}
