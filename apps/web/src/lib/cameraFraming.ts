// Padding keeps a framed selection off the very edge of the viewport, so the
// selection outline and its handles stay visible after the camera moves.
export const CAMERA_FRAMING_PADDING = 1.18;

function usableAspect(aspect: number) {
  return Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
}

function usableRadius(radius: number) {
  return Number.isFinite(radius) && radius > 0 ? radius : 0;
}

export type CameraFramingBasis = {
  right: readonly [number, number, number];
  up: readonly [number, number, number];
  forward: readonly [number, number, number];
};

function usableHalfExtent(value: number) {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function usablePadding(padding: number) {
  return Number.isFinite(padding) && padding > 0 ? padding : CAMERA_FRAMING_PADDING;
}

/**
 * Distance a perspective camera needs from the middle of a selection so that a
 * sphere of the given radius fits, in the narrower of the two viewport axes.
 */
export function perspectiveFramingDistance(
  radius: number,
  verticalFovDegrees: number,
  aspect: number,
  padding = CAMERA_FRAMING_PADDING,
) {
  const safeRadius = usableRadius(radius);
  if (safeRadius === 0) return 0;
  const verticalFov = (verticalFovDegrees * Math.PI) / 180;
  const halfVertical = verticalFov / 2;
  // A wide viewport is limited by its height, a tall one by its width.
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * usableAspect(aspect));
  const limiting = Math.min(halfVertical, halfHorizontal);
  return (safeRadius / Math.sin(limiting)) * padding;
}

/**
 * Distance a perspective camera needs along `basis.forward` from the box's centre so every corner of an
 * axis-aligned box with `halfExtents` fits the viewport's real width and height from the current view angle,
 * instead of fitting a bounding sphere into the narrower viewport axis.
 */
export function perspectiveBoxFramingDistance(
  halfExtents: readonly [number, number, number],
  basis: CameraFramingBasis,
  verticalFovDegrees: number,
  aspect: number,
  padding = CAMERA_FRAMING_PADDING,
) {
  const hx = usableHalfExtent(halfExtents[0]);
  const hy = usableHalfExtent(halfExtents[1]);
  const hz = usableHalfExtent(halfExtents[2]);
  if ((hx === 0 && hy === 0 && hz === 0) || !Number.isFinite(verticalFovDegrees) || verticalFovDegrees <= 0 || verticalFovDegrees >= 180) {
    return 0;
  }
  const safePadding = usablePadding(padding);
  const tanHalfV = Math.tan((verticalFovDegrees * Math.PI) / 360);
  const tanHalfH = tanHalfV * usableAspect(aspect);
  if (!(tanHalfV > 0) || !(tanHalfH > 0)) return 0;

  const { right, up, forward } = basis;
  let distance = 0;
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const px = sx * hx;
        const py = sy * hy;
        const pz = sz * hz;
        const x = Math.abs(px * right[0] + py * right[1] + pz * right[2]);
        const y = Math.abs(px * up[0] + py * up[1] + pz * up[2]);
        const z = px * forward[0] + py * forward[1] + pz * forward[2];
        distance = Math.max(distance, z + (safePadding * x) / tanHalfH, z + (safePadding * y) / tanHalfV, z * safePadding);
      }
    }
  }
  return distance;
}

/**
 * Zoom an orthographic camera needs so that the same sphere fits its frustum.
 * `halfHeight` is the unzoomed half height of the frustum, as set up by the
 * viewport when it switches projections.
 */
export function orthographicFramingZoom(
  radius: number,
  halfHeight: number,
  aspect: number,
  padding = CAMERA_FRAMING_PADDING,
) {
  const safeRadius = usableRadius(radius);
  if (safeRadius === 0 || !Number.isFinite(halfHeight) || halfHeight <= 0) return null;
  const safeAspect = usableAspect(aspect);
  const fitsHeight = halfHeight / (safeRadius * padding);
  const fitsWidth = (halfHeight * safeAspect) / (safeRadius * padding);
  return Math.min(fitsHeight, fitsWidth);
}

/**
 * Zoom an orthographic camera needs so every corner of an axis-aligned box with `halfExtents`
 * fits the viewport's width and height from the current view angle.
 */
export function orthographicBoxFramingZoom(
  halfExtents: readonly [number, number, number],
  basis: CameraFramingBasis,
  halfHeight: number,
  aspect: number,
  padding = CAMERA_FRAMING_PADDING,
) {
  const hx = usableHalfExtent(halfExtents[0]);
  const hy = usableHalfExtent(halfExtents[1]);
  const hz = usableHalfExtent(halfExtents[2]);
  if ((hx === 0 && hy === 0 && hz === 0) || !Number.isFinite(halfHeight) || halfHeight <= 0) {
    return null;
  }
  const safeAspect = usableAspect(aspect);
  const safePadding = usablePadding(padding);
  const { right, up } = basis;
  const halfSpanX = hx * Math.abs(right[0]) + hy * Math.abs(right[1]) + hz * Math.abs(right[2]);
  const halfSpanY = hx * Math.abs(up[0]) + hy * Math.abs(up[1]) + hz * Math.abs(up[2]);
  const fitsHeight = halfSpanY > 0 ? halfHeight / (halfSpanY * safePadding) : Number.POSITIVE_INFINITY;
  const fitsWidth = halfSpanX > 0 ? (halfHeight * safeAspect) / (halfSpanX * safePadding) : Number.POSITIVE_INFINITY;
  const zoom = Math.min(fitsHeight, fitsWidth);
  return Number.isFinite(zoom) ? zoom : orthographicFramingZoom(Math.max(hx, hy, hz), halfHeight, safeAspect, safePadding);
}
