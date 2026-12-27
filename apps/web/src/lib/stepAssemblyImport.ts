import type { WorkplaneShape } from "@/types/layerling";
import { dropOcctKernel, loadBrepWithOcct, occtKernel } from "@/lib/brepKernel";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { normalizeHexColor, placeColoredParts, type ColoredPart } from "@/lib/coloredImport";
import { stepColors, stepUnnamedInstances } from "@/lib/stepColors";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";

/**
 * A STEP file that holds several solids, as an assembly from another CAD program does (#830): one body per solid, each
 * under the name the file gives it, all in their place to one another. The kernel reads the file into an XCAF document
 * (names, the tree of groups, the placement of each instance); a plain read, as `importedShapeFromStep` does, welds
 * everything into one body and leaves the names behind.
 */

/**
 * More parts than this and the editor's list and the work on each part would drown; bodies of one colour are then joined
 * (`joinedLeaves`), as for a circuit board whose chips are hundreds of bodies each (#2959).
 */
export const MAX_STEP_ASSEMBLY_PARTS = 400;
/** More bodies than this are not taken apart at all; the file then comes in as one body. */
const MAX_STEP_ASSEMBLY_BODIES = 20_000;
/** The colour of joined bodies the file gives none: in a file of that many, bright stand-in colours would drown its own. */
export const STEP_UNCOLORED = "#a3a8ad";
// How deep assemblies may nest, and how many entries of the tree are walked, before the file comes in as one body: a
// tree that refers back to an assembly it lies in, or empty assemblies shared over and over, never reached the cap on
// parts and walked until the stack ran out (Antigravity round 34; as threemfImport.ts caps its components).
const MAX_STEP_ASSEMBLY_DEPTH = 32;
const MAX_STEP_ASSEMBLY_VISITS = 20_000;

type Matrix = number[];

/** CAD Z-up to layerling Y-up: a turn by -90 degrees about X, the inverse of the exporter's +90. */
const Z_UP_TO_Y_UP: Matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/** `a` after `b`, both 3x4 row-major affine matrices. */
function multiply(a: Matrix, b: Matrix): Matrix {
  const result: Matrix = [];
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const carried = column === 3 ? a[row * 4 + 3] : 0;
      result.push(a[row * 4] * b[column] + a[row * 4 + 1] * b[4 + column] + a[row * 4 + 2] * b[8 + column] + carried);
    }
  }
  return result;
}

function boxDiagonal(box: { xmin: number; xmax: number; ymin: number; ymax: number; zmin: number; zmax: number }) {
  return Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
}

function matrixDeterminant(m: Matrix) {
  return m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8]);
}

/** Whether a 3x4 placement mirrors (its turning part has a negative determinant). */
export function stepMatrixMirrors(m: Matrix) {
  return matrixDeterminant(m) < 0;
}

function translation(x: number, y: number, z: number): Matrix {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
}

function hexColor([red, green, blue]: [number, number, number]) {
  const channel = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 255).toString(16).padStart(2, "0");
  return normalizeHexColor(`#${channel(red)}${channel(green)}${channel(blue)}`);
}

/** One assembly of the file's tree on the way down to a part: `key` tells two assemblies of the same name apart. */
export type StepAssemblyLevel = { key: number; name: string };

export type StepAssemblyResult = {
  shapes: WorkplaneShape[];
  /** For each part, the assemblies it sits in, from the file's root down (see lib/stepAssemblyBundles). */
  tree: StepAssemblyLevel[][];
};

/**
 * What an entry is called: the placed instance's name, else the part's own. An instance the file gives no name comes with
 * its id in the assembly ("5", "NAUO5", listed in `unnamed`), which says less than the part's name does (#2959).
 */
export function partName(instance: string | undefined, part: string | undefined, unnamed: ReadonlySet<string>) {
  const own = (instance ?? "").trim();
  const general = (part ?? "").trim();
  return (unnamed.has(own) && general) || own || general;
}

/** One body of the file before it is meshed: `entry` counts the places in the tree, so two uses of one part differ. */
type StepLeaf<Shape> = { name: string; entryName: string; entry: number; path: StepAssemblyLevel[]; shape: Shape; matrix: Matrix; color?: string };

/**
 * Too many bodies for one part each, joined by colour: first those of one entry of the tree (a chip's legs), then, while
 * they are still too many, those of one assembly, from the innermost out to the whole file. Null when even that leaves
 * more than `limit`. Each group keeps the order of the file.
 */
export function joinedLeafGroups<Shape>(leaves: ReadonlyArray<StepLeaf<Shape>>, limit = MAX_STEP_ASSEMBLY_PARTS): Array<{ name: string; path: StepAssemblyLevel[]; members: Array<StepLeaf<Shape>> }> | null {
  const grouped = (place: (leaf: StepLeaf<Shape>) => { key: string; name: string; path: StepAssemblyLevel[] }) => {
    const groups = new Map<string, { name: string; path: StepAssemblyLevel[]; place: string; members: Array<StepLeaf<Shape>> }>();
    for (const leaf of leaves) {
      const { key, name, path } = place(leaf);
      const id = `${key}|${leaf.color ?? ""}`;
      const group = groups.get(id);
      if (group) group.members.push(leaf);
      else groups.set(id, { name, path, place: key, members: [leaf] });
    }
    if (groups.size > limit) return null;
    // Several colours at one place: numbered, as the bodies of one entry are.
    const perPlace = new Map<string, number>();
    for (const group of groups.values()) perPlace.set(group.place, (perPlace.get(group.place) ?? 0) + 1);
    const counted = new Map<string, number>();
    return [...groups.values()].map(({ name, path, place: key, members }) => {
      const number = (counted.get(key) ?? 0) + 1;
      counted.set(key, number);
      return { name: name && perPlace.get(key)! > 1 ? `${name} ${number}` : name, path, members };
    });
  };
  const byEntry = grouped((leaf) => ({ key: `entry ${leaf.entry}`, name: leaf.entryName, path: leaf.path }));
  if (byEntry) return byEntry;
  for (let depth = leaves.reduce((deepest, leaf) => Math.max(deepest, leaf.path.length), 0); depth >= 0; depth -= 1) {
    const byAssembly = grouped((leaf) => {
      const path = leaf.path.slice(0, depth);
      return { key: path.map((level) => level.key).join("/"), name: path[path.length - 1]?.name ?? "", path };
    });
    if (byAssembly) return byAssembly;
  }
  return null;
}

/** What the XCAF read brings: the parts of an assembly (`assembly` true, with `tree`), or the file's one body. */
export type StepXcafImportResult = {
  shapes: WorkplaneShape[];
  assembly: boolean;
  tree?: StepAssemblyLevel[][];
  /** A single body whose file gives it a colour: that colour wins over the one chosen in the import window. */
  colored?: boolean;
  /** How many bodies the file holds, when they were too many for one part each and were joined by colour. */
  joinedFrom?: number;
};

/**
 * The deflection the plain read meshes with (brepjs's `mesh()` at its standard quality: 0.001 mm, scaled up for bodies
 * longer than 10 mm across, and 0.1 rad), so a single body read through XCAF comes in as finely as it always did.
 */
function plainReadDeflection(diagonal: number) {
  return { linearDeflection: 0.001 * Math.max(1, diagonal / 10), angularDeflection: 0.1 };
}

/**
 * The parts of a STEP file, or null when it holds only one (or far too many, or the kernel cannot read its structure) and the
 * file should come in as one body as before.
 */
export async function importedShapesFromStepAssembly(fileName: string, buffer: ArrayBuffer): Promise<StepAssemblyResult | null> {
  const result = await importedStepFileWithXcaf(fileName, buffer);
  return result?.assembly && result.tree ? { shapes: result.shapes, tree: result.tree } : null;
}

/**
 * The text of a STEP file. Letters beyond ASCII belong in it as escapes, and programs that write them plainly mostly write
 * UTF-8; some write single bytes of the Windows code page, which as UTF-8 are no letters at all ("Geh\uFFFDuse"). A
 * file is read so only when it is no sound UTF-8, does not begin with its mark, and holds nothing that is a letter in it.
 * Two signs of the code page side by side can look like a Hebrew or Arabic letter ("Ø±", "Maß–"): one that stands alone does not count.
 */
function stepText(buffer: ArrayBuffer) {
  const text = new TextDecoder().decode(buffer);
  const [first, second, third] = new Uint8Array(buffer, 0, Math.min(3, buffer.byteLength));
  if (!text.includes("\uFFFD") || (first === 0xef && second === 0xbb && third === 0xbf) || /[\u0080-\u058F\u0800-\uFFFC]|[\u0590-\u07FF]{2}/.test(text)) return text;
  try {
    // The sign for an unreadable letter can stand in a sound file as well.
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

/**
 * A STEP file read once through the kernel's XCAF document: several solids come in as one body each (`assembly` true),
 * a single one as one body with the colour the file gives it (Antigravity round 17: the plain read lost it, and the file
 * was parsed twice). Null when the file is empty, holds far too many bodies, or XCAF cannot read it; the caller then reads it
 * the plain way.
 */
export async function importedStepFileWithXcaf(fileName: string, buffer: ArrayBuffer): Promise<StepXcafImportResult | null> {
  await loadBrepWithOcct();
  const kernel = occtKernel();
  if (!kernel || typeof kernel.importXCAFFromSTEP !== "function") return null;
  const text = stepText(buffer);
  const fileColors = stepColors(text);
  const unnamed = stepUnnamedInstances(text);
  const doc = kernel.importXCAFFromSTEP(text);
  type Leaf = StepLeaf<NonNullable<ReturnType<typeof doc.getLabelInfo>["shapeHandle"]>>;
  const leaves: Leaf[] = [];
  const handles: Array<Leaf["shape"]> = [];
  let assemblies = 0;
  let visits = 0;
  let unwalkable = false;
  let broken = false;
  try {
    type Label = ReturnType<typeof doc.getRoots>[number];
    const walk = (label: Label, parent: Matrix, path: StepAssemblyLevel[], above: ReadonlySet<Label> = new Set(), inherited?: string) => {
      if (unwalkable || leaves.length > MAX_STEP_ASSEMBLY_BODIES) return;
      if ((visits += 1) > MAX_STEP_ASSEMBLY_VISITS || above.size > MAX_STEP_ASSEMBLY_DEPTH) {
        unwalkable = true;
        return;
      }
      const info = doc.getLabelInfo(label);
      if (info.shapeHandle) handles.push(info.shapeHandle);
      const referred = info.isComponent ? doc.getReferredLabel(label) : null;
      const target = referred ?? label;
      const targetInfo = referred ? doc.getLabelInfo(target) : info;
      if (referred && targetInfo.shapeHandle) handles.push(targetInfo.shapeHandle);
      const matrix = info.isComponent ? multiply(parent, doc.getLocation(label)) : parent;
      // A singular or non-finite placement yields NaN bounds and zero triangles in the kernel: stop and fall back cleanly.
      if (matrix.length < 12 || !matrix.every(Number.isFinite) || Math.abs(matrixDeterminant(matrix)) < 1e-12) {
        unwalkable = true;
        return;
      }
      const name = partName(info.name, targetInfo.name, unnamed);
      const color = info.hasColor ? hexColor(info.color) : targetInfo.hasColor ? hexColor(targetInfo.color) : undefined;
      const children = doc.getChildren(target);
      if (children.length) {
        if (above.has(target)) {
          unwalkable = true;
          return;
        }
        const inside = [...path, { key: (assemblies += 1), name }];
        const within = new Set(above).add(target);
        const branchColor = color ?? inherited;
        children.forEach((child) => walk(child, matrix, inside, within, branchColor));
        return;
      }
      if (!targetInfo.shapeHandle) return;
      const pieces = bodiesOf(targetInfo.shapeHandle);
      // The colours the file gives the bodies themselves, which the document leaves out; one per body, in their order.
      const colors = fileColors.bodies.get(targetInfo.name) ?? fileColors.bodies.get(info.name);
      const faces = fileColors.faces.get(targetInfo.name) ?? fileColors.faces.get(info.name);
      const entry = visits;
      const bodyColor = (index: number) =>
        colors?.length === pieces.length ? colors[index] : colors && new Set(colors).size === 1 ? colors[0] : undefined;
      const faceColors = faces ? faceColorsOf(pieces, faces) : [];
      pieces.forEach((shape, index) =>
        leaves.push({
          name: pieces.length > 1 && name ? `${name} ${index + 1}` : name, entryName: name, entry, path, shape, matrix,
          color: color ?? bodyColor(index) ?? mainFaceColor(shape, faceColors[index]) ?? inherited,
        }));
    };
    // The colour that covers most of a body coloured face by face (#2959); undefined when that is the faces without one.
    const mainFaceColor = (shape: Leaf["shape"], colors: ReadonlyArray<string | undefined> | undefined) => {
      if (!colors?.length) return undefined;
      if (new Set(colors).size === 1) return colors[0];
      const own = kernel.getSubShapes(shape, "face");
      try {
        if (own.length !== colors.length) return undefined;
        const areas = new Map<string | undefined, number>();
        own.forEach((face, index) => areas.set(colors[index], (areas.get(colors[index]) ?? 0) + Math.abs(kernel.getSurfaceArea(face))));
        return [...areas].reduce((most, next) => (next[1] > most[1] ? next : most))[0];
      } finally {
        // Thousands of faces in a big file: they go at once, not with the document. A kernel that broke says so itself.
        for (const face of own) {
          try { kernel.release(face); } catch (error) { broken ||= isKernelMemoryFault(error); }
        }
      }
    };
    // The face colours of each piece: one list per body of the file, or the one list of a surface model of several
    // shells, each of which became a piece, cut at the shells.
    const faceColorsOf = (pieces: ReadonlyArray<Leaf["shape"]>, faces: ReadonlyArray<ReadonlyArray<string | undefined> | undefined>) => {
      if (faces.length === pieces.length) return faces;
      const [all] = faces;
      if (faces.length !== 1 || !all) return [];
      const counts = pieces.map((piece) => kernel.subShapeCount(piece, "face"));
      if (counts.reduce((sum, count) => sum + count, 0) !== all.length) return [];
      let from = 0;
      return counts.map((count) => all.slice(from, (from += count)));
    };
    // A mirrored instance (a left part placed as the mirror of the right one) put on as a location keeps its faces as
    // they were and reads inside out: negative volume, triangles wound inward (Antigravity round 38). It is rebuilt
    // the right way out; every other instance keeps the location and shares its geometry.
    const placedLeaf = (leaf: Leaf) => {
      const placed = stepMatrixMirrors(leaf.matrix) ? kernel.transform(leaf.shape, leaf.matrix) : kernel.located(leaf.shape, leaf.matrix);
      handles.push(placed);
      return placed;
    };
    // One entry of the tree can hold several bodies: several solids, or several shells where the file writes its bodies
    // as surface models (#830: 85 entries holding 390 bodies, the screws of a part under one entry). Each becomes a part.
    const bodiesOf = (shape: Leaf["shape"]): Array<Leaf["shape"]> => {
      const solids = kernel.getSubShapes(shape, "solid");
      for (const solid of solids) handles.push(solid);
      if (solids.length > 1) return solids;
      if (solids.length === 0) {
        const shells = kernel.getSubShapes(shape, "shell");
        for (const shell of shells) handles.push(shell);
        if (shells.length > 1) return shells;
      }
      return [shape];
    };
    doc.getRoots().forEach((root) => walk(root, Z_UP_TO_Y_UP, []));
    if (unwalkable || leaves.length < 1 || leaves.length > MAX_STEP_ASSEMBLY_BODIES) return null;

    // Too many bodies for one part each: those of one colour go together as one exact compound, each in its place.
    let joinedFrom: number | undefined;
    if (leaves.length > MAX_STEP_ASSEMBLY_PARTS) {
      const groups = joinedLeafGroups(leaves);
      if (!groups) return null;
      joinedFrom = leaves.length;
      leaves.splice(0, leaves.length, ...groups.map(({ name, path, members }, entry): Leaf => {
        const [first] = members;
        const base = { name, entryName: name, entry, path, color: first.color };
        if (members.length === 1) return { ...base, shape: first.shape, matrix: first.matrix };
        // Bodies of one entry share its placement; those of several are put in their places before they are joined.
        const together = members.every((member) => member.entry === first.entry);
        const shape = kernel.makeCompound(together ? members.map((member) => member.shape) : members.map((member) => placedLeaf(member)));
        handles.push(shape);
        return { ...base, shape, matrix: together ? first.matrix : translation(0, 0, 0) };
      }));
    }

    // A leaf in its place, meshed as one triangle soup, and its exact body recentred as the mesh is (x and z centred, the
    // bottom at y = 0), so a STEP export hands it back exactly. Null when it has no triangles.
    const meshed = (leaf: Leaf, single: boolean) => {
      const placed = placedLeaf(leaf);
      // One body alone is meshed as finely as the plain read did it; the parts of an assembly as they always were.
      const mesh = single ? kernel.tessellate(placed, plainReadDeflection(boxDiagonal(kernel.getBoundingBox(placed, true)))) : kernel.tessellate(placed);
      if (mesh.triangleCount === 0) return null;
      // Normals only where the kernel gave one per corner, as the plain STEP read takes them: missing ones would be
      // read as NaN, and a mesh without normals has them worked out from its triangles.
      const hasNormals = mesh.normals.length === mesh.positions.length;
      const positions = new Array<number>(mesh.indices.length * 3);
      const normals = new Array<number>(hasNormals ? mesh.indices.length * 3 : 0);
      for (let index = 0; index < mesh.indices.length; index += 1) {
        const vertex = mesh.indices[index] * 3;
        positions[index * 3] = mesh.positions[vertex];
        positions[index * 3 + 1] = mesh.positions[vertex + 1];
        positions[index * 3 + 2] = mesh.positions[vertex + 2];
        if (hasNormals) {
          normals[index * 3] = mesh.normals[vertex];
          normals[index * 3 + 1] = mesh.normals[vertex + 1];
          normals[index * 3 + 2] = mesh.normals[vertex + 2];
        }
      }
      let minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let index = 0; index < positions.length; index += 3) {
        minX = Math.min(minX, positions[index]); maxX = Math.max(maxX, positions[index]);
        minY = Math.min(minY, positions[index + 1]);
        minZ = Math.min(minZ, positions[index + 2]); maxZ = Math.max(maxZ, positions[index + 2]);
      }
      const centred = kernel.located(placed, translation(-(minX + maxX) / 2, -minY, -(minZ + maxZ) / 2));
      handles.push(centred);
      return { positions, normals, step: kernel.exportStep(centred) };
    };

    // One body: no second read of the file, and the colour the file gives it comes along.
    // A compound joined from >400 bodies of one colour keeps `joinedFrom` and uses assembly tessellation
    // rather than single-solid `plainReadDeflection`.
    const alone = (leaf: Leaf) => {
      const body = meshed(leaf, !joinedFrom);
      if (!body) return null;
      const shape = importedShapeFromTriangleSoup(fileName, body.positions, body.normals, "step");
      if (shape.importedMesh) shape.importedMesh.brepStep = body.step;
      if (leaf.color) shape.color = leaf.color;
      return { shapes: [shape], assembly: false, colored: Boolean(leaf.color), ...(joinedFrom ? { joinedFrom } : {}) };
    };
    if (leaves.length === 1) return alone(leaves[0]);

    const parts: ColoredPart[] = [];
    const partLeaves: Leaf[] = [];
    const steps: string[] = [];
    const tree: StepAssemblyLevel[][] = [];
    for (const leaf of leaves) {
      const body = meshed(leaf, false);
      if (!body) continue;
      steps.push(body.step);
      parts.push({ label: leaf.name || undefined, color: leaf.color ?? (joinedFrom ? STEP_UNCOLORED : undefined), positions: body.positions, normals: body.normals });
      partLeaves.push(leaf);
      tree.push(leaf.path);
    }
    // One body beside leaves without triangles (a datum, an empty helper): it is that one body, meshed as finely as one
    // alone, instead of reading the whole file a second time and losing its colour (Antigravity, 04.12.2026).
    if (parts.length === 1) return alone(partLeaves[0]);
    if (parts.length < 2) return null;
    const baseName = fileName.replace(/\.[^.]+$/, "") || "STEP";
    const shapes = placeColoredParts(baseName, parts, (positions, normals) => importedShapeFromTriangleSoup(fileName, positions, normals, "step"))
      .map((shape, index): WorkplaneShape => ({
        ...shape,
        // The name the file gives the part; a part without one is numbered after the file.
        name: parts[index].label ?? `${baseName} ${index + 1}`,
        importedMesh: { ...shape.importedMesh!, brepStep: steps[index] },
      }));
    return { shapes, assembly: true, tree, ...(joinedFrom ? { joinedFrom } : {}) };
  } finally {
    handles.forEach((handle) => {
      // Already released with its document, or the kernel is broken.
      try { kernel.release(handle); } catch (error) { broken ||= isKernelMemoryFault(error); }
    });
    // Closing must not hide the error that stopped the read, nor lose parts already read; a kernel it finds broken
    // is dropped, so the next read starts a fresh one (Antigravity).
    try {
      doc.close();
    } catch (error) {
      broken ||= isKernelMemoryFault(error);
    }
    if (broken) dropOcctKernel();
  }
}
