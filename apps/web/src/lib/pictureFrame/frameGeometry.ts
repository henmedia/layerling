/**
 * Picture frame (Discussion #2448): the body as a closed mesh. The moulding's cross-section is swept round the sight
 * opening's outline; at every station it is worked out anew with the outer edge's pattern, so the frame is one ring
 * without ends. Every outline is convex, so offsetting it outwards never folds over, and each corner of the outline
 * carries a mitre vector that puts a clean mitre into every profile by itself. Every point occurs once and every edge
 * has two triangles, so the kernel takes the mesh without repair.
 *
 * Frame of the numbers here: the outline lies in (x, y), counter-clockwise, starting at the middle of the bottom side;
 * the height z goes from the back (0) to the face. pictureFrameShape.ts turns it into the editor's frame.
 */

import { normalizePictureFrameSettings, pictureFrameDims, type NormalizedPictureFrameSettings, type PictureFrameDims, type PictureFrameEdge, type PictureFrameProfile, type PictureFrameSettings } from "@/lib/pictureFrame/frameSettings";

type Vec2 = [number, number];

/** The sight opening as a closed line with what the sweep needs at each corner. */
export type PictureFrameOutlinePath = {
  points: Vec2[];
  /** Length along the line up to each point; the last entry is the whole length. */
  cumulative: number[];
  /** Point + mitre * u lies at the distance u outside both edges that meet at the point. */
  miters: Vec2[];
  length: number;
};

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t: number, at: number, width: number) => smooth((t - at) / width + 0.5);
const mod = (a: number, m: number) => ((a % m) + m) % m;

/* ------------------------------------------------------------------ */
/* The outline                                                         */
/* ------------------------------------------------------------------ */

function pushArc(points: Vec2[], cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number) {
  for (let i = 1; i <= steps; i += 1) {
    const a = from + ((to - from) * i) / steps;
    points.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
}

/** The corner radius a rounded outline is built with: the stored one, within what the opening allows. */
export function pictureFrameCornerRadius(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims) {
  return Math.max(1, Math.min(settings.cornerRadius, dims.sightWidth / 2 - 0.5, dims.sightHeight / 2 - 0.5));
}

/** The sight opening of these settings as a line round it, counter-clockwise from the middle of the bottom side. */
export function pictureFrameOutline(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims): PictureFrameOutlinePath {
  const w = dims.sightWidth;
  const h = dims.sightHeight;
  const points: Vec2[] = [[0, -h / 2]];
  if (settings.outline === "rect") {
    points.push([w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]);
  } else if (settings.outline === "rounded") {
    const r = pictureFrameCornerRadius(settings, dims);
    const steps = Math.max(8, Math.ceil((r * Math.PI) / 2 / 1.5));
    points.push([w / 2 - r, -h / 2]);
    pushArc(points, w / 2 - r, -h / 2 + r, r, r, -Math.PI / 2, 0, steps);
    points.push([w / 2, h / 2 - r]);
    pushArc(points, w / 2 - r, h / 2 - r, r, r, 0, Math.PI / 2, steps);
    points.push([-w / 2 + r, h / 2]);
    pushArc(points, -w / 2 + r, h / 2 - r, r, r, Math.PI / 2, Math.PI, steps);
    points.push([-w / 2, -h / 2 + r]);
    pushArc(points, -w / 2 + r, -h / 2 + r, r, r, Math.PI, (3 * Math.PI) / 2, steps);
  } else if (settings.outline === "arch") {
    // Square at the bottom, a half circle on top (half an ellipse on a wide format, so the sides keep some height).
    const rx = w / 2;
    const ry = Math.min(w / 2, h * 0.6);
    const cy = h / 2 - ry;
    const steps = Math.max(24, Math.ceil((Math.PI * (rx + ry)) / 2 / 1.5));
    points.push([w / 2, -h / 2], [w / 2, cy]);
    pushArc(points, 0, cy, rx, ry, 0, Math.PI, steps);
    points.push([-w / 2, -h / 2]);
  } else {
    const rx = w / 2;
    const ry = h / 2;
    const perimeter = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    const steps = Math.max(96, Math.ceil(perimeter / 1.5));
    points.length = 0;
    for (let i = 0; i < steps; i += 1) {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / steps;
      points.push([rx * Math.cos(a), ry * Math.sin(a)]);
    }
  }
  // Double points (an arc's end on a straight line's start) go, and the last point is not the first again.
  const clean: Vec2[] = [];
  for (const point of points) {
    const last = clean[clean.length - 1];
    if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < 1e-6) continue;
    clean.push(point);
  }
  while (clean.length > 3 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) < 1e-6) clean.pop();
  const n = clean.length;
  const cumulative = [0];
  const normals: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = clean[i];
    const b = clean[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    cumulative.push(cumulative[i] + len);
    // Counter-clockwise, so outside lies to the right of the direction of travel.
    normals.push([(b[1] - a[1]) / len, -(b[0] - a[0]) / len]);
  }
  const miters: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const e0 = normals[(i - 1 + n) % n];
    const e1 = normals[i];
    const d = 1 + e0[0] * e1[0] + e0[1] * e1[1];
    miters.push([(e0[0] + e1[0]) / d, (e0[1] + e1[1]) / d]);
  }
  return { points: clean, cumulative, miters, length: cumulative[n] };
}

/* ------------------------------------------------------------------ */
/* The profile                                                         */
/* ------------------------------------------------------------------ */

/**
 * The profiles. The face's height over t (0 at the outer edge, 1 at the sight opening) is a share f(t) between its
 * lowest and highest point. breaks: places in t where the shape has a kink (a point always lies there); transition
 * widths are given in millimetres and turned into t by the moulding's width w.
 */
const PROFILE_SHAPES: Record<PictureFrameProfile, { f: (t: number, w: number) => number; curved: boolean; breaks: (w: number) => number[] }> = {
  flat: { f: () => 1, curved: false, breaks: () => [] },
  bevel: { f: (t) => 1 - t, curved: false, breaks: () => [] },
  rising: { f: (t) => t, curved: false, breaks: () => [] },
  cove: { f: (t) => 1 - Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))), curved: true, breaks: () => [] },
  bead: { f: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) * (2 * t - 1))), curved: true, breaks: () => [] },
  ogee: {
    // An S curve from high outside to low inside, ending in a small bead at the sight opening.
    f: (t) => (t < 0.8 ? 0.2 + 0.8 * (0.5 + 0.5 * Math.cos((Math.PI * t) / 0.8)) : 0.2 + 0.28 * Math.sin((Math.PI * (t - 0.8)) / 0.2)),
    curved: true,
    breaks: () => [0.8],
  },
  steps: {
    f: (t, w) => {
      const k = 0.35 / w;
      return 1 - 0.4 * ramp(t, 1 / 3, k) - 0.4 * ramp(t, 2 / 3, k);
    },
    curved: false,
    breaks: (w) => {
      const k = 0.175 / w;
      return [1 / 3 - k, 1 / 3 + k, 2 / 3 - k, 2 / 3 + k];
    },
  },
  astragal: {
    // A high rim outside, then a flat band, then a bead inside.
    f: (t, w) => {
      const k = 0.35 / w;
      const band = 1 - 0.45 * ramp(t, 0.14, k);
      if (t < 0.74) return band;
      return 0.55 + 0.4 * Math.sin((Math.PI * (t - 0.74)) / 0.26);
    },
    curved: true,
    breaks: (w) => {
      const k = 0.175 / w;
      return [0.14 - k, 0.14 + k, 0.74];
    },
  },
  channel: {
    f: (t) => (t < 0.15 || t > 0.85 ? 1 : 1 - 0.85 * Math.sin((Math.PI * (t - 0.15)) / 0.7)),
    curved: true,
    breaks: () => [0.15, 0.85],
  },
};

/** The moulding's deliberate corners, to keep separate curves either side of a step. */
export function pictureFrameProfileBreaks(profile: PictureFrameProfile, width: number) {
  return PROFILE_SHAPES[profile].breaks(width);
}

/** The places across the face, as t from the outer edge (0) to the sight opening (1), where the face is worked out. */
export function pictureFrameAcrossSamples(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims): number[] {
  const w = dims.faceWidth;
  const shape = PROFILE_SHAPES[settings.profile];
  const n = shape.curved ? 40 : 6;
  const set = new Set<number>();
  for (let i = 0; i <= n; i += 1) set.add(i / n);
  for (const b of pictureFrameProfileBreaks(settings.profile, w)) if (b > 0 && b < 1) set.add(b);
  const c = settings.edgeBreak;
  if (c > 0) for (const b of [c / w, 1 - c / w]) if (b > 0 && b < 1) set.add(b);
  for (const b of pictureFrameEdgeBreakClampBreaks(settings, dims)) if (b > 0 && b < 1) set.add(b);
  const list = [...set].sort((a, b) => a - b);
  // Places too close together are merged, so the face has no slivers.
  const out = [list[0]];
  for (const t of list.slice(1)) if (t - out[out.length - 1] > 0.02 / w) out.push(t);
  out[out.length - 1] = 1;
  return out;
}

function rawFaceHeight(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims, t: number, outerWidth: number) {
  const shape = PROFILE_SHAPES[settings.profile];
  const top = dims.height;
  const low = Math.max(dims.minFace, top - settings.relief);
  let v = Math.max(low + (top - low) * shape.f(t, dims.faceWidth), dims.minFace);
  const c = settings.edgeBreak;
  if (c > 0) {
    const fromOuter = t * outerWidth;
    const fromInner = (1 - t) * outerWidth;
    v -= Math.max(0, c - fromOuter) + Math.max(0, c - fromInner);
  }
  return v;
}

/** Places across the face where a large edgeBreak meets the rabbet-ceiling floor, creating a slope kink. */
export function pictureFrameEdgeBreakClampBreaks(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims): number[] {
  const c = settings.edgeBreak;
  const w = dims.faceWidth;
  if (!(c > 0) || !(w > 0)) return [];
  const floor = dims.rabbet + 0.4;
  if (dims.minFace - c >= floor - 1e-9) return [];
  const shape = PROFILE_SHAPES[settings.profile];
  const n = shape.curved ? 40 : 6;
  const set = new Set<number>();
  for (let i = 0; i <= n; i += 1) set.add(i / n);
  for (const b of pictureFrameProfileBreaks(settings.profile, w)) if (b > 0 && b < 1) set.add(b);
  for (const b of [c / w, 1 - c / w]) if (b > 0 && b < 1) set.add(b);
  const grid = [...set].sort((a, b) => a - b);
  const breaks: number[] = [];
  const limit = c / w + 1e-9;
  for (let i = 0; i < grid.length - 1; i += 1) {
    const a = grid[i];
    const b = grid[i + 1];
    if (a >= limit && b <= 1 - limit) continue;
    const da = rawFaceHeight(settings, dims, a, w) - floor;
    const db = rawFaceHeight(settings, dims, b, w) - floor;
    if ((da < -1e-9 && db > 1e-9) || (da > 1e-9 && db < -1e-9)) {
      let lo = a;
      let hi = b;
      let dlo = da;
      for (let step = 0; step < 48; step += 1) {
        const mid = (lo + hi) / 2;
        const dmid = rawFaceHeight(settings, dims, mid, w) - floor;
        if ((dlo < 0 && dmid < 0) || (dlo > 0 && dmid > 0)) {
          lo = mid;
          dlo = dmid;
        } else {
          hi = mid;
        }
      }
      breaks.push((lo + hi) / 2);
    }
  }
  return breaks;
}

/**
 * The face's height at t. outerWidth: the moulding's width at this station (wider where the outer edge's pattern
 * stands out). Never lower than the lip over the rabbet needs; only the chamfered edges may go below that at the rims.
 */
export function pictureFrameFaceHeight(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims, t: number, outerWidth: number) {
  return Math.max(rawFaceHeight(settings, dims, t, outerWidth), dims.rabbet + 0.4);
}

/**
 * The whole cross-section as a closed polygon (u, v), counter-clockwise: the rabbet's wall at the bottom, the outer
 * edge at the bottom, over the face from outside in, the lip at the sight opening, the rabbet's ceiling.
 */
export function pictureFrameCrossSection(settings: NormalizedPictureFrameSettings, dims: PictureFrameDims, ts: readonly number[], outerWidth: number): Vec2[] {
  const polygon: Vec2[] = [[dims.lipU, 0], [outerWidth, 0]];
  for (const t of ts) polygon.push([outerWidth * (1 - t), pictureFrameFaceHeight(settings, dims, t, outerWidth)]);
  polygon.push([0, dims.rabbet], [dims.lipU, dims.rabbet]);
  return polygon;
}

/* ------------------------------------------------------------------ */
/* The outer edge                                                      */
/* ------------------------------------------------------------------ */

/** How far the outer edge stands out at the length s along the outline; the count is rounded so the pattern closes. */
export function pictureFrameEdgeFunction(edge: PictureFrameEdge, amplitude: number, pitch: number, length: number): (s: number) => number {
  if (edge === "plain" || !(amplitude > 0)) return () => 0;
  const count = Math.max(3, Math.round(length / pitch));
  const period = length / count;
  const phase = (s: number) => mod(s / period, 1);
  switch (edge) {
    case "waves":
      return (s) => amplitude * (0.5 - 0.5 * Math.cos((2 * Math.PI * s) / period));
    case "scallops":
      return (s) => amplitude * Math.sqrt(Math.max(0, 1 - (2 * phase(s) - 1) ** 2));
    case "pearls":
      return (s) => amplitude * Math.pow(Math.max(0, 1 - (2 * phase(s) - 1) ** 2), 0.35);
    case "zigzag":
      return (s) => amplitude * Math.abs(mod(s / period + 0.5, 1) - 0.5) * 2;
    default:
      return () => 0;
  }
}

/* ------------------------------------------------------------------ */
/* The sweep                                                           */
/* ------------------------------------------------------------------ */

/** The stations round the outline: every corner, and with a patterned edge more in between, `step` apart at most. */
function stationList(outline: PictureFrameOutlinePath, step: number): { s: number; corner: number }[] {
  const list: { s: number; corner: number }[] = [];
  const n = outline.points.length;
  for (let i = 0; i < n; i += 1) {
    const s0 = outline.cumulative[i];
    const s1 = outline.cumulative[i + 1];
    list.push({ s: s0, corner: i });
    if (step > 0) {
      const count = Math.floor((s1 - s0) / step);
      for (let k = 1; k < count; k += 1) {
        const s = s0 + ((s1 - s0) * k) / count;
        if (s1 - s > step * 0.4) list.push({ s, corner: -1 });
      }
    }
  }
  return list;
}

/** Most stations a patterned edge gets round the frame: a huge frame is drawn a little coarser, not with a million triangles. */
const MAX_EDGE_STATIONS = 6000;

export type PictureFrameMesh = {
  /** Points (x, y, z), three numbers each: the outline in (x, y), the height in z from the back at 0. */
  positions: Float32Array;
  /** Triangles, three point indices each, wound counter-clockwise seen from outside. */
  indices: Uint32Array;
  dims: PictureFrameDims;
};

/** The frame of these settings as one closed ring, in the generator's frame (see the top of this file). */
export function pictureFrameMesh(input?: PictureFrameSettings | null): PictureFrameMesh {
  const settings = normalizePictureFrameSettings(input);
  const dims = pictureFrameDims(settings);
  const outline = pictureFrameOutline(settings, dims);
  const ts = pictureFrameAcrossSamples(settings, dims);
  const edge = pictureFrameEdgeFunction(settings.edge, dims.edgeAmplitude, settings.edgePitch, outline.length);
  const stations = stationList(outline, settings.edge === "plain" ? 0 : Math.max(Math.min(0.75, settings.edgePitch / 16), outline.cumulative[outline.cumulative.length - 1] / MAX_EDGE_STATIONS));
  const ring = ts.length + 4;
  const count = stations.length;
  const positions = new Float32Array(count * ring * 3);
  let o = 0;
  for (const station of stations) {
    const { s, corner } = station;
    let point: Vec2;
    let offset: Vec2;
    if (corner >= 0) {
      point = outline.points[corner];
      offset = outline.miters[corner];
    } else {
      // Between two corners the station lies on a straight piece of the outline, and moves out along its normal.
      let i = 0;
      while (outline.cumulative[i + 1] < s) i += 1;
      const a = outline.points[i];
      const b = outline.points[(i + 1) % outline.points.length];
      const len = outline.cumulative[i + 1] - outline.cumulative[i];
      const k = (s - outline.cumulative[i]) / len;
      point = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
      offset = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    }
    const outerWidth = dims.faceWidth + edge(s);
    for (const [u, v] of pictureFrameCrossSection(settings, dims, ts, outerWidth)) {
      positions[o++] = point[0] + offset[0] * u;
      positions[o++] = point[1] + offset[1] * u;
      positions[o++] = v;
    }
  }
  const indices = new Uint32Array(count * ring * 6);
  let k = 0;
  for (let i = 0; i < count; i += 1) {
    const a = i * ring;
    const b = ((i + 1) % count) * ring;
    for (let j = 0; j < ring; j += 1) {
      const j1 = (j + 1) % ring;
      indices[k++] = a + j;
      indices[k++] = b + j1;
      indices[k++] = b + j;
      indices[k++] = a + j;
      indices[k++] = a + j1;
      indices[k++] = b + j1;
    }
  }
  if (signedVolume(positions, indices) < 0) {
    for (let t = 0; t < indices.length; t += 3) {
      const swap = indices[t + 1];
      indices[t + 1] = indices[t + 2];
      indices[t + 2] = swap;
    }
  }
  return { positions, indices, dims };
}

/** The volume enclosed by a closed mesh; negative when its triangles face inwards. */
export function signedVolume(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let volume = 0;
  for (let k = 0; k < indices.length; k += 3) {
    const a = indices[k] * 3;
    const b = indices[k + 1] * 3;
    const c = indices[k + 2] * 3;
    volume += positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1])
      - positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c])
      + positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  return volume / 6;
}
