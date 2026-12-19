import type { ShapeHandle, OcctKernel } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

export type OwnShape = (handle: ShapeHandle) => ShapeHandle;

/**
 * Register only handles made by this synchronous build. The caller takes the finished solid.
 * A sub-shape or an unchanged transform can give us the same handle twice.
 */
export function withSolidHandles(cad: OcctKernel, build: (own: OwnShape) => ShapeHandle): ShapeHandle {
  const made = new Set<ShapeHandle>();
  const own: OwnShape = (handle) => {
    made.add(handle);
    return handle;
  };
  let result: ShapeHandle | undefined;
  try {
    result = build(own);
    return result;
  } catch (error) {
    // A trapped kernel is discarded by the worker. Never call it again during cleanup.
    if (isKernelMemoryFault(error)) made.clear();
    throw error;
  } finally {
    for (const handle of made) if (handle !== result) cad.release(handle);
  }
}
