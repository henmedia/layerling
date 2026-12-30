import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { lithophaneBody, lithophaneMesh, type LithophaneMesh } from "@/lib/lithophane/mesh";
import { normalizeLithophaneSettings, type LithophaneSettings } from "@/lib/lithophane/settings";
import type { LithophaneStandSettings } from "@/lib/lithophane/stand";
import { lithophaneStandMesh } from "@/lib/lithophane/standMesh";
import { lithophaneGlow, lithophaneLight, lithophaneThickness, type LithophaneThickness } from "@/lib/lithophane/thickness";

/**
 * A lithophane as the view draws it: the relief and the smooth side shaded softly, sharp where they meet the border's
 * outside. With the light on it carries a colour at every point, worked out from the thickness there, on both sides.
 */

/**
 * The light at each point goes by a name of its own and not as the colours of the corners: those are the colours of a
 * body's parts, which a cut, a paint or an export would take over.
 */
export const LITHOPHANE_GLOW_ATTRIBUTE = "glow";

type LithophaneFrame = { width?: number; height?: number; size?: number; hole?: boolean; lithophane?: LithophaneSettings | null };

/** Whether the view draws this lithophane lit. A hole is a hole, whatever its light. */
export function lithophaneGlows(shape: { kind?: string; hole?: boolean; importedMesh?: unknown; lithophane?: LithophaneSettings | null }): boolean {
  return shape.kind === "lithophane" && !shape.hole && !shape.importedMesh && normalizeLithophaneSettings(shape.lithophane).glow;
}

/** How bright each point is with the light on, as linear red, green and blue. The smooth side shows the same picture. */
function glowColors(thickness: LithophaneThickness, mesh: LithophaneMesh): Float32Array {
  const { layout: { settings, columns, panels }, values, across: panelAcross } = thickness;
  const colors = new Float32Array(mesh.positions.length);
  // Never quite black: a point without any light is one that lost its light on the way (the view then shades it as usual).
  const least = 1 / 512;
  const total = columns * panels;
  const paint = (at: number, i: number, j: number) => {
    const column = i === total ? columns : i % columns;
    colors.set(lithophaneGlow(Math.max(least, lithophaneLight(values[j * panelAcross + column], settings))), at * 3);
  };
  for (let j = 0; j < mesh.up; j += 1) for (let i = 0; i < mesh.across; i += 1) paint(j * mesh.across + i, i, j);
  for (let i = 0; i < mesh.across; i += 1) mesh.smoothRows(i).forEach((j, k) => paint(mesh.smoothStart[i] + k, i, j));
  return colors;
}

export function createLithophaneGeometry(shape: LithophaneFrame): THREE.BufferGeometry {
  const settings = normalizeLithophaneSettings(shape.lithophane);
  const lit = settings.glow && !shape.hole;
  const thickness = lithophaneThickness(shape);
  // The side one looks at gets all the picture's rows; the smooth one at the back, seen in passing, a third of them.
  const mesh = lit ? lithophaneBody(thickness, settings.relief === "back" ? 1 : 3) : lithophaneMesh(shape);
  const { positions, indices, smoothEnd } = mesh;
  const points = positions.length / 3, walls = indices.length - smoothEnd;
  const position = new Float32Array(positions.length + walls * 3), normal = new Float32Array(position.length);
  position.set(positions);
  const index = new Uint32Array(indices);
  // Bottom, top and ends have points of their own, so the edge between them and the picture stays sharp.
  for (let k = 0; k < walls; k += 1) {
    const from = indices[smoothEnd + k] * 3;
    position.copyWithin((points + k) * 3, from, from + 3);
    index[smoothEnd + k] = points + k;
  }
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3;
    const ux = position[b] - position[a], uy = position[b + 1] - position[a + 1], uz = position[b + 2] - position[a + 2];
    const vx = position[c] - position[a], vy = position[c + 1] - position[a + 1], vz = position[c + 2] - position[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const at of [a, b, c]) {
      normal[at] += nx;
      normal[at + 1] += ny;
      normal[at + 2] += nz;
    }
  }
  for (let k = 0; k < normal.length; k += 3) {
    const length = Math.hypot(normal[k], normal[k + 1], normal[k + 2]) || 1;
    normal[k] /= length;
    normal[k + 1] /= length;
    normal[k + 2] /= length;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  if (lit) {
    const own = glowColors(thickness, mesh);
    const color = new Float32Array(position.length);
    color.set(own);
    for (let k = 0; k < walls; k += 1) {
      const from = indices[smoothEnd + k] * 3;
      color.copyWithin((points + k) * 3, from, from + 3);
    }
    geometry.setAttribute(LITHOPHANE_GLOW_ATTRIBUTE, new THREE.BufferAttribute(color, 3));
  }
  // The normals above are the ones to draw with; nobody works them out again.
  geometry.userData.ownNormals = true;
  geometry.computeBoundingBox();
  return geometry;
}

/** A lithophane's stand as the view draws it: round walls smooth, every edge sharp. */
export function createLithophaneStandGeometry(shape: { width?: number; depth?: number; height?: number; size?: number; lithophaneStand?: LithophaneStandSettings | null }): THREE.BufferGeometry {
  const { positions, indices } = lithophaneStandMesh(shape);
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  raw.setIndex(new THREE.BufferAttribute(indices, 1));
  const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
  raw.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
