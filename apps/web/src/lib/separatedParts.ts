import { exportFaceColors, multicolorExportSolids, resolvedExportColor, type PartColorSolid } from "@/lib/editorBooleans";
import { boundsForPositions, cleanModelDimension, meshForShape, MIN_SHAPE_DIMENSION, type MeshData } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { t } from "@/lib/i18n";
import { createLocalId } from "@/lib/localIds";
import { meshFaceComponents, withCavitiesJoined } from "@/lib/meshPartCount";
import { displayShapeName, keepDefaultName } from "@/lib/shapeCatalog";
import { canonicalizeShape, cleanNearZero } from "@/lib/workplaneShapes";
import { canPaintShape } from "@/lib/paint";
import { madeToKeep } from "@/lib/manifoldHandle";
import { paintedWorldMesh } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import type { WorkplaneShape } from "@/types/layerling";

/** Points this close (mm) are one when a mesh is taken apart into its loose pieces. */
export const SEPARATE_PARTS_VERTEX_TOLERANCE = 0.0005;

export function meshComponentShape(source: WorkplaneShape, mesh: MeshData, faceIndices: number[], partIndex: number, totalParts: number, color = source.color): WorkplaneShape | null {
  const worldPositions: number[] = [];
  faceIndices.forEach((faceIndex) => {
    const face = mesh.faces[faceIndex];
    if (!face) return;
    face.forEach((vertexIndex) => {
      const vertex = mesh.vertices[vertexIndex];
      if (vertex) worldPositions.push(vertex[0], vertex[1], vertex[2]);
    });
  });

  const bounds = boundsForPositions(worldPositions);
  if (!bounds) return null;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerZ = (bounds.minZ + bounds.maxZ) / 2;
  const rawWidth = Math.max(MIN_SHAPE_DIMENSION, bounds.maxX - bounds.minX);
  const rawHeight = Math.max(MIN_SHAPE_DIMENSION, bounds.maxY - bounds.minY);
  const rawDepth = Math.max(MIN_SHAPE_DIMENSION, bounds.maxZ - bounds.minZ);
  const width = cleanModelDimension(rawWidth);
  const height = cleanModelDimension(rawHeight);
  const depth = cleanModelDimension(rawDepth);
  const positions = worldPositions.map((value, index) => {
    if (index % 3 === 0) return value - centerX;
    if (index % 3 === 1) return value - bounds.minY;
    return value - centerZ;
  });

  return keepDefaultName(source, canonicalizeShape({
    id: createLocalId(`${source.id}-part`),
    name: totalParts > 1 ? t("inspector.separatedPartName", { name: displayShapeName(source), index: partIndex + 1 }) : source.name,
    kind: "mesh",
    color,
    // Drawn as the body was, as a split's halves are: a see-through or wood-look part came out plain (GP34-80).
    ...(source.finish !== undefined ? { finish: source.finish } : {}),
    ...(source.transparent !== undefined ? { transparent: source.transparent } : {}),
    hole: source.hole || undefined,
    x: cleanNearZero(centerX, 0.0005),
    z: cleanNearZero(centerZ, 0.0005),
    elevation: cleanNearZero(bounds.minY, 0.0005),
    size: Math.max(width, depth),
    width,
    depth,
    height,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions,
      baseWidth: rawWidth,
      baseDepth: rawDepth,
      baseHeight: rawHeight,
      triangleCount: Math.floor(positions.length / 9),
      sourceFormat: "json",
    },
    locked: false,
    hidden: source.hidden,
  }));
}

/**
 * The colour of a loose piece of a body that shows its parts' own colours (Multicolor): the one all its faces are drawn
 * in. Null for a body of one colour, and for a piece whose parts have several: one plain mesh cannot show them.
 */
function pieceColor(mesh: MeshData, faceIndices: readonly number[], solids: PartColorSolid[] | null) {
  if (!solids?.length) return null;
  const piece: MeshData = { name: mesh.name, vertices: mesh.vertices, faces: faceIndices.flatMap((index) => (mesh.faces[index] ? [mesh.faces[index]] : [])) };
  // A face no part lies behind (a sliver on a cut edge) says nothing about the piece.
  const seen = exportFaceColors(piece, solids, "").filter(Boolean);
  // #d41721 is #D41721.
  return seen.length && seen.every((color) => color.toLowerCase() === seen[0].toLowerCase()) ? seen[0] : null;
}

/** The loose pieces of a body as bodies of their own, or none when it hangs together. */
export function separateMeshParts(shape: WorkplaneShape) {
  // A painted body goes with its paint cut in, and each piece takes its own faces' colours along.
  const painted = shape.paint?.length && canPaintShape(shape) ? madeToKeep(() => paintedWorldMesh(shape)) : null;
  const mesh = painted?.mesh ?? madeToKeep(() => meshForShape(shape));
  // A closed cavity stays with the shell around it: torn out it became a body turned inside out (Antigravity round 31).
  const components = withCavitiesJoined(mesh, meshFaceComponents(mesh, SEPARATE_PARTS_VERTEX_TOLERANCE).filter((component) => component.length > 0), SEPARATE_PARTS_VERTEX_TOLERANCE);
  if (components.length <= 1) return [];
  const solids = shape.hole ? null : multicolorExportSolids(shape);
  const own = resolvedExportColor(shape);
  return components
    .map((component, index) => {
      if (painted) {
        const colors = component.map((face) => painted.faceColors[face]);
        const one = colors.every((color) => exportColorKey(color) === exportColorKey(colors[0]));
        const part = meshComponentShape(shape, mesh, component, index, components.length, one ? colors[0] : own);
        return part && withFaceColors(part, colors);
      }
      return meshComponentShape(shape, mesh, component, index, components.length, pieceColor(mesh, component, solids) ?? own);
    })
    .filter((part): part is WorkplaneShape => Boolean(part));
}
