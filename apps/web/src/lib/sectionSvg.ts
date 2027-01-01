import { colorWithoutName } from "@/lib/cssColorNames";
import { weldOnGrid } from "@/lib/gridWeld";
import { sectionAxisLetter, sectionMeshMovedOn, type SectionPlaneAxis } from "@/lib/sectionView";

/**
 * Der Schnitt als SVG: die Umrisse, die eine Ebene quer zu X, Y oder Z aus den
 * Koerpern schneidet, im Massstab 1:1 in Millimetern - fuer Laser, Plotter,
 * Schablonen und Dichtungen.
 *
 * Die Koerper kommen aus dem Export (sichtbar, ohne Loecher, Gruppen
 * verrechnet), nicht vom Bildschirm. Geschnitten wird ueber die Topologie des
 * Netzes: jeder Schnittpunkt sitzt auf einer Kante, und zwei Dreiecke, die
 * sich eine Kante teilen, teilen sich auch diesen Punkt. Aneinandergehaengt
 * wird deshalb ueber die Kante, nicht ueber Abstaende - bei einem dichten Netz
 * ergibt das immer geschlossene Umrisse, auch wo Ecken genau auf der Ebene
 * liegen.
 */

export type SectionMesh = {
  vertices: ReadonlyArray<readonly [number, number, number]>;
  faces: ReadonlyArray<readonly [number, number, number]>;
};

export type SectionPoint = { u: number; v: number };

export type SectionLoop = { points: SectionPoint[]; closed: boolean };

export type SectionBody = {
  name: string;
  color: string;
  loops: SectionLoop[];
  /** The body is see-through in the 3D view; its filled cut face is then see-through too (#575). */
  seeThrough?: boolean;
  /** Top-level shape id(s) owning this cut body, used to preview hovered colours on section caps. */
  ownerIds?: readonly string[];
  /** A group in several colours: the same cut, divided among the colours of its parts (lib/sectionPartColors.ts). */
  pieces?: readonly { color: string; loops: SectionLoop[]; cap?: { points: SectionPoint[]; triangles: number[] } }[];
};

const AXIS_INDEX: Record<SectionPlaneAxis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

/** Woher man auf den Schnitt schaut - wie die Seiten des Ansichtswuerfels. */
export const SECTION_VIEW_FACE: Record<SectionPlaneAxis, "right" | "top" | "front"> = { x: "right", y: "top", z: "front" };

/**
 * Ein Punkt der Schnittebene auf dem Blatt, u nach rechts, v nach unten:
 * X-Schnitt von rechts gesehen (vorn liegt links), Y-Schnitt von oben (vorn
 * liegt unten, wie im Skizzenmodus), Z-Schnitt von vorn.
 */
export function projectSectionPoint(point: readonly [number, number, number], axis: SectionPlaneAxis): SectionPoint {
  const [x, y, z] = point;
  if (axis === "x") return { u: -z, v: -y };
  if (axis === "y") return { u: x, v: z };
  return { u: x, v: -y };
}

const WELD_GRID = 1e-5;
/** How far from the plane a corner may lie and still be on it: what 32-bit corners some hundred millimetres out come to. */
const ON_PLANE = 5e-5;

const SLAB_MIN_TRIANGLES = 4096;
const SLAB_COUNT = 128;
const SLAB_MAX_MULTIPLIER = 8;

type AxisSlabs = {
  min: number;
  max: number;
  scale: number;
  offsets: Uint32Array;
  faces: Uint32Array;
};

type WeldedSectionMesh = {
  coords: Float64Array;
  vertexCount: number;
  indices: Uint32Array;
  bounds: readonly [number, number, number, number, number, number];
  slabs: [AxisSlabs | null | undefined, AxisSlabs | null | undefined, AxisSlabs | null | undefined];
};

/** Gleiche Lagen zu einer Ecke zusammenfassen - Netze aus STL oder je Flaeche getrennten Ecken teilen sonst keine Kanten. */
const weldedMeshes = new WeakMap<SectionMesh, WeldedSectionMesh>();

function weldMesh(mesh: SectionMesh): WeldedSectionMesh {
  // Welded once per mesh: the section slider slices the same cached meshes at every step, and welding them again each
  // time was most of a step's time on large meshes (Antigravity round 33). Nothing writes into the result.
  const kept = weldedMeshes.get(mesh);
  if (kept) return kept;
  const result = weldMeshNow(mesh);
  weldedMeshes.set(mesh, result);
  return result;
}

function weldMeshNow(mesh: SectionMesh): WeldedSectionMesh {
  // Numbers, not a text key per corner (lib/gridWeld.ts): the same corners, in the same order.
  const welded = weldOnGrid(mesh.vertices, WELD_GRID);
  const remap = welded.ids;
  const vertexCount = welded.first.length;
  const coords = new Float64Array(vertexCount * 3);
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < vertexCount; i++) {
    const v = mesh.vertices[welded.first[i]];
    const x = v[0], y = v[1], z = v[2];
    coords[i * 3] = x;
    coords[i * 3 + 1] = y;
    coords[i * 3 + 2] = z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  // Flat triples in the original face order preserve winding and the path at branches.
  const indices = new Uint32Array(mesh.faces.length * 3);
  let length = 0;
  for (const face of mesh.faces) {
    const a = remap[face[0]], b = remap[face[1]], c = remap[face[2]];
    // A corner that is not there would be written as 0, the first point: such a face is left out.
    if (a === undefined || b === undefined || c === undefined || a === b || b === c || c === a) continue;
    indices[length++] = a;
    indices[length++] = b;
    indices[length++] = c;
  }
  return {
    coords,
    vertexCount,
    indices: indices.subarray(0, length),
    bounds: [minX, maxX, minY, maxY, minZ, maxZ],
    slabs: [undefined, undefined, undefined],
  };
}

function axisSlabsFor(welded: WeldedSectionMesh, component: 0 | 1 | 2): AxisSlabs | null {
  const existing = welded.slabs[component];
  if (existing !== undefined) return existing;
  const { coords, vertexCount, indices } = welded;
  const triCount = (indices.length / 3) | 0;
  if (triCount < SLAB_MIN_TRIANGLES) {
    welded.slabs[component] = null;
    return null;
  }
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < vertexCount; i++) {
    const v = coords[i * 3 + component];
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    welded.slabs[component] = null;
    return null;
  }
  const scale = SLAB_COUNT / (max - min);
  const maxEntries = triCount * SLAB_MAX_MULTIPLIER;
  const counts = new Uint32Array(SLAB_COUNT);
  let total = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const va = coords[indices[i] * 3 + component];
    const vb = coords[indices[i + 1] * 3 + component];
    const vc = coords[indices[i + 2] * 3 + component];
    const lo = va < vb ? (va < vc ? va : vc) : (vb < vc ? vb : vc);
    const hi = va > vb ? (va > vc ? va : vc) : (vb > vc ? vb : vc);
    if (lo === hi) continue;
    let b0 = Math.floor((lo - min) * scale);
    let b1 = Math.floor((hi - min) * scale);
    if (b0 < 0) b0 = 0;
    else if (b0 >= SLAB_COUNT) b0 = SLAB_COUNT - 1;
    if (b1 < 0) b1 = 0;
    else if (b1 >= SLAB_COUNT) b1 = SLAB_COUNT - 1;
    total += b1 - b0 + 1;
    if (total > maxEntries) {
      welded.slabs[component] = null;
      return null;
    }
    for (let b = b0; b <= b1; b++) counts[b]++;
  }
  const offsets = new Uint32Array(SLAB_COUNT + 1);
  for (let b = 0; b < SLAB_COUNT; b++) offsets[b + 1] = offsets[b] + counts[b];
  const cursor = new Uint32Array(offsets.subarray(0, SLAB_COUNT));
  const faces = new Uint32Array(total);
  for (let i = 0; i < indices.length; i += 3) {
    const va = coords[indices[i] * 3 + component];
    const vb = coords[indices[i + 1] * 3 + component];
    const vc = coords[indices[i + 2] * 3 + component];
    const lo = va < vb ? (va < vc ? va : vc) : (vb < vc ? vb : vc);
    const hi = va > vb ? (va > vc ? va : vc) : (vb > vc ? vb : vc);
    if (lo === hi) continue;
    let b0 = Math.floor((lo - min) * scale);
    let b1 = Math.floor((hi - min) * scale);
    if (b0 < 0) b0 = 0;
    else if (b0 >= SLAB_COUNT) b0 = SLAB_COUNT - 1;
    if (b1 < 0) b1 = 0;
    else if (b1 >= SLAB_COUNT) b1 = SLAB_COUNT - 1;
    for (let b = b0; b <= b1; b++) faces[cursor[b]++] = i;
  }
  const built: AxisSlabs = { min, max, scale, offsets, faces };
  welded.slabs[component] = built;
  return built;
}

function cross(o: SectionPoint, a: SectionPoint, b: SectionPoint) {
  return (a.u - o.u) * (b.v - o.v) - (a.v - o.v) * (b.u - o.u);
}

/** Doppelte Punkte und Punkte auf einer Geraden raus - eine Quaderwand ist dann wieder ein Strich, kein Dutzend. */
export function tidyLoop(points: SectionPoint[], closed: boolean): SectionPoint[] {
  const distinct: SectionPoint[] = [];
  for (const point of points) {
    const last = distinct[distinct.length - 1];
    if (!last || Math.hypot(point.u - last.u, point.v - last.v) > 1e-7) distinct.push(point);
  }
  if (closed && distinct.length > 1) {
    const first = distinct[0];
    const last = distinct[distinct.length - 1];
    if (Math.hypot(first.u - last.u, first.v - last.v) <= 1e-7) distinct.pop();
  }
  if (distinct.length < 3) return distinct;
  // Each point is held against the last point kept before it (the loop's last point for the first one) and the point
  // after it (the first one kept for the last point), as cleanDxfLoop in dxfExport.ts does. Held against its first
  // neighbours instead, every point of a finely meshed gentle arc passed at once and the arc became its chord; a
  // closed loop keeps at least three points.
  let changed = true;
  let result = distinct;
  while (changed && result.length > (closed ? 3 : 2)) {
    changed = false;
    const total = result.length;
    const next: SectionPoint[] = [];
    for (let index = 0; index < total; index += 1) {
      const point = result[index];
      const isEnd = !closed && (index === 0 || index === total - 1);
      const roomLeft = !closed || next.length + total - index - 1 >= 3;
      if (!isEnd && roomLeft) {
        const prev = next.length > 0 ? next[next.length - 1] : result[total - 1];
        const after = index + 1 < total ? result[index + 1] : next[0];
        const span = Math.hypot(after.u - prev.u, after.v - prev.v);
        const onLine = span > 0 && Math.abs(cross(prev, point, after)) / span < 1e-6
          && (point.u - prev.u) * (after.u - point.u) + (point.v - prev.v) * (after.v - point.v) >= 0;
        if (onLine) {
          changed = true;
          continue;
        }
      }
      next.push(point);
    }
    result = next;
  }
  return result;
}

export function loopArea(points: readonly SectionPoint[]) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    area += a.u * b.v - b.u * a.v;
  }
  return area / 2;
}

/**
 * Die Umrisse eines Netzes in der Ebene `axis = offset`. Eine Ecke genau auf
 * der Ebene zaehlt zur oberen Seite; so schneidet jedes Dreieck die Ebene in
 * genau zwei Kanten oder gar nicht, und kein Umriss reisst an ihr ab.
 */
export function sliceMeshContours(mesh: SectionMesh, axis: SectionPlaneAxis, offset: number): SectionLoop[] {
  // A cut that moves with the camera slices the mesh kept from an earlier step, `by` further along (sectionMeshInFrame).
  const movedOn = sectionMeshMovedOn(mesh);
  return movedOn
    ? sliceWelded(weldMesh(movedOn.moved as SectionMesh), axis, offset + movedOn.by[AXIS_INDEX[axis]], movedOn.by)
    : sliceWelded(weldMesh(mesh), axis, offset, null);
}

const SAFE_PAIR_STRIDE = 67_108_864;

/** `by`: what is taken off the outlines' points, for a mesh that lies that far ahead of the frame they are wanted in. */
function sliceWelded(welded: WeldedSectionMesh, axis: SectionPlaneAxis, offset: number, by: readonly [number, number, number] | null): SectionLoop[] {
  const { coords, vertexCount, indices, bounds } = welded;
  if (indices.length === 0) return [];
  const component = AXIS_INDEX[axis];
  const axisMin = bounds[component * 2];
  const axisMax = bounds[component * 2 + 1];
  // A corner of a turned body lies on the plane only to rounding: within that it counts as on it, so a face in the
  // plane is cut whole or not at all. Taken corner by corner, half of its triangles were cut and half were not.
  // Never more than a hundredth of the body's own height, or a very thin one far out would be missed or cut beside it.
  const level = offset - Math.min(Math.max(ON_PLANE, 1e-7 * Math.max(Math.abs(axisMin), Math.abs(axisMax))), (axisMax - axisMin) * 0.01);
  if (level <= axisMin || level > axisMax) return [];
  const slabs = axisSlabsFor(welded, component);
  if (slabs && (level <= slabs.min || level > slabs.max)) return [];
  const numericEdgeKeys = vertexCount <= SAFE_PAIR_STRIDE;
  const crossingIdByEdge = new Map<number | string, number>();
  const crossingCoords: number[] = [];
  let crossingCount = 0;
  const crossingPoint = (a: number, b: number) => {
    // Immer von derselben Ecke aus rechnen, damit beide Dreiecke der Kante
    // bitgenau denselben Punkt bekommen.
    const from = a < b ? a : b;
    const to = a < b ? b : a;
    const key = numericEdgeKeys ? from * vertexCount + to : `${from}_${to}`;
    let id = crossingIdByEdge.get(key);
    if (id === undefined) {
      id = crossingCount++;
      crossingIdByEdge.set(key, id);
      const f3 = from * 3;
      const t3 = to * 3;
      const p0 = coords[f3], p1 = coords[f3 + 1], p2 = coords[f3 + 2];
      const q0 = coords[t3], q1 = coords[t3 + 1], q2 = coords[t3 + 2];
      const d = coords[f3 + component] - offset;
      const t = Math.min(1, Math.max(0, d / (d - (coords[t3 + component] - offset))));
      crossingCoords.push(p0 + (q0 - p0) * t, p1 + (q1 - p1) * t, p2 + (q2 - p2) * t);
    }
    return id;
  };

  // Je Dreieck ein Stueck von der Kante, an der der Rand nach oben fuehrt, zu
  // der, an der er wieder nach unten geht. Bei gleichsinnig umlaufenden
  // Dreiecken laufen dann alle Stuecke eines Umrisses in dieselbe Richtung.
  const nextByStart: Array<number[] | undefined> = [];
  const piecesFrom: number[] = [];
  const piecesTo: number[] = [];
  const visitTriangle = (i: number, aboveA: number, aboveB: number, aboveC: number) => {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    // The isolated vertex and its two neighbours in winding order.
    const lone = aboveB === aboveC ? a : aboveC === aboveA ? b : c;
    const prev = lone === a ? c : lone === b ? a : b;
    const next = lone === a ? b : lone === b ? c : a;
    const entering = (lone === a ? aboveA : lone === b ? aboveB : aboveC) !== 0;
    const up = crossingPoint(lone, entering ? prev : next);
    const down = crossingPoint(lone, entering ? next : prev);
    piecesFrom.push(up);
    piecesTo.push(down);
    const list = nextByStart[up];
    if (list) list.push(down);
    else nextByStart[up] = [down];
  };
  if (slabs) {
    let slab = Math.floor((level - slabs.min) * slabs.scale);
    if (slab < 0) slab = 0;
    else if (slab >= SLAB_COUNT) slab = SLAB_COUNT - 1;
    const start = slabs.offsets[slab];
    const end = slabs.offsets[slab + 1];
    const faces = slabs.faces;
    for (let k = start; k < end; k++) {
      const i = faces[k];
      const aboveA = coords[indices[i] * 3 + component] >= level ? 1 : 0;
      const aboveB = coords[indices[i + 1] * 3 + component] >= level ? 1 : 0;
      const aboveC = coords[indices[i + 2] * 3 + component] >= level ? 1 : 0;
      if (aboveA === aboveB && aboveB === aboveC) continue;
      visitTriangle(i, aboveA, aboveB, aboveC);
    }
  } else {
    // Classify each welded point once. A byte per corner keeps the face walk local
    // even when an import scatters neighbouring triangles all over the file.
    const above = new Uint8Array(vertexCount);
    for (let i = 0; i < vertexCount; i++) above[i] = coords[i * 3 + component] >= level ? 1 : 0;
    for (let i = 0; i < indices.length; i += 3) {
      const aboveA = above[indices[i]];
      const aboveB = above[indices[i + 1]];
      const aboveC = above[indices[i + 2]];
      if (aboveA === aboveB && aboveB === aboveC) continue;
      visitTriangle(i, aboveA, aboveB, aboveC);
    }
  }

  if (piecesFrom.length === 0) return [];
  const loops: SectionLoop[] = [];
  const numericPieceKeys = crossingCount <= SAFE_PAIR_STRIDE;
  const used = new Set<number | string>();
  const pieceKey = (from: number, to: number) => (numericPieceKeys ? from * crossingCount + to : `${from}>${to}`);
  const takeNext = (from: number) => {
    const options = nextByStart[from];
    if (!options) return null;
    for (let i = 0; i < options.length; i += 1) {
      const candidate = options[i];
      const key = pieceKey(from, candidate);
      if (!used.has(key)) {
        used.add(key);
        return candidate;
      }
    }
    return null;
  };
  let prevByEnd: Array<number[] | undefined> | null = null;
  const takePrev = (to: number) => {
    if (!prevByEnd) {
      prevByEnd = [];
      for (let i = 0; i < piecesFrom.length; i += 1) {
        const end = piecesTo[i];
        const list = prevByEnd[end];
        if (list) list.push(piecesFrom[i]);
        else prevByEnd[end] = [piecesFrom[i]];
      }
    }
    const options = prevByEnd[to];
    if (!options) return null;
    for (let i = 0; i < options.length; i += 1) {
      const candidate = options[i];
      const key = pieceKey(candidate, to);
      if (!used.has(key)) {
        used.add(key);
        return candidate;
      }
    }
    return null;
  };
  const bx = by ? by[0] : 0;
  const byVal = by ? by[1] : 0;
  const bz = by ? by[2] : 0;
  const emitLoop = (ordered: readonly number[], closed: boolean) => {
    const points = new Array<SectionPoint>(ordered.length);
    for (let i = 0; i < ordered.length; i += 1) {
      const base = ordered[i] * 3;
      const x = by ? crossingCoords[base] - bx : crossingCoords[base];
      const y = by ? crossingCoords[base + 1] - byVal : crossingCoords[base + 1];
      const z = by ? crossingCoords[base + 2] - bz : crossingCoords[base + 2];
      points[i] = axis === "x" ? { u: -z, v: -y } : axis === "y" ? { u: x, v: z } : { u: x, v: -y };
    }
    const tidy = tidyLoop(points, closed);
    if (closed ? tidy.length >= 3 && Math.abs(loopArea(tidy)) > 1e-6 : tidy.length >= 2) {
      loops.push({ points: tidy, closed });
    }
  };
  for (let p = 0; p < piecesFrom.length; p += 1) {
    const from0 = piecesFrom[p];
    const to0 = piecesTo[p];
    const firstKey = pieceKey(from0, to0);
    if (used.has(firstKey)) continue;
    used.add(firstKey);
    const keys = [from0, to0];
    let closed = false;
    for (;;) {
      const tail = keys[keys.length - 1];
      if (tail === keys[0]) {
        keys.pop();
        closed = true;
        break;
      }
      const to = takeNext(tail);
      if (to === null) break;
      keys.push(to);
    }
    let ordered: readonly number[] = keys;
    if (!closed) {
      // An open mesh may start mid-contour depending on triangle order; walk backwards from the start so one open
      // boundary stays one continuous polyline instead of breaking into disconnected subpaths.
      const prefix: number[] = [];
      let head = keys[0];
      for (;;) {
        const from = takePrev(head);
        if (from === null) break;
        prefix.push(from);
        head = from;
      }
      // A closed outline the open line only touches (a box with a sheet standing out from one edge) stays an outline
      // of its own: wherever the line comes back to a point it has been at, the way round is taken out.
      const line: number[] = [];
      const placeOf = new Map<number, number>();
      for (const key of prefix.reverse().concat(keys)) {
        const place = placeOf.get(key);
        if (place !== undefined) {
          const ring = line.splice(place);
          for (const passed of ring) placeOf.delete(passed);
          emitLoop(ring, true);
        }
        placeOf.set(key, line.length);
        line.push(key);
      }
      ordered = line;
    }
    emitLoop(ordered, closed);
  }
  return loops;
}

function svgNumber(value: number) {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function xmlEscape(value: string) {
  // Control characters and U+FFFE/U+FFFF non-characters are not allowed in XML 1.0; a design name with one made the file unreadable (as svgExport).
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function safeStrokeColor(value: string) {
  const trimmed = colorWithoutName(value).trim();
  return /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgb|hsl)a?\([\d.,%\s/+-]+\))$/i.test(trimmed) ? trimmed : "#0098c7";
}

export type SectionSvgResult = {
  svg: string;
  loopCount: number;
  openCount: number;
  bodyCount: number;
  width: number;
  height: number;
};

const SHEET_MARGIN = 2;

/**
 * Das Blatt: Breite und Hoehe in mm, das viewBox in denselben Millimetern,
 * also 1:1. Jeder Koerper ist ein Pfad in seiner Farbe (Lasersoftware macht
 * aus Strichfarben Ebenen), ohne Fuellung - eine Fuellung liest LightBurn
 * und Co. sonst als Gravur. Bohrungen liegen im selben Pfad und bleiben mit
 * evenodd auch beim Fuellen in einem anderen Programm frei.
 */
export function sectionSvgDocument(bodies: readonly SectionBody[], axis: SectionPlaneAxis, offset: number, title: string): SectionSvgResult | null {
  const drawn = bodies.filter((body) => body.loops.length > 0);
  if (drawn.length === 0) return null;
  let minU = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  drawn.forEach((body) => body.loops.forEach((loop) => loop.points.forEach((point) => {
    minU = Math.min(minU, point.u);
    maxU = Math.max(maxU, point.u);
    minV = Math.min(minV, point.v);
    maxV = Math.max(maxV, point.v);
  })));
  const width = maxU - minU + SHEET_MARGIN * 2;
  const height = maxV - minV + SHEET_MARGIN * 2;
  const viewU = minU - SHEET_MARGIN;
  const viewV = minV - SHEET_MARGIN;
  const face = SECTION_VIEW_FACE[axis];
  const paths = drawn.map((body, index) => {
    const d = body.loops
      .map((loop) => `M${loop.points.map((point) => `${svgNumber(point.u)} ${svgNumber(point.v)}`).join(" L")}${loop.closed ? " Z" : ""}`)
      .join(" ");
    return `  <path id="body-${index + 1}" d="${d}" fill="none" fill-rule="evenodd" stroke="${safeStrokeColor(body.color)}" stroke-width="0.1" stroke-linejoin="round"><title>${xmlEscape(body.name)}</title></path>`;
  });
  const loopCount = drawn.reduce((sum, body) => sum + body.loops.length, 0);
  const openCount = drawn.reduce((sum, body) => sum + body.loops.filter((loop) => !loop.closed).length, 0);
  const svg = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${svgNumber(width)}mm" height="${svgNumber(height)}mm" viewBox="${svgNumber(viewU)} ${svgNumber(viewV)} ${svgNumber(width)} ${svgNumber(height)}">`,
    `  <title>${xmlEscape(title)}</title>`,
    `  <desc>layerling section at ${sectionAxisLetter(axis)} = ${svgNumber(offset)} mm, seen from the ${face}, scale 1:1 in millimetres</desc>`,
    ...paths,
    "</svg>",
    "",
  ].join("\n");
  return { svg, loopCount, openCount, bodyCount: drawn.length, width, height };
}

/**
 * Where the SVG export cuts for the footprint on the workplane (#692): a hair above the workplane, so a flat bottom
 * standing on it is cut through rather than along, and a part reaching below it is cut where it passes through (#727).
 * When no body reaches through the workplane (all above it, all below it), the cut is a hair above the lowest point
 * instead. Null when there is nothing to cut.
 */
export const FOOTPRINT_CUT_HEIGHT = 0.01;

export function footprintCutOffset(meshes: readonly SectionMesh[]): number | null {
  let lowest = Number.POSITIVE_INFINITY;
  let highest = Number.NEGATIVE_INFINITY;
  meshes.forEach((mesh) => mesh.vertices.forEach((vertex) => {
    if (vertex[1] < lowest) lowest = vertex[1];
    if (vertex[1] > highest) highest = vertex[1];
  }));
  if (!Number.isFinite(lowest)) return null;
  const aboveWorkplane = FOOTPRINT_CUT_HEIGHT;
  const reachesThrough = lowest <= aboveWorkplane && highest > aboveWorkplane;
  return reachesThrough ? aboveWorkplane : lowest + FOOTPRINT_CUT_HEIGHT;
}
