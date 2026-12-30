import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import {
  tubeBellAxialProfiles,
  type BellCutProfile,
  type SocketProfilePoint,
  type TubeBellPlan,
} from "@/lib/tubeBell";

/*
 * Closed two-manifold Three.js mesh for a straight Tube with an active bell end
 * (Discussion #3229), or for its solid outer / bore hole cutter (`bellCut`).
 * Built from the exact same `tubeBellAxialProfiles` as the OCCT revolved solid,
 * respecting the tube's `sides` count (including low side counts).
 */

const CREASE_ANGLE = Math.PI / 5; // 36 deg: smooth round walls, crisp 45-deg cones and 90-deg rims

function buildRevolvedProfileGeometry(
  outer: readonly SocketProfilePoint[],
  inner: readonly SocketProfilePoint[] | null,
  sides: number,
): THREE.BufferGeometry {
  const count = Math.max(12, Math.round(Number.isFinite(sides) ? sides : 64));
  const positions: number[] = [];
  const indices: number[] = [];

  const addRing = (y: number, r: number): number[] => {
    const ring: number[] = new Array(count);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      ring[i] = positions.length / 3;
      positions.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
    }
    return ring;
  };

  // Ring orientation check (Y up, angle goes +X -> +Z, i.e. clockwise viewed from +Y):
  // v(i+1) - v(i) = (-sin, 0, cos) = +dAngle
  // v(up) - v(down) = (0, +1, 0) = +Y
  // (+dAngle) x (+Y) = (-cos, 0, -sin) = INWARD!
  // So (+Y) x (+dAngle) = (+cos, 0, +sin) = OUTWARD!
  // Therefore quad (a0, b0, b1, a1) where a = lower ring, b = upper ring has:
  // (b0 - a0) x (b1 - a0) ~ (+Y) x (+dAngle) = OUTWARD!
  const stitch = (lower: number[], upper: number[], outward: boolean) => {
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      if (outward) {
        indices.push(lower[i], upper[i], upper[next], lower[i], upper[next], lower[next]);
      } else {
        indices.push(lower[i], upper[next], upper[i], lower[i], lower[next], upper[next]);
      }
    }
  };

  const outerRings = outer.map((pt) => addRing(pt.s, pt.r));
  for (let i = 0; i + 1 < outerRings.length; i += 1) {
    stitch(outerRings[i], outerRings[i + 1], true);
  }

  if (inner && inner.length >= 2) {
    const innerRings = inner.map((pt) => addRing(pt.s, pt.r));
    for (let i = 0; i + 1 < innerRings.length; i += 1) {
      stitch(innerRings[i], innerRings[i + 1], false);
    }
    // Bottom annulus (normal -Y): outer[0] -> outer[next] -> inner[next] -> inner[0]
    // Check: (outer[next] - outer[0]) x (inner[0] - outer[0]) = (+dAngle) x (-radial) = -Y!
    const ob = outerRings[0];
    const ib = innerRings[0];
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      indices.push(ob[i], ob[next], ib[next], ob[i], ib[next], ib[i]);
    }
    // Top annulus (normal +Y): outer[0] -> inner[0] -> inner[next] -> outer[next]
    const ot = outerRings[outerRings.length - 1];
    const it = innerRings[innerRings.length - 1];
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      indices.push(ot[i], it[i], it[next], ot[i], it[next], ot[next]);
    }
  } else {
    // Solid body (bellCut): close bottom and top disks with centre vertices.
    const bottomCenter = positions.length / 3;
    positions.push(0, outer[0].s, 0);
    const ob = outerRings[0];
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      // (ob[next] - ob[i]) x (center - ob[i]) = (+dAngle) x (-radial) = -Y!
      indices.push(ob[i], ob[next], bottomCenter);
    }
    const topCenter = positions.length / 3;
    positions.push(0, outer[outer.length - 1].s, 0);
    const ot = outerRings[outerRings.length - 1];
    for (let i = 0; i < count; i += 1) {
      const next = (i + 1) % count;
      // (center - ot[i]) x (ot[next] - ot[i]) = (-radial) x (+dAngle) = +Y!
      indices.push(ot[i], topCenter, ot[next]);
    }
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  raw.setIndex(indices);
  const creased = toCreasedNormals(raw, CREASE_ANGLE);
  raw.dispose();
  creased.computeBoundingBox();
  creased.computeBoundingSphere();
  return creased;
}

/** Watertight display & boolean mesh for a straight Tube with an active bell end. */
export function createTubeBellGeometry(height: number, plan: TubeBellPlan, sides: number): THREE.BufferGeometry {
  const { outer, inner } = tubeBellAxialProfiles(height, { kind: "bell", plan });
  return buildRevolvedProfileGeometry(outer, inner, sides);
}

/** Watertight solid mesh for an internal bell cut part (solid outer body or solid bore cutter). */
export function createTubeBellCutGeometry(height: number, cut: BellCutProfile, sides: number): THREE.BufferGeometry {
  const { outer } = tubeBellAxialProfiles(height, { kind: "cut", cut });
  return buildRevolvedProfileGeometry(outer, null, sides);
}
