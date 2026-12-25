import type { WorkplaneShape } from "@/types/layerling";

/** A body with more triangles than the kernel or the mesh offset takes. `simplifyId`: the body Simplify mesh can make lighter. */
export class MeshTooDenseError extends Error {
  constructor(message: string, readonly simplifyId?: string) {
    super(message);
    this.name = "MeshTooDenseError";
  }
}

/**
 * What is said of such a body (translated by userErrors.ts). Only a body with a mesh of its own is sent to Simplify mesh:
 * a text with a bevel or another shape still drawn from its settings has none, and the tool cannot be chosen for it
 * (Facebook group, 25.12.2026).
 */
export function denseBodyMessage(kind: WorkplaneShape["kind"], simplifiable: boolean, triangles: number, limit: number) {
  const counts = `has ${triangles} triangles; interactive edge treatment stops at ${limit}.`;
  if (simplifiable) return `This mesh ${counts} For a shape from the catalogue, use its own parameters for now. For an imported part, import it as STEP or with fewer triangles.`;
  if (kind === "text") return `This text ${counts} Set its bevel to 0 and take off its taper, twist and lean, or split it into shorter texts.`;
  return `This shape ${counts} It has no mesh of its own, so Simplify mesh does not take it: use the settings of the shape, with less detail, and in a group simplify the dense part by itself.`;
}
