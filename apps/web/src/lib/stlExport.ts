import { layerlingToZUp, type MeshPoint } from "@/lib/meshCoordinates";

export type StlExportMesh = {
  vertices: readonly MeshPoint[];
  faces: readonly (readonly [number, number, number])[];
};

const STL_HEADER_BYTES = 80;
const STL_TRIANGLE_COUNT_BYTES = 4;
const STL_TRIANGLE_BYTES = 50;
const STL_PREFIX_BYTES = STL_HEADER_BYTES + STL_TRIANGLE_COUNT_BYTES;

function normalFor(a: MeshPoint, b: MeshPoint, c: MeshPoint): [number, number, number] {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz) || 1;
  return [nx / length, ny / length, nz / length];
}

/** As the 3MF and OBJ writers refuse it: a slicer cannot read such a triangle. One number that is none makes the sum none. */
function refuseNonFinite(sum: number) {
  if (!Number.isFinite(sum)) throw new Error("Mesh contains a non-finite vertex");
}

function writePoint(view: DataView, offset: number, point: MeshPoint) {
  view.setFloat32(offset, point[0], true);
  view.setFloat32(offset + 4, point[1], true);
  view.setFloat32(offset + 8, point[2], true);
  return offset + 12;
}

export function exportMeshesToStl(meshes: readonly StlExportMesh[]): ArrayBuffer {
  const triangleCount = meshes.reduce((count, mesh) => count + mesh.faces.length, 0);
  if (triangleCount === 0) {
    throw new Error("STL export needs at least one body with triangles");
  }
  if (triangleCount > 0xffff_ffff) {
    throw new Error("STL export exceeds the binary format's triangle limit");
  }

  const buffer = new ArrayBuffer(STL_PREFIX_BYTES + triangleCount * STL_TRIANGLE_BYTES);
  const bytes = new Uint8Array(buffer);
  const header = new TextEncoder().encode("Binary STL (Z-up coordinates)");
  bytes.set(header.subarray(0, STL_HEADER_BYTES));

  const view = new DataView(buffer);
  view.setUint32(STL_HEADER_BYTES, triangleCount, true);
  let offset = STL_PREFIX_BYTES;

  meshes.forEach((mesh) => {
    mesh.faces.forEach(([ai, bi, ci]) => {
      const a = layerlingToZUp(mesh.vertices[ai]);
      const b = layerlingToZUp(mesh.vertices[bi]);
      const c = layerlingToZUp(mesh.vertices[ci]);
      refuseNonFinite(a[0] + a[1] + a[2] + b[0] + b[1] + b[2] + c[0] + c[1] + c[2]);
      const n = normalFor(a, b, c);
      offset = writePoint(view, offset, n);
      offset = writePoint(view, offset, a);
      offset = writePoint(view, offset, b);
      offset = writePoint(view, offset, c);
      view.setUint16(offset, 0, true);
      offset += 2;
    });
  });

  return buffer;
}

/** Triangles one after the other, nine numbers each (three corners, x y z); `reversed` writes each as a, c, b. */
export type StlExportSoup = { positions: ArrayLike<number>; reversed?: boolean };

/**
 * The same file as exportMeshesToStl writes for meshes whose triangles each have their own three corners, read
 * straight off the numbers: no array per corner and per triangle, which for half a million triangles were two
 * million small arrays held at once. Every sum is the one normalFor and writePoint make, so the bytes are the same.
 */
export function exportTriangleSoupsToStl(soups: readonly StlExportSoup[]): ArrayBuffer {
  const triangleCount = soups.reduce((count, soup) => count + Math.floor(soup.positions.length / 9), 0);
  if (triangleCount === 0) {
    throw new Error("STL export needs at least one body with triangles");
  }
  if (triangleCount > 0xffff_ffff) {
    throw new Error("STL export exceeds the binary format's triangle limit");
  }

  const buffer = new ArrayBuffer(STL_PREFIX_BYTES + triangleCount * STL_TRIANGLE_BYTES);
  const bytes = new Uint8Array(buffer);
  const header = new TextEncoder().encode("Binary STL (Z-up coordinates)");
  bytes.set(header.subarray(0, STL_HEADER_BYTES));

  const view = new DataView(buffer);
  view.setUint32(STL_HEADER_BYTES, triangleCount, true);
  let offset = STL_PREFIX_BYTES;

  for (const { positions, reversed } of soups) {
    const end = Math.floor(positions.length / 9) * 9;
    for (let at = 0; at < end; at += 9) {
      const second = reversed ? at + 6 : at + 3;
      const third = reversed ? at + 3 : at + 6;
      // layerlingToZUp: x, -z, y.
      const ax = positions[at], ay = -positions[at + 2], az = positions[at + 1];
      const bx = positions[second], by = -positions[second + 2], bz = positions[second + 1];
      const cx = positions[third], cy = -positions[third + 2], cz = positions[third + 1];
      refuseNonFinite(ax + ay + az + bx + by + bz + cx + cy + cz);
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = cx - ax, vy = cy - ay, vz = cz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const length = Math.hypot(nx, ny, nz) || 1;
      view.setFloat32(offset, nx / length, true);
      view.setFloat32(offset + 4, ny / length, true);
      view.setFloat32(offset + 8, nz / length, true);
      view.setFloat32(offset + 12, ax, true);
      view.setFloat32(offset + 16, ay, true);
      view.setFloat32(offset + 20, az, true);
      view.setFloat32(offset + 24, bx, true);
      view.setFloat32(offset + 28, by, true);
      view.setFloat32(offset + 32, bz, true);
      view.setFloat32(offset + 36, cx, true);
      view.setFloat32(offset + 40, cy, true);
      view.setFloat32(offset + 44, cz, true);
      view.setUint16(offset + 48, 0, true);
      offset += STL_TRIANGLE_BYTES;
    }
  }

  return buffer;
}
