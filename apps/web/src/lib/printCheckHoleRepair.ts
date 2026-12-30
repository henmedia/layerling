import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { closeSmallMeshHoles, HOLE_FILL_MAX_RIM_SHARE } from "@/lib/meshHoleFill";
import { canPaintShape } from "@/lib/paint";
import { withRebasedPaint } from "@/lib/paintMesh";
import {
  PRINT_CHECK_HOLE_FILL_PROBE_MAX_TRIANGLES,
  PRINT_CHECK_MAX_FLAT_RIM_SHARE,
  printCheckOpenMeshes,
  printCheckTopLevelId,
  type PrintCheckOpenMesh,
} from "@/lib/printCheck";
import { displayShapeName } from "@/lib/shapeCatalog";
import { canonicalizeShape, preservesEdgeTreatmentSize, resizedImportedMeshPositions, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export { PRINT_CHECK_HOLE_FILL_PROBE_MAX_TRIANGLES, PRINT_CHECK_MAX_FLAT_RIM_SHARE };

export type HoleRepairLoss = "exact" | "group" | "paint" | "parametric";

function positionsToMeshData(name: string, positions: readonly number[]): MeshData {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  const triCount = Math.floor(positions.length / 9);
  for (let tri = 0; tri < triCount; tri += 1) {
    const base = tri * 9;
    const v0 = vertices.length;
    vertices.push(
      [positions[base], positions[base + 1], positions[base + 2]],
      [positions[base + 3], positions[base + 4], positions[base + 5]],
      [positions[base + 6], positions[base + 7], positions[base + 8]],
    );
    faces.push([v0, v0 + 1, v0 + 2]);
  }
  return { name, vertices, faces };
}

function meshDataToPositions(mesh: MeshData): number[] {
  const positions = new Array<number>(mesh.faces.length * 9);
  let at = 0;
  for (const [a, b, c] of mesh.faces) {
    const va = mesh.vertices[a];
    const vb = mesh.vertices[b];
    const vc = mesh.vertices[c];
    positions[at++] = va[0]; positions[at++] = va[1]; positions[at++] = va[2];
    positions[at++] = vb[0]; positions[at++] = vb[1]; positions[at++] = vb[2];
    positions[at++] = vc[0]; positions[at++] = vc[1]; positions[at++] = vc[2];
  }
  return positions;
}

function isShapeLocked(shape: WorkplaneShape): boolean {
  return Boolean(shape.locked || shape.groupedShapes?.some(isShapeLocked));
}

function hasParametricState(shape: WorkplaneShape): boolean {
  return Boolean(
    shape.parametricSource
    || shape.sketchProfile
    || shape.surfaceTexture
    || shape.surfaceTextureLayers?.length
    || shape.qrCode
    || shape.fan
    || shape.stepperMotor
    || shape.linearRail
    || shape.linearCarriage
    || shape.foldingHandle
    || shape.frenchCleat
    || shape.sbcBoard
    || shape.toolInsert
    || shape.energyChain
    || shape.energyChainPart,
  );
}

/**
 * Inspects which attributes of a single mesh body would be lost when replacing its mesh with a
 * repaired plain mesh (cheap metadata check, suitable for showing a warning beforehand in the UI).
 */
function metadataLossesForLeaf(shape: WorkplaneShape): HoleRepairLoss[] {
  const losses: HoleRepairLoss[] = [];
  if (shape.cadBrep || shape.importedMesh?.brepStep || shape.edgeTreatments?.length) losses.push("exact");
  if (shape.groupedShapes?.length && !shape.multicolor) losses.push("group");
  if (hasParametricState(shape)) losses.push("parametric");
  return losses;
}

/**
 * Fast probe used by `printCheckOpenMeshes` (off-thread) to determine whether `meshHoleFill.ts`
 * can close every opening of `shape` within `PRINT_CHECK_MAX_FLAT_RIM_SHARE`.
 */
export function canCloseSmallHolesInShape(shape: WorkplaneShape): boolean {
  if (!shape.importedMesh || shape.locked) return false;
  if (shape.importedMesh.triangleCount > PRINT_CHECK_HOLE_FILL_PROBE_MAX_TRIANGLES) return false;
  const sourcePositions = preservesEdgeTreatmentSize(shape) ? resizedImportedMeshPositions(shape) : shape.importedMesh.positions;
  if (!sourcePositions?.length) return false;
  const repair = closeSmallMeshHoles(
    positionsToMeshData(shape.name ?? shape.id, sourcePositions),
    HOLE_FILL_MAX_RIM_SHARE,
    PRINT_CHECK_MAX_FLAT_RIM_SHARE,
  );
  return repair.closed > 0 && repair.open === 0;
}

/**
 * Closes small/flat holes on a single leaf mesh shape, rebases paint where present, and verifies
 * with `printCheckOpenMeshes` that the resulting body is genuinely closed (0 open edges and
 * 0 non-manifold edges). Returns null when the holes cannot be closed cleanly.
 */
function repairLeafMeshShape(shape: WorkplaneShape): { shape: WorkplaneShape; closed: number; losses: HoleRepairLoss[] } | null {
  const source = shape.importedMesh;
  if (!source || shape.locked) return null;
  const asStanding = preservesEdgeTreatmentSize(shape);
  const sourcePositions = asStanding ? resizedImportedMeshPositions(shape) : source.positions;
  if (!sourcePositions?.length) return null;

  const repair = closeSmallMeshHoles(
    positionsToMeshData(shape.name ?? shape.id, sourcePositions),
    HOLE_FILL_MAX_RIM_SHARE,
    PRINT_CHECK_MAX_FLAT_RIM_SHARE,
  );
  if (repair.closed === 0 || repair.open > 0) return null;

  const positions = meshDataToPositions(repair.mesh);
  const triangleCount = repair.mesh.faces.length;
  if (triangleCount < 4) return null;

  const losses = metadataLossesForLeaf(shape);
  const plain = canonicalizeShape({
    ...shape,
    kind: "mesh",
    importedMesh: {
      positions,
      baseWidth: asStanding ? shapeWidth(shape) : source.baseWidth,
      baseDepth: asStanding ? shapeDepth(shape) : source.baseDepth,
      baseHeight: asStanding ? shape.height : source.baseHeight,
      triangleCount,
      sourceFormat: "json",
    },
    groupedShapes: undefined,
    groupOperation: undefined,
    groupedBaseWidth: undefined,
    groupedBaseDepth: undefined,
    groupedBaseHeight: undefined,
    groupResize: undefined,
    multicolor: undefined,
    multicolorFromPaint: undefined,
    parametricSource: undefined,
    qrCode: undefined,
    fan: undefined,
    stepperMotor: undefined,
    linearRail: undefined,
    linearCarriage: undefined,
    foldingHandle: undefined,
    frenchCleat: undefined,
    sbcBoard: undefined,
    toolInsert: undefined,
    energyChain: undefined,
    energyChainPart: undefined,
    edgeTreatments: undefined,
    edgeTreatmentHistory: undefined,
    edgeResizeMode: undefined,
    cadBrep: undefined,
    cadBrepFrame: undefined,
    cadPrimitiveFrame: undefined,
    cadDisplayEdges: undefined,
    cadDisplayEdgesVersion: undefined,
    sketchProfile: undefined,
    sketchOperation: undefined,
    sketchRevolve: undefined,
    sketchPose: undefined,
    surfaceTexture: undefined,
    surfaceTextureMask: undefined,
    keepShapeZone: undefined,
    surfaceTextureLayers: undefined,
  });

  const repainted = shape.paint?.length && canPaintShape(plain) ? withRebasedPaint(shape, plain) : plain;
  if (shape.paint?.length && canPaintShape(shape) && !repainted.paint?.length) {
    losses.push("paint");
  }

  // Verify afterwards that the repaired body is actually closed (0 open edges, 0 non-manifold edges).
  if (printCheckOpenMeshes([repainted]).length > 0) return null;

  return { shape: repainted, closed: repair.closed, losses };
}

/**
 * Repairs small holes in a top-level shape:
 * - For a multicolor bundle (`shape.multicolor && shape.groupedShapes?.length`), repairs only the
 *   open child(ren) in place so group structure and every child's colour stay intact.
 * - For a regular mesh or boolean group whose own mesh is open, repairs the leaf mesh directly.
 */
export function repairSmallHolesInShape(
  shape: WorkplaneShape,
): { shape: WorkplaneShape; closed: number; losses: HoleRepairLoss[] } | null {
  if (isShapeLocked(shape)) return null;
  if (shape.multicolor && shape.groupedShapes?.length) {
    let totalClosed = 0;
    let changedAny = false;
    const losses = new Set<HoleRepairLoss>();
    const nextChildren = shape.groupedShapes.map((child) => {
      if (!child.importedMesh && !child.groupedShapes?.length) return child;
      const isChildOpen = child.multicolor && child.groupedShapes?.length
        ? true
        : printCheckOpenMeshes([child]).length > 0;
      if (!isChildOpen) return child;
      const repaired = repairSmallHolesInShape(child);
      if (!repaired) return child;
      changedAny = true;
      totalClosed += repaired.closed;
      repaired.losses.forEach((loss) => losses.add(loss));
      return repaired.shape;
    });
    if (!changedAny) return null;
    return {
      shape: { ...shape, groupedShapes: nextChildren },
      closed: totalClosed,
      losses: [...losses],
    };
  }
  return repairLeafMeshShape(shape);
}

/**
 * Cheap metadata summary of what would be lost when repairing the closeable open meshes in `shapes`,
 * used to warn the user beforehand in the Print Check panel.
 */
export function openMeshRepairLosses(
  shapes: readonly WorkplaneShape[],
  openMeshes: readonly PrintCheckOpenMesh[],
): HoleRepairLoss[] {
  const losses = new Set<HoleRepairLoss>();
  const topIds = new Set(
    openMeshes
      .filter((mesh) => mesh.canCloseHoles === true)
      .map((mesh) => printCheckTopLevelId(shapes, mesh.id))
      .filter((id): id is string => Boolean(id)),
  );
  const visit = (shape: WorkplaneShape) => {
    if (isShapeLocked(shape)) return;
    if (shape.multicolor && shape.groupedShapes?.length) {
      shape.groupedShapes.forEach(visit);
      return;
    }
    metadataLossesForLeaf(shape).forEach((loss) => losses.add(loss));
  };
  for (const id of topIds) {
    const shape = shapes.find((candidate) => candidate.id === id);
    if (shape) visit(shape);
  }
  return [...losses];
}

export type PrintCheckHoleRepairOutcome = {
  changed: boolean;
  shapes: WorkplaneShape[];
  repairedIds: string[];
  repairedNames: string[];
  closedHoles: number;
  uncloseableNames: string[];
  lockedNames: string[];
  losses: HoleRepairLoss[];
};

/**
 * Attempts to close small/flat holes on all reported open meshes in `shapes`.
 * Only bodies whose openings are closed and verified closed afterwards are replaced;
 * any body that cannot be closed (or is locked) is left completely untouched.
 */
export function applyPrintCheckHoleRepair(
  shapes: readonly WorkplaneShape[],
  openMeshes: readonly PrintCheckOpenMesh[],
): PrintCheckHoleRepairOutcome {
  const targetTopIds: string[] = [];
  const seen = new Set<string>();
  for (const mesh of openMeshes) {
    const topId = printCheckTopLevelId(shapes, mesh.id);
    if (topId && !seen.has(topId)) {
      seen.add(topId);
      targetTopIds.push(topId);
    }
  }

  const repairedById = new Map<string, WorkplaneShape>();
  const repairedIds: string[] = [];
  const repairedNames: string[] = [];
  const uncloseableNames: string[] = [];
  const lockedNames: string[] = [];
  const losses = new Set<HoleRepairLoss>();
  let closedHoles = 0;

  for (const topId of targetTopIds) {
    const shape = shapes.find((candidate) => candidate.id === topId);
    if (!shape) continue;
    const name = displayShapeName(shape);
    if (isShapeLocked(shape)) {
      lockedNames.push(name);
      continue;
    }
    const repaired = repairSmallHolesInShape(shape);
    if (!repaired) {
      uncloseableNames.push(name);
      continue;
    }
    // For multicolor bundles, confirm no remaining open children were left uncloseable.
    const stillOpen = repaired.shape.multicolor && repaired.shape.groupedShapes?.length
      ? repaired.shape.groupedShapes.some((child) => child.importedMesh && printCheckOpenMeshes([child]).length > 0)
      : printCheckOpenMeshes([repaired.shape]).length > 0;
    if (stillOpen) {
      uncloseableNames.push(name);
      continue;
    }
    repairedById.set(topId, repaired.shape);
    repairedIds.push(topId);
    repairedNames.push(name);
    closedHoles += repaired.closed;
    repaired.losses.forEach((loss) => losses.add(loss));
  }

  if (repairedById.size === 0) {
    return {
      changed: false,
      shapes: [...shapes],
      repairedIds,
      repairedNames,
      closedHoles: 0,
      uncloseableNames,
      lockedNames,
      losses: [],
    };
  }

  return {
    changed: true,
    shapes: shapes.map((shape) => repairedById.get(shape.id) ?? shape),
    repairedIds,
    repairedNames,
    closedHoles,
    uncloseableNames,
    lockedNames,
    losses: [...losses],
  };
}
