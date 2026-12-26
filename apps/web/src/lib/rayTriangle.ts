/**
 * How far along a ray the triangle at `at` (nine numbers) is met, below 0 behind its start; Infinity where it is missed.
 *
 * A ray through the very seam of two triangles meets them. The middle of a round cap and the spots measured round it lie
 * on such seams, and where a cap's last triangle comes round to the first the two sides are not the same numbers (0 and
 * -2e-15 mm): judged to the last digit, the ray slipped through between them. What is let in for that is a billionth of
 * the triangle, far below anything drawn or printed: a ray beside the body still misses it.
 */
export function rayTriangleDistance(triangles: ArrayLike<number>, at: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): number {
  const ax = triangles[at], ay = triangles[at + 1], az = triangles[at + 2];
  const e1x = triangles[at + 3] - ax, e1y = triangles[at + 4] - ay, e1z = triangles[at + 5] - az;
  const e2x = triangles[at + 6] - ax, e2y = triangles[at + 7] - ay, e2z = triangles[at + 8] - az;
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const inv = 1 / det;
  const tx = ox - ax, ty = oy - ay, tz = oz - az;
  const b1 = (tx * px + ty * py + tz * pz) * inv;
  if (b1 < -1e-9 || b1 > 1 + 1e-9) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const b2 = (dx * qx + dy * qy + dz * qz) * inv;
  if (b2 < -1e-9 || b1 + b2 > 1 + 1e-9) return Infinity;
  return (e2x * qx + e2y * qy + e2z * qz) * inv;
}
