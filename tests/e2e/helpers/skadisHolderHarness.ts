import manifoldModule, { type Manifold as Body, type ManifoldToplevel } from "manifold-3d";
import { skadisDepthForHolder, type SkadisGeometryOptions } from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

export type SkadisHolderOptions = Partial<SkadisGeometryOptions> & { holder?: number };

export const holder = (skadisPart: "bin" | "cup", { holder: deep = 50, ...options }: SkadisHolderOptions = {}): SkadisGeometryOptions =>
  ({ width: 60, height: 50, depth: skadisDepthForHolder(deep, options.skadisClearance), skadisClearance: 0.2, skadisFillet: 1, skadisPart, ...options }) as SkadisGeometryOptions;

export async function initSkadisManifold(): Promise<ManifoldToplevel> {
  const m = await manifoldModule();
  m.setup();
  rememberManifoldRuntime(m);
  return m;
}

export function bodyFromPositions(m: ManifoldToplevel, positions: ArrayLike<number>, indices?: Uint32Array): Body {
  const mesh = new m.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: indices ?? Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return new m.Manifold(mesh);
}

/** How thick the thickest piece is that only one of the two has: twice its volume over its surface. */
export function thickestDifference(a: Body, b: Body) {
  let thickest = 0;
  for (const rest of [a.subtract(b), b.subtract(a)]) for (const piece of rest.decompose()) if (piece.volume() > 0.05) thickest = Math.max(thickest, (2 * piece.volume()) / piece.surfaceArea());
  return thickest;
}
