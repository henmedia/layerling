import * as THREE from "three";

/*
 * The curved cone (#1211): a cone whose side bends, from the bottom circle up to a smaller top
 * circle. Inward it becomes a trumpet like a pseudosphere, outward a dome with a flat top. Its
 * section is the quadratic Bezier curve from the bottom rim to the top rim; the control point
 * moves from the middle of the straight side (no bend) to the corner of the box the two ends span,
 * so the side never reaches past the bottom circle nor above the top. The display mesh, the
 * boolean mesh and the exact body (cadProfileExtrusion.ts) all take the section from here.
 */

/** The top's diameter as a share of the bottom's: 0 is a point, 1 a cylinder. */
export const DEFAULT_CURVED_CONE_TOP = 0.25;
/** How far the side bends: -1 fully inward (a trumpet), 0 straight, 1 fully outward (a dome). */
export const DEFAULT_CURVED_CONE_BEND = -0.8;
/** Corners round the display mesh when the side count follows the size. */
export const CURVED_CONE_RINGS = 48;

export function normalizeCurvedConeTop(value: number | undefined) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value as number)) : DEFAULT_CURVED_CONE_TOP;
}

export function normalizeCurvedConeBend(value: number | undefined) {
  return Number.isFinite(value) ? Math.min(1, Math.max(-1, value as number)) : DEFAULT_CURVED_CONE_BEND;
}

/** The section of the side in the plane through the axis: from the bottom rim (base, 0) to the top rim (top, height), and the control point. */
export function curvedConeSection(width: number, height: number, top: number | undefined, bend: number | undefined) {
  const safeWidth = Number.isFinite(width) ? width : 0;
  const safeHeight = Math.max(0.001, Number.isFinite(height) ? height : 0);
  const base = Math.max(0.001, safeWidth / 2);
  const topRadius = base * normalizeCurvedConeTop(top);
  const amount = normalizeCurvedConeBend(bend);
  const middle = { x: (base + topRadius) / 2, z: safeHeight / 2 };
  // Inward the side first runs in along the bottom, outward it first rises along the bottom's rim.
  const corner = amount < 0 ? { x: topRadius, z: 0 } : { x: base, z: safeHeight };
  const share = Math.abs(amount);
  const control = { x: middle.x + (corner.x - middle.x) * share, z: middle.z + (corner.z - middle.z) * share };
  return { base, top: topRadius, height: safeHeight, control };
}

type Section = ReturnType<typeof curvedConeSection>;

function sectionPoint(section: Section, s: number) {
  const a = (1 - s) * (1 - s);
  const b = 2 * (1 - s) * s;
  const c = s * s;
  return { r: a * section.base + b * section.control.x + c * section.top, y: b * section.control.z + c * section.height };
}

function sectionTangent(section: Section, s: number) {
  return {
    r: 2 * (1 - s) * (section.control.x - section.base) + 2 * s * (section.top - section.control.x),
    y: 2 * (1 - s) * section.control.z + 2 * s * (section.height - section.control.z),
  };
}

/** How many height rings the curved side needs: 1 when straight or cylindrical, up to CURVED_CONE_RINGS as the curve bends. */
export function curvedConeRings(section: Section, stretch = 1): number {
  const dr = section.top - section.base;
  const chord = Math.hypot(dr, section.height);
  if (!(chord > 1e-9)) return 1;
  const cross = Math.abs((section.control.x - section.base) * section.height - section.control.z * dr);
  const sagitta = (0.5 * cross * Math.max(1, stretch)) / chord;
  if (!(sagitta > 1e-6)) return 1;
  const t0 = sectionTangent(section, 1e-6);
  const t1 = sectionTangent(section, 1 - 1e-6);
  const len0 = Math.hypot(t0.r, t0.y);
  const len1 = Math.hypot(t1.r, t1.y);
  const dot = len0 > 1e-9 && len1 > 1e-9 ? Math.min(1, Math.max(-1, (t0.r * t1.r + t0.y * t1.y) / (len0 * len1))) : 1;
  const turn = Math.acos(dot);
  const byChord = Math.ceil(Math.sqrt(sagitta / 0.002));
  const byTurn = Math.ceil((turn / (Math.PI / 2)) * CURVED_CONE_RINGS);
  return Math.min(CURVED_CONE_RINGS, Math.max(2, byChord, byTurn));
}

/** The curved cone's display mesh, standing from y = 0 to its height, oval when the depth differs from the width. */
export function createCurvedConeGeometry(width: number, height: number, depth: number, top: number | undefined, bend: number | undefined, sides: number) {
  const safeWidth = Math.max(0.001, Number.isFinite(width) ? width : 0);
  const safeDepth = Math.max(0.001, Number.isFinite(depth) ? depth : 0);
  const section = curvedConeSection(safeWidth, height, top, bend);
  const around = Math.max(3, Math.round(Number.isFinite(sides) ? sides : CURVED_CONE_RINGS));
  const stretch = safeDepth / safeWidth;
  const invStretch = 1 / Math.max(0.001, stretch);
  const rings = curvedConeRings(section, stretch);
  const cosStep = new Float64Array(around + 1);
  const sinStep = new Float64Array(around + 1);
  const stepAngle = (Math.PI * 2) / around;
  for (let step = 0; step <= around; step += 1) {
    const angle = step * stepAngle;
    cosStep[step] = Math.cos(angle);
    sinStep[step] = Math.sin(angle);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const pushVertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
  };
  const sideNormal = (cos: number, sin: number, ty: number, tr: number, out: [number, number, number]) => {
    const nx = cos * ty;
    const ny = -tr;
    const nz = sin * ty * invStretch;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len > 0) {
      const inv = 1 / len;
      out[0] = nx * inv;
      out[1] = ny * inv;
      out[2] = nz * inv;
    } else {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
    }
  };
  const na: [number, number, number] = [0, 0, 0];
  const nb: [number, number, number] = [0, 0, 0];
  const nc: [number, number, number] = [0, 0, 0];
  const nd: [number, number, number] = [0, 0, 0];
  let p0 = sectionPoint(section, 0);
  let t0 = sectionTangent(section, 1e-6);
  for (let ring = 0; ring < rings; ring += 1) {
    const s1 = (ring + 1) / rings;
    const p1 = sectionPoint(section, s1);
    const t1 = sectionTangent(section, Math.min(1 - 1e-6, Math.max(1e-6, s1)));
    const r0 = p0.r;
    const y0 = p0.y;
    const r0s = r0 * stretch;
    const r1 = p1.r;
    const y1 = p1.y;
    const r1s = r1 * stretch;
    const has0 = r0 > 1e-9;
    const has1 = r1 > 1e-9;
    for (let step = 0; step < around; step += 1) {
      const c0 = cosStep[step];
      const s0v = sinStep[step];
      const c1 = cosStep[step + 1];
      const s1v = sinStep[step + 1];
      const ax = c0 * r0, az = s0v * r0s;
      const bx = c1 * r0, bz = s1v * r0s;
      const cx = c1 * r1, cz = s1v * r1s;
      const dx = c0 * r1, dz = s0v * r1s;
      sideNormal(c0, s0v, t0.y, t0.r, na);
      sideNormal(c1, s1v, t1.y, t1.r, nc);
      if (has0) {
        sideNormal(c1, s1v, t0.y, t0.r, nb);
        pushVertex(ax, y0, az, na[0], na[1], na[2]);
        pushVertex(cx, y1, cz, nc[0], nc[1], nc[2]);
        pushVertex(bx, y0, bz, nb[0], nb[1], nb[2]);
      }
      if (has1) {
        sideNormal(c0, s0v, t1.y, t1.r, nd);
        pushVertex(ax, y0, az, na[0], na[1], na[2]);
        pushVertex(dx, y1, dz, nd[0], nd[1], nd[2]);
        pushVertex(cx, y1, cz, nc[0], nc[1], nc[2]);
      }
    }
    p0 = p1;
    t0 = t1;
  }
  const baseR = section.base;
  const baseRs = baseR * stretch;
  const topR = section.top;
  const topRs = topR * stretch;
  const topH = section.height;
  for (let step = 0; step < around; step += 1) {
    const c0 = cosStep[step];
    const s0v = sinStep[step];
    const c1 = cosStep[step + 1];
    const s1v = sinStep[step + 1];
    pushVertex(0, 0, 0, 0, -1, 0);
    pushVertex(c0 * baseR, 0, s0v * baseRs, 0, -1, 0);
    pushVertex(c1 * baseR, 0, s1v * baseRs, 0, -1, 0);
    if (topR > 1e-9) {
      pushVertex(0, topH, 0, 0, 1, 0);
      pushVertex(c1 * topR, topH, s1v * topRs, 0, 1, 0);
      pushVertex(c0 * topR, topH, s0v * topRs, 0, 1, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
