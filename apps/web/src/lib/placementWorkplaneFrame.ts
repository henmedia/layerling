/*
 * A workplane as it is kept with a design: its frame, bringing a stored one into form, and its fingerprint. In plain
 * numbers, so the start page, which stores and compares designs, does not load three.js for it. Everything that
 * works with a workplane in the 3D view stands in placementWorkplane.ts, which hands these on under the same names.
 *
 * The sums are three.js's own, step for step (Vector3 normalize, cross, projectOnPlane as of 0.184): a workplane's
 * numbers go into fingerprints, and another last digit would make a stored design look changed. A test holds them
 * against three.js bit for bit (placementWorkplaneFrame.test.ts).
 */

export type PlacementPoint = { x: number; y: number; z: number };

export type PlacementWorkplane = {
  origin: PlacementPoint;
  normal: PlacementPoint;
  xAxis: PlacementPoint;
  zAxis: PlacementPoint;
};

const EPSILON = 1e-8;

const lengthSq = (v: PlacementPoint) => v.x * v.x + v.y * v.y + v.z * v.z;
const dot = (a: PlacementPoint, b: PlacementPoint) => a.x * b.x + a.y * b.y + a.z * b.z;
const scaled = (v: PlacementPoint, scalar: number): PlacementPoint => ({ x: v.x * scalar, y: v.y * scalar, z: v.z * scalar });
const negated = (v: PlacementPoint): PlacementPoint => ({ x: -v.x, y: -v.y, z: -v.z });
const cross = (a: PlacementPoint, b: PlacementPoint): PlacementPoint => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
/** As Vector3.normalize: times one over the length, not divided by it. */
const normalized = (v: PlacementPoint) => scaled(v, 1 / (Math.sqrt(lengthSq(v)) || 1));
/** As Vector3.projectOnPlane: the vector less its part along the plane's normal. */
function projectedOnPlane(v: PlacementPoint, planeNormal: PlacementPoint): PlacementPoint {
  const denominator = lengthSq(planeNormal);
  const along = denominator === 0 ? { x: 0, y: 0, z: 0 } : scaled(planeNormal, dot(planeNormal, v) / denominator);
  return { x: v.x - along.x, y: v.y - along.y, z: v.z - along.z };
}

/** A minus zero is a zero in what is kept. */
function point(value: PlacementPoint): PlacementPoint {
  return {
    x: value.x === 0 ? 0 : value.x,
    y: value.y === 0 ? 0 : value.y,
    z: value.z === 0 ? 0 : value.z,
  };
}

export function cleanWorkplaneNumber(value: number) {
  const rounded = Number(value.toFixed(6));
  return Math.abs(rounded) < 1e-6 ? 0 : rounded;
}

function finitePoint(value: unknown): PlacementPoint | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<PlacementPoint>;
  if (![candidate.x, candidate.y, candidate.z].every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate))) {
    return null;
  }
  return { x: candidate.x as number, y: candidate.y as number, z: candidate.z as number };
}

export function horizontalPlacementWorkplane(elevation = 0): PlacementWorkplane {
  return {
    origin: { x: 0, y: Number.isFinite(elevation) ? elevation : 0, z: 0 },
    normal: { x: 0, y: 1, z: 0 },
    xAxis: { x: 1, y: 0, z: 0 },
    zAxis: { x: 0, y: 0, z: 1 },
  };
}

export function normalizePlacementWorkplane(value: unknown, fallbackElevation = 0): PlacementWorkplane {
  if (!value || typeof value !== "object") return horizontalPlacementWorkplane(fallbackElevation);
  const candidate = value as Partial<PlacementWorkplane>;
  const origin = finitePoint(candidate.origin);
  const normal = finitePoint(candidate.normal);
  const xAxis = finitePoint(candidate.xAxis);
  if (!origin || !normal || !xAxis || lengthSq(normal) < EPSILON || lengthSq(xAxis) < EPSILON) {
    return horizontalPlacementWorkplane(fallbackElevation);
  }
  // Ein bereits gueltiges Achsenkreuz bleibt Bit fuer Bit erhalten. Erneutes
  // Normalisieren kippt auf schraegen Ebenen die letzte Nachkommastelle hin
  // und her - Speichern und Projektliste haben sich darueber endlos
  // gegenseitig aktualisiert ("Maximum update depth exceeded").
  const zAxis = finitePoint(candidate.zAxis);
  if (zAxis && orthonormalFrame(normal, xAxis, zAxis)) {
    return { origin, normal: { ...normal }, xAxis: { ...xAxis }, zAxis: { ...zAxis } };
  }
  return placementWorkplaneFromSurface(origin, normal, xAxis);
}

function orthonormalFrame(normal: PlacementPoint, xAxis: PlacementPoint, zAxis: PlacementPoint) {
  const tolerance = 1e-9;
  const expected = cross(xAxis, normal);
  const dx = expected.x - zAxis.x;
  const dy = expected.y - zAxis.y;
  const dz = expected.z - zAxis.z;
  return Math.abs(lengthSq(normal) - 1) < tolerance
    && Math.abs(lengthSq(xAxis) - 1) < tolerance
    && Math.abs(dot(normal, xAxis)) < tolerance
    && dx * dx + dy * dy + dz * dz < tolerance;
}

export function placementWorkplaneFingerprint(workplane: PlacementWorkplane) {
  return [
    workplane.origin.x, workplane.origin.y, workplane.origin.z,
    workplane.normal.x, workplane.normal.y, workplane.normal.z,
    workplane.xAxis.x, workplane.xAxis.y, workplane.xAxis.z,
    workplane.zAxis.x, workplane.zAxis.y, workplane.zAxis.z,
  ].map(cleanWorkplaneNumber).join(":");
}

export function placementWorkplaneFromSurface(
  origin: PlacementPoint,
  surfaceNormal: PlacementPoint,
  tangentHint: PlacementPoint,
  reverse = false,
  upright = false,
): PlacementWorkplane {
  let normal = normalized(surfaceNormal);
  if (reverse) normal = negated(normal);

  // Auf einer stehenden oder schraegen Flaeche zeigt "oben" in der Skizze
  // (-zAxis) nach oben in der Welt. Die Kante der Flaeche allein legte das
  // nicht fest: auf der Rueck- und der rechten Seite stand die Skizze sonst
  // auf dem Kopf (Forum 617195).
  if (upright && Math.abs(normal.y) < 0.999) {
    const zAxis = negated(normalized(projectedOnPlane({ x: 0, y: 1, z: 0 }, normal)));
    const xAxis = normalized(cross(normal, zAxis));
    return {
      origin: { x: origin.x, y: origin.y, z: origin.z },
      normal: point(normal),
      xAxis: point(xAxis),
      zAxis: point(zAxis),
    };
  }

  let xAxis = projectedOnPlane(tangentHint, normal);
  if (lengthSq(xAxis) < EPSILON) {
    const candidates: PlacementPoint[] = [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 0, z: 1 },
      { x: 0, y: 1, z: 0 },
    ];
    xAxis = candidates.reduce<PlacementPoint>((best, candidate) => {
      const projected = projectedOnPlane(candidate, normal);
      return lengthSq(projected) > lengthSq(best) ? projected : best;
    }, { x: 0, y: 0, z: 0 });
  }
  xAxis = normalized(xAxis);
  const zAxis = normalized(cross(xAxis, normal));

  return {
    origin: { x: origin.x, y: origin.y, z: origin.z },
    normal: point(normal),
    xAxis: point(xAxis),
    zAxis: point(zAxis),
  };
}

export function placementWorkplaneIsBase(workplane: PlacementWorkplane) {
  return (
    Math.abs(workplane.origin.x) < 1e-6
    && Math.abs(workplane.origin.y) < 1e-6
    && Math.abs(workplane.origin.z) < 1e-6
    && Math.abs(workplane.normal.x) < 1e-6
    && Math.abs(workplane.normal.y - 1) < 1e-6
    && Math.abs(workplane.normal.z) < 1e-6
    // Turned about the upright axis it is a plane of its own: aligning runs along its axes, and undo has to bring it back.
    && Math.abs(workplane.xAxis.x - 1) < 1e-6
    && Math.abs(workplane.xAxis.y) < 1e-6
    && Math.abs(workplane.xAxis.z) < 1e-6
    && Math.abs(workplane.zAxis.x) < 1e-6
    && Math.abs(workplane.zAxis.y) < 1e-6
    && Math.abs(workplane.zAxis.z - 1) < 1e-6
  );
}
