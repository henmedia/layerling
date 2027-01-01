import type { ManifoldToplevel } from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { hasHeavyWall } from "@/lib/cadQuickVolume";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";

/*
 * Cuts and joins of bodies with a free wall written out after an offset, looked at by their meshes before they go into a
 * STEP file. The kernel takes up to a minute for one volume of such a body, and the kernel's own figures are what every
 * other cut and join is held against (cutHoldsWhatItShould, joinHoldsAll).
 * Comparing what the meshes hold would not do: a coarse one may be off by more than a hole takes, a fine one takes ten
 * seconds. So the meshes are cut from each other, and what should not be there is looked at: between two meshes of one
 * wall that is a skin, a hole not made or a piece gone is as thick as it is.
 */

/** The time the looks of one export have left, in ms, and when they end for good: the file has to be written in time. */
export type MeshProof = { until: number; left: number };

/** What all the looks of one export may take together, in ms: past the worker's time limit the file would be lost. */
export const MESH_PROOF_TOTAL_MS = 10_000;
/** What one look may take, in ms. No meshing can be stopped halfway, so the next is begun only if it will fit. */
const MESH_PROOF_MS = 2_000;
const MESH_LINEAR = 0.2;
const MESH_ANGULAR = 0.5;
/** The skins between two such meshes of one wall stayed below 0.15 mm on the bodies measured; what is thicker is a piece. */
const PIECE_THICKNESS = 0.35;
const PIECE_VOLUME = 1;
/** A hole of which more than this share is still there was not made, or only in part. Its two meshes differ by a twentieth. */
const HOLE_LEFT = 0.25;
/** What a hole shares with the body tells only from this thickness on, in mm: one that grazes a wall may share a skin. */
const HOLE_THICKNESS = 0.25;

/** Bodies of more faces than this are not asked: every one of a thread's or a text's would be looked at for each cut. */
const ASKED_FACES = 200;

/** Whether one of these bodies has such a wall. */
export function hasWrittenOutWall(kernel: OcctKernel, bodies: readonly ShapeHandle[]): boolean {
  return bodies.some((body) => {
    if (kernel.subShapeCount(body, "face") > ASKED_FACES) return false;
    const faces = kernel.getSubShapes(body, "face");
    let broken = false;
    try {
      return hasHeavyWall(kernel, faces);
    } catch (error) {
      broken = isKernelMemoryFault(error);
      throw error;
    } finally {
      if (!broken) for (const face of faces) kernel.release(face);
    }
  });
}

/** How thick a piece is: a slab's thickness, half a ball's or a bar's. */
const thickness = (solid: ManifoldSolid) => 2 * Math.abs(solid.volume()) / (solid.surfaceArea() || 1);

/** Out of time, or a mesh that does not close: nothing can be said then. */
class CannotTell extends Error {}

class MeshLook {
  private readonly started = performance.now();
  private readonly made: ManifoldSolid[] = [];

  constructor(private readonly kernel: OcctKernel, private readonly runtime: ManifoldToplevel, private readonly proof: MeshProof) {}

  /** `next`: what the step to come is likely to take. */
  inTime(next = 0) {
    const now = performance.now();
    if (now > this.proof.until || now - this.started + next > Math.min(MESH_PROOF_MS, this.proof.left)) throw new CannotTell();
  }

  keep(solid: ManifoldSolid) {
    this.made.push(solid);
    return solid;
  }

  /** A body as a closed mesh. Meshed on a copy, as a mesh stays on the body. */
  solid(body: ShapeHandle): ManifoldSolid {
    const copy = this.kernel.copy(body);
    const { positions, indices } = this.kernel.tessellate(copy, { linearDeflection: MESH_LINEAR, angularDeflection: MESH_ANGULAR });
    this.kernel.release(copy);
    const corners = new Map<string, number>();
    const vertices: number[] = [];
    const corner = Array.from({ length: positions.length / 3 }, (_, index) => {
      const at = [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
      const key = at.map((value) => Math.round(value * 1e4)).join();
      const known = corners.get(key);
      if (known !== undefined) return known;
      vertices.push(...at);
      corners.set(key, corners.size);
      return corners.size - 1;
    });
    const triangles: number[] = [];
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const [a, b, c] = [corner[indices[i]], corner[indices[i + 1]], corner[indices[i + 2]]];
      if (a !== b && b !== c && c !== a) triangles.push(a, b, c);
    }
    let solid: ManifoldSolid;
    try {
      solid = this.keep(this.runtime.Manifold.ofMesh(new this.runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(vertices), triVerts: new Uint32Array(triangles) })));
    } catch (error) {
      if (noteManifoldFault(error)) throw error;
      throw new CannotTell();
    }
    if (solid.status() !== "NoError" || !(solid.volume() > 0)) throw new CannotTell();
    return solid;
  }

  /** Whether a piece of `whole` is missing in `made`, thicker than two meshes of one wall lie apart. */
  losesPiece(whole: ManifoldSolid, made: ManifoldSolid | null) {
    const gone = made ? this.keep(whole.subtract(made)) : whole;
    if (!(gone.volume() > PIECE_VOLUME)) return false;
    return gone.decompose().map((piece) => this.keep(piece)).some((piece) => piece.volume() > PIECE_VOLUME && thickness(piece) > PIECE_THICKNESS);
  }

  end() {
    this.proof.left -= performance.now() - this.started;
    for (const solid of this.made) freeManifold(solid);
  }
}

/** What `tell` says, or null where there is no time, no Manifold or no closed mesh to tell by. A broken CAD kernel is thrown on. */
function looked(kernel: OcctKernel, proof: MeshProof, tell: (look: MeshLook) => boolean): boolean | null {
  const runtime = loadedManifoldRuntime();
  if (!runtime) return null;
  const look = new MeshLook(kernel, runtime, proof);
  try {
    look.inTime();
    return tell(look);
  } catch (error) {
    // Manifold's own fault is no reason to lose the file: the kernel that writes it is sound.
    if (!(error instanceof CannotTell) && !noteManifoldFault(error) && isKernelMemoryFault(error)) throw error;
    return null;
  } finally {
    look.end();
  }
}

/** Whether a cut made every hole and lost nothing beside them; null where that cannot be told. */
export function cutHoldsByMesh(kernel: OcctKernel, body: ShapeHandle, holes: readonly ShapeHandle[], cut: ShapeHandle, proof: MeshProof): boolean | null {
  return looked(kernel, proof, (look) => {
    const started = performance.now();
    const before = look.solid(body);
    look.inTime(performance.now() - started);
    // Nothing left at all is right only where the holes take the whole body.
    const after = kernel.subShapeCount(cut, "solid") > 0 ? look.solid(cut) : null;
    let rest = before;
    for (const hole of holes) {
      look.inTime();
      const tool = look.solid(hole);
      const shared = look.keep(before.intersect(tool));
      if (thickness(shared) > HOLE_THICKNESS) {
        const left = after && look.keep(after.intersect(tool));
        if (left && left.volume() > HOLE_LEFT * shared.volume() && thickness(left) > HOLE_THICKNESS) return false;
      }
      rest = look.keep(rest.subtract(tool));
    }
    look.inTime();
    return !look.losesPiece(rest, after);
  });
}

/** Whether a join holds all its bodies; null where that cannot be told. */
export function joinHoldsByMesh(kernel: OcctKernel, bodies: readonly ShapeHandle[], joined: ShapeHandle, proof: MeshProof): boolean | null {
  return looked(kernel, proof, (look) => {
    const started = performance.now();
    const all = look.solid(joined);
    look.inTime(performance.now() - started);
    return bodies.every((body) => {
      look.inTime();
      return !look.losesPiece(look.solid(body), all);
    });
  });
}
