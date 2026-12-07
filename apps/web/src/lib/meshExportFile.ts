import * as THREE from "three";
import { disposeBoundsTree } from "three-mesh-bvh";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, exportColorOrder, exportFaceColors, multicolorExportSolids, resolvedExportColor, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { importedMeshWorldPositions, type MeshData } from "@/lib/editorMeshCore";
import { overlappingExportClusters, type ExportBounds } from "@/lib/exportUnion";
import { exportMeshesToObjBytes } from "@/lib/objExport";
import { paintedExportFaceColors } from "@/lib/paintMesh";
import { exportMeshesToStl, exportTriangleSoupsToStl, type StlExportSoup } from "@/lib/stlExport";
import { exportMeshesTo3mfAsync } from "@/lib/threemfExport";
import { isNonSolidShape, mirroredAxisCount } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

export type MeshExportFormat = "stl" | "3mf" | "obj";

/** A mesh file as it is written, and what making it did to the bodies. */
export type MeshExportFile = {
  bytes: Uint8Array;
  /** The bodies in the file and their triangles together. */
  bodies: number;
  triangles: number;
  /** Bodies that lay in each other and were joined into one. */
  merged: number;
  /** Joins and cuts by loose holes that failed; those bodies are written as they were. */
  failed: number;
  /** Tiny loose pieces a cut left behind, which are not written (#352). */
  splinters: number;
};

/**
 * The STL, 3MF or OBJ file of the given bodies: loose holes cut the bodies they reach (#203), bodies lying in each
 * other are joined (STL) or kept apart by colour (3MF, OBJ), a group showing its parts in their own colours keeps
 * them (#153) and a painted body its paint. `title` is the name a 3MF carries, `thumbnail` (PNG bytes) its picture.
 *
 * One function for the export window and the bridge, so that it can run in the geometry worker
 * (meshExportFileOffThread in lib/geometryWorker.ts): on the page it held the editor for seconds on a large design.
 */
export async function meshExportFile(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array): Promise<MeshExportFile> {
  return (format === "stl" ? importedMeshesStlFile(shapes) : null) ?? joinedMeshExportFile(shapes, format, title, thumbnail);
}

/** As meshBounds reads them off a mesh's corners: a corner that is not a number is left out, none at all gives null. */
function soupBounds(positions: Float64Array): ExportBounds | null {
  let minX = Number.POSITIVE_INFINITY, minY = Number.POSITIVE_INFINITY, minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY, maxY = Number.NEGATIVE_INFINITY, maxZ = Number.NEGATIVE_INFINITY;
  for (let at = 0; at < positions.length; at += 3) {
    const x = positions[at], y = positions[at + 1], z = positions[at + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }
  if (![minX, minY, minZ, maxX, maxY, maxZ].every(Number.isFinite)) return null;
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

/**
 * The STL of bodies that are all imported meshes standing apart, with no hole among them: nothing is cut and
 * nothing joined, so the file is their triangles as they stand in the world. Written straight off their numbers,
 * it is byte for byte the file the long way writes (meshExportFile.test.ts holds the two together), without that
 * way's array for every corner and every triangle: for a mesh of half a million triangles those took half a
 * gigabyte while the file was made. Null for anything else: a hole, a body that is no plain imported mesh (or one
 * with a taper, a twist or a slope, which move its corners first), or bodies that touch.
 */
export function importedMeshesStlFile(shapes: readonly WorkplaneShape[]): MeshExportFile | null {
  const bodies = shapes.filter((shape) => !isNonSolidShape(shape));
  if (bodies.length === 0 || bodies.some((shape) => shape.hole)) return null;
  const soups: StlExportSoup[] = [];
  const bounds: Array<ExportBounds | null> = [];
  for (const shape of bodies) {
    if ((shape.importedMesh?.positions.length ?? 0) % 9 !== 0) return null;
    const positions = importedMeshWorldPositions(shape);
    if (!positions) return null;
    soups.push({ positions, reversed: mirroredAxisCount(shape) % 2 === 1 });
    bounds.push(soupBounds(positions));
  }
  if (overlappingExportClusters(bounds).some((cluster) => cluster.length > 1)) return null;
  return {
    bytes: new Uint8Array(exportTriangleSoupsToStl(soups)),
    bodies: soups.length,
    triangles: soups.reduce((total, soup) => total + soup.positions.length / 9, 0),
    merged: 0,
    failed: 0,
    splinters: 0,
  };
}

/** The long way, for every format and every body: see meshExportFile. */
export async function joinedMeshExportFile(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array): Promise<MeshExportFile> {
  const { solids: cutSolids, meshes, cut: wasCut, holeCutsFailed } = await exportBodiesWithLooseHoles(shapes, { painted: format !== "stl" });
  const joined = await (format === "stl" ? unionOverlappingExportMeshes(cutSolids, meshes, wasCut) : colorSeparatedExportMeshes(cutSolids, meshes, wasCut));
  const partFaceColors = (mesh: MeshData, sourceIndex: number) => {
    const source = cutSolids[sourceIndex];
    const painted = paintedExportFaceColors(mesh, source);
    if (painted) return painted;
    const solids = source ? multicolorExportSolids(source) : null;
    if (!source || !solids) return undefined;
    const colors = exportFaceColors(mesh, solids, source.color);
    solids.forEach(({ probe }) => {
      disposeBoundsTree.call(probe.geometry);
      probe.geometry.dispose();
      (probe.material as THREE.Material).dispose();
    });
    return colors;
  };
  let bytes: Uint8Array;
  if (format === "stl") {
    bytes = new Uint8Array(exportMeshesToStl(joined.meshes));
  } else if (format === "3mf") {
    const bodies = joined.meshes.map((mesh, index) => {
      const source = cutSolids[joined.quellen[index]];
      // A Multicolor group of parts in one colour goes in that colour, as it is shown, not in its own hidden one.
      return { ...mesh, name: source?.name || mesh.name, color: resolvedExportColor(source), faceColors: partFaceColors(mesh, joined.quellen[index]) };
    });
    // The colours in the order the export window lists them: the slicer's filaments 1, 2, 3 ...
    bytes = await exportMeshesTo3mfAsync(bodies, { title, colorOrder: exportColorOrder(shapes), thumbnail });
  } else {
    const bodies = joined.meshes.map((mesh, index) => ({ ...mesh, color: resolvedExportColor(cutSolids[joined.quellen[index]]), faceColors: partFaceColors(mesh, joined.quellen[index]) }));
    bytes = exportMeshesToObjBytes(bodies);
  }
  return {
    bytes,
    bodies: joined.meshes.length,
    triangles: joined.meshes.reduce((total, mesh) => total + mesh.faces.length, 0),
    merged: joined.verschmolzen,
    failed: joined.gescheitert + holeCutsFailed,
    splinters: joined.splinters,
  };
}
