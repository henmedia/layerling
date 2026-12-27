import { disposeManifold, shapeToManifoldSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, type ManifoldSolid } from "@/lib/editorMeshCore";
import { createLocalId } from "@/lib/localIds";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { SHELL_INSERT_RULE, shellInsertForSolids, type ShellInsertError, type ShellInsertFrontKind, type ShellInsertKnobKind } from "@/lib/shellInsert";
import type { ShellRailKind } from "@/lib/shellRailLimits";
import { canonicalizeShape, shapeDepth } from "@/lib/workplaneShapes";
import { noteManifoldFault } from "@/lib/manifoldHandle";
import { isProgramLoadError } from "@/lib/programLoadError";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

/** How far in front of its box a loose insert is laid, in mm. */
export const SHELL_INSERT_SPACING = 10;

/**
 * The rule (`SHELL_INSERT_RULE`) the insert of a box is made by: today's for a new one; made again in the place of `old`,
 * the one that was made by, so an insert of a saved design stays as it is.
 */
export function shellInsertRule(old: WorkplaneShape | undefined): number | undefined {
  return old?.insertFor ? old.insertFor.rule : SHELL_INSERT_RULE;
}

/**
 * The loose insert (shellInsert.ts) for the box `smooth`, hollowed without its dividers, from `divided`, the same box
 * hollowed with them: a body of its own in the box's colour that remembers its box (`insertFor`), sitting in the box
 * where it goes. `shellInsertLaid` lays it in front of the box to print. With `plain` it is a tray without dividers,
 * `height` high and lying `seat` above the floor (on a shelf ledge), and `divided` may be the box itself; `knob` puts a
 * knob or a grip bar of `knobSize` on the wall it has in the open side of a box open there as well as at the top,
 * `rails` lays it on the rails the box has, and `front` puts a front before the box's face. `rule` (`shellInsertRule`) is
 * kept with it.
 */
export async function shellInsertForShapes(divided: WorkplaneShape, smooth: WorkplaneShape, options: { play?: number; name: string; also?: WorkplaneShape; hardware?: WorkplaneShape[]; lidPosts?: boolean; edgeHinges?: readonly ShellSide[]; filledHinge?: number; wall?: number; lidRoom?: number; plain?: boolean; height?: number; seat?: number; knob?: ShellInsertKnobKind; knobSize?: number; rails?: ShellRailKind; railSize?: number; front?: ShellInsertFrontKind; rule: number | undefined }): Promise<{ insert: WorkplaneShape; height: number; plate: number; play: number } | { error: ShellInsertError | "kernel" | "load" }> {
  const created: ManifoldSolid[] = [];
  try {
    const runtime = await getManifoldRuntime();
    const withWalls = shapeToManifoldSolid(runtime, divided, created);
    const without = shapeToManifoldSolid(runtime, smooth, created);
    // The box as it stands in the design, where a lid put posts for its magnets into its corners since.
    const also = options.also ? shapeToManifoldSolid(runtime, options.also, created) : null;
    if (!withWalls || !without) return { error: "kernel" };
    // What a lid put onto the box, each part a body of its own: a drawer that must fit goes in below it.
    const parts = (options.hardware ?? []).map((part) => shapeToManifoldSolid(runtime, part, created)).filter((part) => part !== null);
    const hardware = parts.length ? runtime.Manifold.union(parts) : null;
    if (hardware) created.push(hardware);
    const result = shellInsertForSolids(runtime, withWalls, without, { play: options.play, also, hardware, lidPosts: options.lidPosts, edgeHinges: options.edgeHinges, filledHinge: options.filledHinge, wall: options.wall, lidRoom: options.lidRoom, plain: options.plain, height: options.height, seat: options.seat, knob: options.knob, knobSize: options.knobSize, rails: options.rails, railSize: options.railSize, front: options.front, rule: options.rule });
    if ("error" in result) return result;
    created.push(result.insert);
    const mesh = result.insert.getMesh();
    const positions: number[] = [];
    try {
      for (let index = 0; index < mesh.triVerts.length; index += 1) {
        const offset = mesh.triVerts[index] * mesh.numProp;
        positions.push(mesh.vertProperties[offset], mesh.vertProperties[offset + 1], mesh.vertProperties[offset + 2]);
      }
    } finally {
      // The mesh is the kernel's own memory, like the solid it came from.
      disposeManifold(mesh);
    }
    const shape = splitShapeFromWorldPositions(smooth, positions, createLocalId(`${smooth.id}-insert`), options.name);
    if (!shape) return { error: "tooSmall" };
    return { insert: canonicalizeShape({ ...shape, hidden: false, insertFor: { body: smooth.id, ...(options.rule !== undefined ? { rule: options.rule } : {}) } }), height: result.height, plate: result.plate, play: result.play };
  } catch (error) {
    if (isProgramLoadError(error)) return { error: "load" };
    noteManifoldFault(error);
    return { error: "kernel" };
  } finally {
    Array.from(new Set(created)).forEach(disposeManifold);
  }
}

/** The insert laid in front of its box (`box`: the box's bounds), on the plate at the box's foot, ready to print. */
export function shellInsertLaid(insert: WorkplaneShape, box: { minX: number; maxX: number; minY: number; maxZ: number }): WorkplaneShape {
  return { ...insert, x: (box.minX + box.maxX) / 2, z: box.maxZ + SHELL_INSERT_SPACING + shapeDepth(insert) / 2, elevation: box.minY };
}
