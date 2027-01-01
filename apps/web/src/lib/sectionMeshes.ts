import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, exportBundleScopeOf, resolvedExportColor, sectionPartColorMeshes, visibleExportShapes } from "@/lib/editorBooleans";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { boundsOverlap, meshBounds } from "@/lib/exportUnion";
import { displayShapeName } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

export type SectionMeshPart = {
  name: string;
  sourceId: string | null;
  ownerIds: string[];
  color: string;
  seeThrough: boolean;
  /** Which entry of `colorGroups` holds the parts of this body, when it is a group in several colours. */
  colorGroup?: number;
};

/** One part of a group in several colours, closed, where the group draws it (lib/sectionPartColors.ts). */
export type SectionColorPart = { mesh: MeshData; color: string };

export type SectionMeshesResult = {
  solidsCount: number;
  meshes: MeshData[];
  parts: SectionMeshPart[];
  /** The parts of the groups in several colours, for the colours of their cut only; the bodies themselves are `meshes`. */
  colorGroups?: SectionColorPart[][];
  gescheitert: number;
  hiddenNote: string;
  hiddenCount: number;
};

type PackedMeshes = Pick<PackedSectionMeshes, "names" | "vertices" | "vertexCounts" | "faces" | "faceCounts">;

/** Flat typed-array wire form so large section meshes cross the worker boundary without structured-cloning tuples. */
export type PackedSectionMeshes = {
  solidsCount: number;
  names: string[];
  vertices: Float64Array;
  vertexCounts: Uint32Array;
  faces: Uint32Array;
  faceCounts: Uint32Array;
  parts: SectionMeshPart[];
  colorGroups?: { counts: number[]; colors: string[]; meshes: PackedMeshes };
  gescheitert: number;
  hiddenNote: string;
  hiddenCount: number;
};

/**
 * The slow part of the section view - visible bodies with loose holes cut, joined and separated by colour - built once
 * per state of the design so the plane can slide without rebuilding them (#516).
 */
export async function buildSectionMeshes(shapesNow: readonly WorkplaneShape[]): Promise<SectionMeshesResult> {
  // Counted before bundles are opened into their parts: after, a name tag of three layers counted -2 (Antigravity round 33).
  const { visible, hiddenNote, hiddenCount } = visibleExportShapes(shapesNow);
  const { solids, meshes: cut, cut: wasCut } = await exportBodiesWithLooseHoles(visible);
  if (solids.length === 0) return { solidsCount: 0, meshes: [], parts: [], gescheitert: 0, hiddenNote, hiddenCount };
  const { meshes, quellen, verschmolzen, gescheitert } = await colorSeparatedExportMeshes(solids, cut, wasCut);
  const ownerOf = (shape: WorkplaneShape) => exportBundleScopeOf(shape) ?? shape.id;
  // Each cut solid's box once, not once per section body (only needed when bodies were joined).
  const solidBoxes = verschmolzen === 0 ? [] : cut.map((part) => meshBounds(part.vertices));
  // A group cut into several pieces by another body has its parts once.
  const colorGroups: SectionColorPart[][] = [];
  const colorGroupOf = new Map<WorkplaneShape, number | undefined>();
  const colorGroup = (source: WorkplaneShape | undefined) => {
    if (!source) return undefined;
    if (!colorGroupOf.has(source)) {
      const own = sectionPartColorMeshes(source);
      colorGroupOf.set(source, own ? colorGroups.push(own) - 1 : undefined);
    }
    return colorGroupOf.get(source);
  };
  const parts: SectionMeshPart[] = meshes.map((mesh, index) => {
    const source = solids[quellen[index]];
    let ownerIds: string[] = [];
    if (source) {
      const primary = ownerOf(source);
      if (verschmolzen === 0) {
        ownerIds = [primary];
      } else {
        const color = resolvedExportColor(source);
        const box = meshBounds(mesh.vertices);
        if (!box) {
          ownerIds = [primary];
        } else {
          const owners = new Set<string>([primary]);
          solids.forEach((other, solidIndex) => {
            if (resolvedExportColor(other) !== color) return;
            const otherOwner = ownerOf(other);
            if (owners.has(otherOwner)) return;
            const otherBox = solidBoxes[solidIndex];
            if (otherBox && boundsOverlap(box, otherBox, -1e-4)) owners.add(otherOwner);
          });
          ownerIds = [...owners];
        }
      }
    }
    const own = colorGroup(source);
    return {
      name: source ? displayShapeName(source) : mesh.name,
      sourceId: source?.id ?? null,
      ownerIds,
      color: resolvedExportColor(source) ?? "#000000",
      seeThrough: Boolean(source?.transparent) && !source?.hole,
      ...(own === undefined ? {} : { colorGroup: own }),
    };
  });
  return { solidsCount: solids.length, meshes, parts, ...(colorGroups.length ? { colorGroups } : {}), gescheitert, hiddenNote, hiddenCount };
}

function packMeshes(meshes: readonly MeshData[]): PackedMeshes {
  let totalVertices = 0;
  let totalFaces = 0;
  const vertexCounts = new Uint32Array(meshes.length);
  const faceCounts = new Uint32Array(meshes.length);
  const names: string[] = new Array(meshes.length);
  for (let i = 0; i < meshes.length; i += 1) {
    const mesh = meshes[i];
    names[i] = mesh.name;
    vertexCounts[i] = mesh.vertices.length;
    faceCounts[i] = mesh.faces.length;
    totalVertices += mesh.vertices.length;
    totalFaces += mesh.faces.length;
  }
  const vertices = new Float64Array(totalVertices * 3);
  const faces = new Uint32Array(totalFaces * 3);
  let vOut = 0;
  let fOut = 0;
  for (let i = 0; i < meshes.length; i += 1) {
    const mesh = meshes[i];
    for (let v = 0; v < mesh.vertices.length; v += 1) {
      const point = mesh.vertices[v];
      vertices[vOut++] = point[0];
      vertices[vOut++] = point[1];
      vertices[vOut++] = point[2];
    }
    for (let f = 0; f < mesh.faces.length; f += 1) {
      const tri = mesh.faces[f];
      faces[fOut++] = tri[0];
      faces[fOut++] = tri[1];
      faces[fOut++] = tri[2];
    }
  }
  return { names, vertices, vertexCounts, faces, faceCounts };
}

function unpackMeshes(packed: PackedMeshes): MeshData[] {
  const meshes: MeshData[] = new Array(packed.names.length);
  let vIn = 0;
  let fIn = 0;
  for (let i = 0; i < packed.names.length; i += 1) {
    const vCount = packed.vertexCounts[i];
    const fCount = packed.faceCounts[i];
    const vertices: Vec3[] = new Array(vCount);
    for (let v = 0; v < vCount; v += 1) {
      vertices[v] = [packed.vertices[vIn++], packed.vertices[vIn++], packed.vertices[vIn++]];
    }
    const faces: Vec3[] = new Array(fCount);
    for (let f = 0; f < fCount; f += 1) {
      faces[f] = [packed.faces[fIn++], packed.faces[fIn++], packed.faces[fIn++]];
    }
    meshes[i] = { name: packed.names[i], vertices, faces };
  }
  return meshes;
}

export function packSectionMeshes(result: SectionMeshesResult): PackedSectionMeshes {
  const inColours = result.colorGroups?.flat();
  return {
    solidsCount: result.solidsCount,
    ...packMeshes(result.meshes),
    parts: result.parts,
    ...(inColours ? {
      colorGroups: {
        counts: result.colorGroups!.map((group) => group.length),
        colors: inColours.map(({ color }) => color),
        meshes: packMeshes(inColours.map(({ mesh }) => mesh)),
      },
    } : {}),
    gescheitert: result.gescheitert,
    hiddenNote: result.hiddenNote,
    hiddenCount: result.hiddenCount,
  };
}

export function unpackSectionMeshes(packed: PackedSectionMeshes): SectionMeshesResult {
  const groups = packed.colorGroups;
  const inColours = groups ? unpackMeshes(groups.meshes).map((mesh, index) => ({ mesh, color: groups.colors[index] })) : [];
  let next = 0;
  return {
    solidsCount: packed.solidsCount,
    meshes: unpackMeshes(packed),
    parts: packed.parts,
    ...(groups ? { colorGroups: groups.counts.map((count) => inColours.slice(next, (next += count))) } : {}),
    gescheitert: packed.gescheitert,
    hiddenNote: packed.hiddenNote,
    hiddenCount: packed.hiddenCount,
  };
}
