import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import type { LightRing } from "@/lib/lightLetters";
import type { LightLayer } from "@/lib/lightLettersPlan";
import type { ManifoldToplevel } from "manifold-3d";

/** A part's layers put together: how much they hold, and their triangles. */
export type LightStack = { volume: number; positions: Float32Array };

/** An outline of x and level as it is pulled before it is tipped over the x axis. */
export const tippedRing = (ring: LightRing) => ring.map(([x, level]): [number, number] => [x, -level]).reverse();

/** The layers as one closed mesh, and the volume it holds: what the exact body is measured against, and what stands in for it where the CAD kernel makes none. */
export function lightStackMesh(runtime: ManifoldToplevel, layers: readonly LightLayer[]): LightStack | null {
  const made: unknown[] = [];
  const keep = <T,>(one: T): T => {
    made.push(one);
    return one;
  };
  try {
    let body: InstanceType<ManifoldToplevel["Manifold"]> | null = null;
    for (const layer of layers) {
      const section = keep(new runtime.CrossSection(layer.turned ? layer.rings.map(tippedRing) : layer.rings, "EvenOdd"));
      if (section.isEmpty()) continue;
      const straight = keep(section.extrude(layer.to - layer.from));
      const pulled = layer.turned ? keep(keep(straight.rotate([-90, 0, 0])).translate([0, layer.from, 0])) : keep(straight.translate([0, 0, layer.from]));
      if (layer.op === "add") body = body ? keep(body.add(pulled)) : pulled;
      else if (body) body = keep(body.subtract(pulled));
    }
    if (!body || body.isEmpty()) return null;
    const mesh = body.getMesh();
    const positions = new Float32Array(mesh.triVerts.length * 3);
    // The outline lies in x and z and is pulled up along the kernel's z: up is y here, which turns the triangles over.
    for (let corner = 0; corner < mesh.triVerts.length; corner += 1) {
      const triangle = corner - (corner % 3);
      const vertex = mesh.triVerts[triangle + [0, 2, 1][corner % 3]] * mesh.numProp;
      positions[corner * 3] = mesh.vertProperties[vertex];
      positions[corner * 3 + 1] = mesh.vertProperties[vertex + 2];
      positions[corner * 3 + 2] = mesh.vertProperties[vertex + 1];
    }
    return { volume: body.volume(), positions };
  } catch (error) {
    if (noteManifoldFault(error)) throw error;
    return null;
  } finally {
    new Set(made).forEach(freeManifold);
  }
}
