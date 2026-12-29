/*
 * Volume of a mesh above a horizontal cut plane, used to check that an exact CAD lid has the same lip and rim
 * standing above its plate as the mesh lid it replaces (Discussion #3189).
 *
 * By the divergence theorem for the vector field F(x, y, z) = (0, y - cutY, 0) (div F = 1), the volume of a closed
 * solid clipped to y >= cutY is the surface integral of (y - cutY) * n_y over its boundary. Because (y - cutY) is
 * zero on the cut plane itself, the planar cap contributes nothing and only the triangles clipped to y >= cutY need
 * to be summed.
 */

/**
 * Volume (mm³) of the closed, oriented triangle mesh `positions` (unindexed triples `[x0, y0, z0, ...]`) lying above
 * the horizontal plane `y = cutY`. Returns `0` when the mesh has no triangles above `cutY` and `NaN` when any
 * coordinate or `cutY` is not finite.
 */
export function meshVolumeAbove(positions: ArrayLike<number>, cutY: number): number {
  if (!Number.isFinite(cutY)) return Number.NaN;
  if (positions.length < 9) return 0;
  let volume = 0;

  const addTriangle = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
  ) => {
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    volume += (ny * ((ay - cutY) + (by - cutY) + (cy - cutY))) / 6;
  };

  const clipEdge = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
  ): [number, number, number] => {
    const t = (cutY - ay) / (by - ay);
    return [ax + t * (bx - ax), cutY, az + t * (bz - az)];
  };

  for (let index = 0; index + 8 < positions.length; index += 9) {
    const ax = positions[index];
    const ay = positions[index + 1];
    const az = positions[index + 2];
    const bx = positions[index + 3];
    const by = positions[index + 4];
    const bz = positions[index + 5];
    const cx = positions[index + 6];
    const cy = positions[index + 7];
    const cz = positions[index + 8];
    if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)
      || !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)
      || !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)) {
      return Number.NaN;
    }

    const aAbove = ay > cutY;
    const bAbove = by > cutY;
    const cAbove = cy > cutY;
    const above = (aAbove ? 1 : 0) + (bAbove ? 1 : 0) + (cAbove ? 1 : 0);
    if (above === 0) continue;

    if (above === 3) {
      addTriangle(ax, ay, az, bx, by, bz, cx, cy, cz);
    } else if (above === 1) {
      const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = aAbove
        ? [ax, ay, az, bx, by, bz, cx, cy, cz]
        : bAbove
          ? [bx, by, bz, cx, cy, cz, ax, ay, az]
          : [cx, cy, cz, ax, ay, az, bx, by, bz];
      const [px, py, pz] = clipEdge(x0, y0, z0, x1, y1, z1);
      const [qx, qy, qz] = clipEdge(x0, y0, z0, x2, y2, z2);
      addTriangle(x0, y0, z0, px, py, pz, qx, qy, qz);
    } else {
      const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = !cAbove
        ? [ax, ay, az, bx, by, bz, cx, cy, cz]
        : !aAbove
          ? [bx, by, bz, cx, cy, cz, ax, ay, az]
          : [cx, cy, cz, ax, ay, az, bx, by, bz];
      const [px, py, pz] = clipEdge(x0, y0, z0, x2, y2, z2);
      const [qx, qy, qz] = clipEdge(x1, y1, z1, x2, y2, z2);
      addTriangle(x0, y0, z0, x1, y1, z1, qx, qy, qz);
      addTriangle(x0, y0, z0, qx, qy, qz, px, py, pz);
    }
  }

  return Number.isFinite(volume) ? Math.abs(volume) : Number.NaN;
}

/**
 * Volume (mm³) of a turned-over mesh lid standing above its plate (lip and rim, above `minY + thickness`).
 * Magnet pockets open in the plate's underside at or below `minY + thickness` and are excluded.
 */
export function meshLidLipVolume(positions: ArrayLike<number>, thickness: number): number {
  if (!Number.isFinite(thickness) || thickness < 0) return Number.NaN;
  if (positions.length < 9) return 0;
  let minY = Number.POSITIVE_INFINITY;
  for (let index = 1; index < positions.length; index += 3) {
    const y = positions[index];
    if (!Number.isFinite(y)) return Number.NaN;
    if (y < minY) minY = y;
  }
  return meshVolumeAbove(positions, minY + thickness);
}
