import type { OcctKernel, ShapeHandle } from "occt-wasm";

const ELEMENTARY_SURFACES: ReadonlySet<string> = new Set(["plane", "cylinder", "cone", "sphere", "torus"]);
/** How far the mesh may lie off the body, in mm. */
const DEFLECTION = 0.02;

/**
 * The volume of a body, for a comparison that leaves a hundredth of it: over flat faces with free-form edges, as a letter
 * has them, the kernel takes seconds for the exact figure, up to eleven for one letter, and milliseconds for a mesh. That
 * is measured there, on a copy, as a mesh stays on the body; everywhere else the kernel's own figure is given.
 */
export function quickVolume(kernel: OcctKernel, body: ShapeHandle): number {
  const faces = kernel.getSubShapes(body, "face");
  const kinds = new Set<string>(faces.map((face) => kernel.surfaceType(face)));
  faces.forEach((face) => kernel.release(face));
  if (!kinds.has("plane") || [...kinds].every((kind) => ELEMENTARY_SURFACES.has(kind))) return Math.abs(kernel.getVolume(body));
  const copy = kernel.copy(body);
  try {
    const { positions, indices } = kernel.tessellate(copy, { linearDeflection: DEFLECTION, angularDeflection: 0.3 });
    const [ox, oy, oz] = positions;
    let sum = 0;
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
      const [ax, ay, az] = [positions[a] - ox, positions[a + 1] - oy, positions[a + 2] - oz];
      const [bx, by, bz] = [positions[b] - ox, positions[b + 1] - oy, positions[b + 2] - oz];
      const [cx, cy, cz] = [positions[c] - ox, positions[c + 1] - oy, positions[c + 2] - oz];
      sum += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    return Math.abs(sum) / 6;
  } finally {
    kernel.release(copy);
  }
}
