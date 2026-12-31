import { expect } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { buildBlendShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export const BLEND_LIMIT = 200_000;

export async function initBlendRuntime(kernelHolder: { runtime: Promise<unknown> | null }): Promise<ManifoldToplevel> {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernelHolder.runtime = Promise.resolve(runtime);
  return runtime;
}

export const body = (id: string, kind: WorkplaneShape["kind"], size: number, over: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id, name: id, kind, color: "#e64b3c", x: 0, z: 0, elevation: 0, rotation: 0, size, width: size, depth: size, height: size, ...over,
} as WorkplaneShape);

export const blend = async (parts: WorkplaneShape[], options: Parameters<typeof buildBlendShapeFromSelection>[2] = {}) => {
  const { group, failureNotice } = await buildBlendShapeFromSelection(parts, BLEND_LIMIT, options);
  expect(failureNotice).toBe("");
  return canonicalizeShape(group!);
};

/** The blend's mesh in its own frame, which has to be closed: its volume, pieces and how much of it lies in a box. */
export const solidOf = (runtime: ManifoldToplevel, shape: WorkplaneShape) => {
  const { positions } = shape.importedMesh!;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  expect(solid.status()).toBe("NoError");
  return solid;
};

export const cube = () => body("cube", "box", 20);
export const ball = (over: Partial<WorkplaneShape> = {}) => body("ball", "sphere", 22, { x: 10, elevation: 9, ...over });
