import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { EGG_HINGE_NECK } from "@/lib/eggHinge";
import { eggHasHalves, isParametricEgg } from "@/lib/eggPlan";
import { linearCarriageOf } from "@/lib/editorLinearRail";
import { meshAabb, meshForShape } from "@/lib/editorMeshCore";
import { LINEAR_RAILS, LINEAR_SLOT_GAP, linearCarriageSolids, linearSolidsExtent } from "@/lib/linearRails";
import { isWheelKind } from "@/lib/modelWheel";
import { CANNOT_HOLLOW_MESSAGE, HALVES_HOLLOW_MESSAGE, shellOpenSides, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import type { ShellOpenings, ShellSide, WorkplaneShape } from "@/types/layerling";

/**
 * Whether walls fit into a body that is a shell already. An egg in halves and a transition with a wall have walls of their
 * own, and the CAD kernel looked for a cavity in them for half a minute to four minutes before it refused. That no point of the body lies deeper than
 * the wall is known within about a second.
 */

const SIDES: Record<ShellSide, readonly [0 | 1 | 2, 1 | -1]> = { top: [1, 1], bottom: [1, -1], front: [2, 1], back: [2, -1], right: [0, 1], left: [0, -1] };
/** As the kernel and the grid take a sloped face for an open side: up to 60 degrees. */
const SLANTED_MIN_COSINE = 0.5;
/** Half the thickness in mm a cavity in an egg has to have: under 0.2 mm it is thinner than half a line of a usual nozzle. */
const LEAST_ROOM_IN_EGG = 0.1;
/** The mesh of a round wall may be this share thinner than the wall itself. */
const MESH_SHARE = 0.02;
const MAX_CELLS = 200_000;

/**
 * Whether some point of the body lies `least` or deeper under every side that stays closed. Cells of space are halved
 * until each is either too near to the surface as a whole or has such a point in its middle. In doubt the answer is yes:
 * every face that could be meant by an open side counts as open.
 */
export function hasRoomForWalls(shape: WorkplaneShape, least: number, openings: ShellOpenings | undefined): boolean {
  const { vertices, faces } = meshForShape(shape);
  if (faces.length < 4 || !(least > 0)) return true;
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  const position = new Float32Array(vertices.length * 3);
  vertices.forEach((vertex, i) => {
    position.set(vertex, i * 3);
    box.expandByPoint(point.set(...vertex));
  });
  const size = box.getSize(new THREE.Vector3());
  const open = shellOpenSides(openings).map((side) => {
    const [axis, sign] = SIDES[side];
    return { axis, sign, edge: (sign > 0 ? box.max : box.min).getComponent(axis) * sign - Math.max(1e-3, size.getComponent(axis) * 1e-3) };
  });
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const staysClosed = (face: readonly number[]) => {
    if (!open.length) return true;
    const normal = b.set(...vertices[face[1]]).sub(a.set(...vertices[face[0]])).cross(c.set(...vertices[face[2]]).sub(a)).normalize();
    return !open.some(({ axis, sign, edge }) => normal.getComponent(axis) * sign >= SLANTED_MIN_COSINE && face.some((v) => vertices[v][axis] * sign >= edge));
  };
  const bvhOf = (kept: readonly (readonly number[])[]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geometry.setIndex(kept.flat());
    return new MeshBVH(geometry);
  };
  const closed = open.length ? faces.filter(staysClosed) : faces;
  if (!closed.length) return true;
  const whole = bvhOf(faces);
  const walls = closed.length === faces.length ? whole : bvhOf(closed);
  const ray = new THREE.Ray();
  // A little off any straight direction, so the ray runs along no face and hits no edge exactly.
  ray.direction.set(0.0137, 1, 0.0271).normalize();
  const inside = (p: THREE.Vector3) => {
    ray.origin.copy(p);
    const at = whole.raycast(ray, THREE.DoubleSide).map((hit) => hit.distance).sort((p1, p2) => p1 - p2);
    return at.filter((d, n) => n === 0 || d - at[n - 1] > 1e-6).length % 2 === 1;
  };
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  const middle = box.getCenter(new THREE.Vector3());
  // Size by size, so room that is there is found before a doubtful corner elsewhere is taken apart.
  let cells: number[] = [middle.x, middle.y, middle.z];
  let looked = 0;
  for (let h = Math.max(size.x, size.y, size.z) / 2; cells.length; h /= 2) {
    const reach = h * Math.sqrt(3), q = h / 2;
    looked += cells.length / 3;
    // As near to the wall as this counts as room, and so does what would take too long to tell.
    if (reach < least * 0.005 || looked > MAX_CELLS) return true;
    const next: number[] = [];
    for (let i = 0; i < cells.length; i += 3) {
      const x = cells[i], y = cells[i + 1], z = cells[i + 2];
      point.set(x, y, z);
      // No point of the cell is further from the closed sides than its middle and the way there. How near they are below
      // that, or how far beyond the wall, makes no difference: the search may stop there.
      const depth = walls.closestPointToPoint(point, hit, Math.max(0, least - reach), least + reach)?.distance ?? Infinity;
      if (depth + reach <= least) continue;
      const surface = whole === walls ? depth : whole.closestPointToPoint(point, hit, 0, reach)?.distance ?? Infinity;
      const clear = surface > reach;
      if (clear || depth > least) {
        if (inside(point)) {
          if (depth > least) return true;
        } else if (clear) continue;
      }
      for (const dx of [-q, q]) for (const dy of [-q, q]) for (const dz of [-q, q]) next.push(x + dx, y + dy, z + dz);
    }
    cells = next;
  }
  return false;
}

function axisAlignedForOpenings(shape: WorkplaneShape, openSides: readonly ShellSide[]): boolean {
  if (openSides.length === 0) return true;
  const rightAngle = (deg: number | undefined) => {
    const mod = Math.abs((deg ?? 0) % 90);
    return mod < 1e-4 || Math.abs(mod - 90) < 1e-4;
  };
  if (rightAngle(shape.rotation) && rightAngle(shape.rotationX) && rightAngle(shape.rotationZ)) return true;
  return rightAngle(shape.rotationX) && rightAngle(shape.rotationZ) && openSides.every((side) => side === "top" || side === "bottom");
}

function linearCarriageHollowRefusal(shape: WorkplaneShape, wall: number, openings: ShellOpenings | undefined): string | null {
  const carriage = linearCarriageOf(shape);
  if (!carriage || carriage.cut || shape.edgeTreatments?.length || shape.cadBrep || shape.importedMesh) return null;
  const openSides = shellOpenSides(openings);
  if (!axisAlignedForOpenings(shape, openSides)) return null;
  const extent = linearSolidsExtent(linearCarriageSolids(carriage));
  if (
    Math.abs((shape.width ?? extent.x1 - extent.x0) - (extent.x1 - extent.x0)) > 0.05 ||
    Math.abs((shape.height ?? extent.y1 - extent.y0) - (extent.y1 - extent.y0)) > 0.05 ||
    Math.abs((shape.depth ?? extent.z1 - extent.z0) - (extent.z1 - extent.z0)) > 0.05
  ) {
    return null;
  }
  const box = meshAabb(shape);
  const axes: Array<[number, ShellSide, ShellSide]> = [
    [box.maxY - box.minY, "top", "bottom"],
    [box.maxX - box.minX, "left", "right"],
    [box.maxZ - box.minZ, "front", "back"],
  ];
  if (axes.some(([span, a, b]) => {
    const open = Number(openSides.includes(a)) + Number(openSides.includes(b));
    return open < 2 && span > 0 && (open === 1 ? wall : 2 * wall) >= span - 1e-6;
  })) {
    return TOO_THICK_MESSAGE;
  }
  // A solid linear carriage expands to 136-152 OCCT parts (~4-6 s in prepare). Where its cap screws
  // overlap the rail slot (e.g. default MGN12 at slotGap 0.2) or screw-hole extensions stick out on top,
  // OCCT cannot offset the body at any printable wall thickness. Where the cap screws clear the slot
  // (e.g. MGN9 at default gap or MGN12 at slotGap <= 0.1), thin walls (< 0.5 mm) can still succeed,
  // while walls >= 0.5 mm always exceed the thin end seals, oil-hole walls and top step.
  const spec = LINEAR_RAILS[carriage.size];
  const gap = carriage.slotGap ?? LINEAR_SLOT_GAP;
  const slot = spec.width / 2 + gap;
  const roof = spec.height + gap;
  const capScrewHitsSlot = Math.hypot(Math.max(0, spec.capScrewAt.z - slot), Math.max(0, spec.capScrewAt.y - roof)) < spec.capScrew / 2;
  if (capScrewHitsSlot || (carriage.holeReach ?? 0) > 0) return CANNOT_HOLLOW_MESSAGE;
  if (wall >= 0.5) return TOO_THICK_MESSAGE;
  return null;
}

/** A plain tyre or rim, or a group whose solid parts are all plain tyres or rims (e.g. a tyre and its rim grouped). */
function isWheelOnlyBody(shape: WorkplaneShape): boolean {
  if (shape.importedMesh || shape.cadBrep) return false;
  if (!shape.groupedShapes?.length) return isWheelKind(shape.kind);
  const solids = shape.groupedShapes.filter((part) => !part.hole);
  return solids.length > 0 && solids.every(isWheelOnlyBody);
}

/** The refusal for a body whose own walls leave no room for a hollowing inward; null where it is to be tried. */
export function hollowedAlreadyRefusal(shape: WorkplaneShape, wall: number, openings: ShellOpenings | undefined): string | null {
  if (isWheelOnlyBody(shape)) return CANNOT_HOLLOW_MESSAGE;
  const carriage = linearCarriageHollowRefusal(shape, wall, openings);
  if (carriage) return carriage;
  // A hinge's knuckles and a pointed ceiling's wedge are thick enough for a bubble nobody means: the shells are asked without them.
  const shells: WorkplaneShape = isParametricEgg(shape) && eggHasHalves(shape)
    ? { ...shape, ...(shape.eggParts === "hinge" ? { eggParts: "click" as const, eggNeck: EGG_HINGE_NECK } : {}), eggPointedCeiling: false, eggOpenWall: false }
    : shape;
  if (isParametricEgg(shape) && eggHasHalves(shape)) return hasRoomForWalls(shells, wall + LEAST_ROOM_IN_EGG, openings) ? null : HALVES_HOLLOW_MESSAGE;
  if (shape.kind === "loft" && !shape.importedMesh && (shape.loftWall ?? 0) > 0) return hasRoomForWalls(shape, wall * (1 - MESH_SHARE), openings) ? null : TOO_THICK_MESSAGE;
  return null;
}
