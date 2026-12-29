import * as THREE from "three";
import { disposeBoundsTree } from "three-mesh-bvh";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, exportColorOrder, exportFaceColors, keptExportMeshes, multicolorExportSolids, resolvedExportColor, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { importedMeshWorldPositions, meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { exportColorGroups, overlappingExportClusters, type ExportBounds } from "@/lib/exportUnion";
import { exportMeshesToObjBytes, type ExportSoup } from "@/lib/objExport";
import { facesBelow, paintedExportFaceColors, paintedWorldMesh } from "@/lib/paintMesh";
import { exportMeshesToStl, exportTriangleSoupsToStl } from "@/lib/stlExport";
import { exportMeshesTo3mfAsync } from "@/lib/threemfExport";
import type { FilamentNumbers } from "@/lib/filamentNumbers";
import { isNonSolidShape, mirroredAxisCount } from "@/lib/workplaneShapes";
import { ensureVasePatternMapsForShapes } from "@/lib/vasePatternMaps";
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
  /** For a 3MF: its filaments in their order, null for an unused one (#2636), as the file writes them. */
  filamentColors?: (string | null)[];
};

/**
 * The STL, 3MF or OBJ file of the given bodies: loose holes cut the bodies they reach (#203), bodies lying in each
 * other are joined (STL) or kept apart by colour (3MF, OBJ), a group showing its parts in their own colours keeps
 * them (#153) and a painted body its paint. `title` is the name a 3MF carries, `thumbnail` (PNG bytes) its picture.
 *
 * One function for the export window and the bridge, so that it can run in the geometry worker
 * (meshExportFileOffThread in lib/geometryWorker.ts): on the page it held the editor for seconds on a large design.
 */
export async function meshExportFile(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array, options: MeshExportOptions = {}): Promise<MeshExportFile> {
  await ensureVasePatternMapsForShapes(shapes);
  return (await importedMeshesExportFile(shapes, format, title, thumbnail, options)) ?? joinedMeshExportFile(shapes, format, title, thumbnail, options);
}

export type MeshExportOptions = {
  /**
   * "Keep overlapping bodies as they are" in the export window (#2489): bodies that lie in each other are neither
   * joined nor cut for each other's colour, each goes into the file whole, in the order of the design. For a file
   * that is worked on in another program; a slicer reports such bodies as errors or prints the overlap twice.
   * Loose holes still cut, and a painted body or a group in its parts' colours keeps its colours.
   */
  keepOverlaps?: boolean;
  /** For a 3MF: the filament number a colour goes in as, the design's own (#2636, filamentNumbers.ts). */
  filaments?: FilamentNumbers;
  /** For a 3MF: its colours in the order of the design, where the shapes given are not the design's own any more. */
  colorOrder?: string[];
  /**
   * For each of the shapes, the coloured group it stands for where it goes in as a painted body, else null: the faces a
   * loose hole or a body of another colour cuts into it take the colour of the part they run through, not the body's.
   */
  groups?: readonly (WorkplaneShape | null)[];
};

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
 * The bodies of a design that is nothing but imported meshes standing apart, with no hole among them, as their
 * triangles stand in the world; null for anything else: a hole, a body that is no plain imported mesh (or one with
 * a taper, a twist or a slope, which move its corners first), or bodies that touch. Nothing is cut and nothing
 * joined then, so a file is these triangles.
 */
function standaloneImportedMeshes(shapes: readonly WorkplaneShape[], keepOverlaps = false): Array<{ shape: WorkplaneShape; positions: Float64Array; reversed: boolean }> | null {
  const bodies = shapes.filter((shape) => !isNonSolidShape(shape));
  if (bodies.length === 0 || bodies.some((shape) => shape.hole)) return null;
  const soups: Array<{ shape: WorkplaneShape; positions: Float64Array; reversed: boolean }> = [];
  const bounds: Array<ExportBounds | null> = [];
  for (const shape of bodies) {
    if ((shape.importedMesh?.positions.length ?? 0) % 9 !== 0) return null;
    const positions = importedMeshWorldPositions(shape);
    if (!positions) return null;
    soups.push({ shape, positions, reversed: mirroredAxisCount(shape) % 2 === 1 });
    if (!keepOverlaps) bounds.push(soupBounds(positions));
  }
  // Kept as they are, bodies that touch are written like bodies that stand apart.
  if (!keepOverlaps && overlappingExportClusters(bounds).some((cluster) => cluster.length > 1)) return null;
  return soups;
}

/**
 * The STL of bodies that are all imported meshes standing apart, with no hole among them. Written straight off
 * their numbers, it is byte for byte the file the long way writes (meshExportFile.test.ts holds the two together),
 * without that way's array for every corner and every triangle: for a mesh of half a million triangles those took
 * half a gigabyte while the file was made. Null for anything else (standaloneImportedMeshes).
 */
export function importedMeshesStlFile(shapes: readonly WorkplaneShape[], options: MeshExportOptions = {}): MeshExportFile | null {
  const soups = standaloneImportedMeshes(shapes, options.keepOverlaps);
  if (!soups) return null;
  return {
    bytes: new Uint8Array(exportTriangleSoupsToStl(soups)),
    bodies: soups.length,
    triangles: soups.reduce((total, soup) => total + soup.positions.length / 9, 0),
    merged: 0,
    failed: 0,
    splinters: 0,
  };
}

/**
 * The short way for all three formats: importedMeshesStlFile for an STL, and the same for a 3MF or an OBJ of such
 * bodies when each goes in the one colour it has. A painted body and a group (which may show its parts' colours)
 * take the long way, which knows their colours per face. The writers weld the corners themselves, so what comes out
 * is the long way's file: its 3MF model and its OBJ, text for text.
 *
 * The long way writes bodies of several colours colour by colour, in the order the colours first come; so does this.
 */
export async function importedMeshesExportFile(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array, options: MeshExportOptions = {}): Promise<MeshExportFile | null> {
  if (format === "stl") return importedMeshesStlFile(shapes, options);
  const solids = shapes.filter((shape) => !isNonSolidShape(shape));
  if (solids.some((shape) => shape.paint?.length || shape.groupedShapes?.length)) return null;
  const soups = standaloneImportedMeshes(shapes, options.keepOverlaps);
  if (!soups) return null;
  const colours = exportColorGroups(soups.map(({ shape }) => resolvedExportColor(shape)));
  // Kept as they are, the bodies stay in the order of the design, as the long way leaves them then.
  const ordered = colours.length > 1 && !options.keepOverlaps ? colours.flat().map((index) => soups[index]) : soups;
  const bodies = ordered.map(({ shape, positions, reversed }): ExportSoup => ({
    // The name the long way's mesh carries (meshForShape), which a 3MF replaces by the body's own where it has one.
    name: format === "3mf" && shape.name ? shape.name : shape.name.replace(/[^a-z0-9_-]+/gi, "_") || "shape",
    color: resolvedExportColor(shape),
    positions,
    reversed,
  }));
  let filamentColors: (string | null)[] | undefined;
  const bytes = format === "3mf"
    ? await exportMeshesTo3mfAsync(bodies, { title, colorOrder: options.colorOrder ?? exportColorOrder(shapes), filaments: options.filaments, onFilaments: (written) => { filamentColors = written; }, thumbnail })
    : exportMeshesToObjBytes(bodies);
  return {
    bytes,
    bodies: bodies.length,
    triangles: bodies.reduce((total, body) => total + body.positions.length / 9, 0),
    merged: 0,
    failed: 0,
    splinters: 0,
    ...(filamentColors ? { filamentColors } : {}),
  };
}

function freeProbes(solids: ReturnType<typeof multicolorExportSolids>) {
  solids?.forEach(({ probe }) => {
    disposeBoundsTree.call(probe.geometry);
    probe.geometry.dispose();
    (probe.material as THREE.Material).dispose();
  });
}

/** The long way, for every format and every body: see meshExportFile. */
export async function joinedMeshExportFile(shapes: readonly WorkplaneShape[], format: MeshExportFormat, title: string, thumbnail?: Uint8Array, options: MeshExportOptions = {}): Promise<MeshExportFile> {
  const { solids: cutSolids, meshes, cut: wasCut, holeCutsFailed } = await exportBodiesWithLooseHoles(shapes, { painted: format !== "stl" });
  const joined = options.keepOverlaps
    // Each body whole, as it is drawn and as its loose holes left it: nothing joined, nothing cut for another's colour.
    ? keptExportMeshes(meshes, wasCut)
    : await (format === "stl" ? unionOverlappingExportMeshes(cutSolids, meshes, wasCut) : colorSeparatedExportMeshes(cutSolids, meshes, wasCut, { painted: true }));
  // The part probes of a source are built once per export, however many pieces it was cut into, and freed at the end
  // even when a step throws (round 35, 17.2).
  const probesBySource = new Map<number, ReturnType<typeof multicolorExportSolids>>();
  const probesOf = (sourceIndex: number) => {
    if (!probesBySource.has(sourceIndex)) {
      const source = cutSolids[sourceIndex];
      probesBySource.set(sourceIndex, source ? multicolorExportSolids(source) : null);
    }
    return probesBySource.get(sourceIndex) ?? null;
  };
  const partFaceColors = (mesh: MeshData, sourceIndex: number) => {
    const source = cutSolids[sourceIndex];
    const painted = paintedExportFaceColors(mesh, source);
    if (painted) return painted;
    const solids = source ? probesOf(sourceIndex) : null;
    if (!source || !solids) return undefined;
    return exportFaceColors(mesh, solids, source.color);
  };
  const groupOf = new Map(shapes.map((shape, index) => [shape, options.groups?.[index]]));
  const faceColorsOf = (mesh: MeshData, index: number) => {
    const source = cutSolids[joined.quellen[index]];
    const colors = partFaceColors(mesh, joined.quellen[index]);
    const group = joined.gestutzt[index] ? groupOf.get(source) : null;
    if (!group) return colors;
    const under = facesBelow(mesh, paintedWorldMesh(source)?.mesh ?? meshForShape(source));
    const solids = under.includes(undefined) ? multicolorExportSolids(group) : null;
    if (!solids) return colors;
    try {
      const ofParts = exportFaceColors(mesh, solids, source.color);
      return ofParts.map((color, face) => (under[face] === undefined ? color : colors?.[face] ?? source.color));
    } finally {
      freeProbes(solids);
    }
  };
  let bytes: Uint8Array;
  let filamentColors: (string | null)[] | undefined;
  try {
    if (format === "stl") {
      bytes = new Uint8Array(exportMeshesToStl(joined.meshes));
    } else if (format === "3mf") {
      const bodies = joined.meshes.map((mesh, index) => {
        const source = cutSolids[joined.quellen[index]];
        // A Multicolor group of parts in one colour goes in that colour, as it is shown, not in its own hidden one.
        return { ...mesh, name: source?.name || mesh.name, color: resolvedExportColor(source), faceColors: faceColorsOf(mesh, index) };
      });
      // The colours in the order the export window lists them: the slicer's filaments 1, 2, 3 ...
      bytes = await exportMeshesTo3mfAsync(bodies, { title, colorOrder: options.colorOrder ?? exportColorOrder(shapes), filaments: options.filaments, onFilaments: (written) => { filamentColors = written; }, thumbnail });
    } else {
      const bodies = joined.meshes.map((mesh, index) => ({ ...mesh, color: resolvedExportColor(cutSolids[joined.quellen[index]]), faceColors: faceColorsOf(mesh, index) }));
      bytes = exportMeshesToObjBytes(bodies);
    }
  } finally {
    for (const solids of probesBySource.values()) freeProbes(solids);
  }
  return {
    bytes,
    bodies: joined.meshes.length,
    triangles: joined.meshes.reduce((total, mesh) => total + mesh.faces.length, 0),
    merged: joined.verschmolzen,
    failed: joined.gescheitert + holeCutsFailed,
    splinters: joined.splinters,
    ...(filamentColors ? { filamentColors } : {}),
  };
}
