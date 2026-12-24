/**
 * The colours of a group cut into one body and showing its parts' colours (Multicolor), as paint on that body. A fillet,
 * a hollowing, Simplify or a split as one body leaves the group without its parts, which its colours came from. They go
 * over as paint per face, as a painted 3MF has it, taken from the coloured mesh the view draws (viewportShapeObjects.ts),
 * and from there the way of any painted body (withRebasedPaint). Beside the view and not in lib, whose geometry also
 * runs in the workers, which draw nothing.
 */
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type MeshBVH } from "three-mesh-bvh";
import { buildPartColoredMeshGeometry, getPartColoredMeshGeometry, lowestY, PART_COLOR_TRIANGLE_LIMIT } from "@/components/workplane/viewportShapeObjects";
import { exportColorOrder, exportFaceColors, multicolorExportSolids, resolvedExportColor, type PartColorSolid } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, shapePlacementOf, type MeshData } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { splitShapesByPlaneOffThread } from "@/lib/geometryWorker";
import { groupShowsPartColors } from "@/lib/groupColors";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { loadedManifoldRuntime } from "@/lib/manifoldHandle";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { PaintStroke, PaintVec3 } from "@/lib/paint";
import { rebasePaintStrokes, withRebasedPaint } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { canonicalizeShape, preservesEdgeTreatmentSize, shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Whether a group is one cut body showing its parts' colours: those are lost with its parts. */
export function isColoredCutGroup(shape: WorkplaneShape): boolean {
  return Boolean(shape.importedMesh) && !shape.hole && shape.groupOperation !== "bundle" && groupShowsPartColors(shape);
}

/** The body such a group is without its parts, in one colour. */
function withoutParts(shape: WorkplaneShape): WorkplaneShape {
  return {
    ...shape,
    groupedShapes: undefined,
    groupOperation: undefined,
    groupedBaseWidth: undefined,
    groupedBaseDepth: undefined,
    groupedBaseHeight: undefined,
    groupResize: undefined,
    multicolor: undefined,
    // A group showing its parts' colours can carry paint of its own that it does not show.
    paint: undefined,
  };
}

/**
 * What a group shows: `body` is its coloured mesh as a body of its own with a stroke for every colour, its own one too;
 * `cut` whether faces were divided where two parts share one, so that they do not meet corner to corner; `color` the
 * colour the body has below its paint: the group's own if it shows it, else the one that covers the most.
 */
type GroupLook = { body: WorkplaneShape; cut: boolean; color: string };

const largeLooks = new WeakMap<object, { parts: WorkplaneShape[]; colors: string[] }>();

/** The colour most of the faces have. */
function mostOf(colors: readonly string[]): string {
  const counts = new Map<string, number>();
  colors.forEach((color) => counts.set(color, (counts.get(color) ?? 0) + 1));
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

/**
 * The colours of a large group's faces as the file has them, whole triangles where two parts share a face: a face that
 * lies in the box of one part alone is that part's, the writer's rays decide the others. Null with a painted part in it.
 */
export function largeFaceColors(group: WorkplaneShape): string[] | null {
  const paintedPart = (part: WorkplaneShape): boolean => !part.hidden && !part.hole && Boolean(part.paint?.length || part.groupedShapes?.some(paintedPart));
  const solids = group.groupedShapes!.some(paintedPart) ? null : partsByMatrix(group);
  if (!solids) return null;
  try {
    const mesh = meshForShape({ ...withoutParts(group), kind: "mesh" });
    const point = new THREE.Vector3();
    const unsure: number[] = [];
    const colors = mesh.faces.map((face, index) => {
      let only: PartColorSolid | null = null;
      for (const solid of solids) {
        if (!face.some((corner) => solid.box.distanceToPoint(point.fromArray(mesh.vertices[corner])) < BELOW_FACE)) continue;
        if (only) {
          unsure.push(index);
          return only.color;
        }
        only = solid;
      }
      return only?.color ?? group.color;
    });
    if (unsure.length) {
      solids.forEach(({ probe }) => computeBoundsTree.call(probe.geometry, { targetLeafSize: 12 }));
      exportFaceColors({ ...mesh, faces: unsure.map((index) => mesh.faces[index]) }, solids, group.color).forEach((color, at) => { colors[unsure[at]] = color; });
    }
    return colors;
  } finally {
    freeSolids(solids);
  }
}

let lastLarge: { mesh: NonNullable<WorkplaneShape["importedMesh"]>; parts: WorkplaneShape[]; geometry: THREE.BufferGeometry | null } | null = null;

function groupLook(group: WorkplaneShape): GroupLook | null {
  if (group.hole || group.groupOperation === "bundle" || !groupShowsPartColors(group)) return null;
  if (!group.importedMesh) return uncutGroupLook(group);
  const mesh = group.importedMesh;
  if (!group.groupedShapes?.length) return null;
  // Above its limit the view shows one colour, the file still all of them. The view keeps no geometry then: the last one
  // is kept here, for the next step on the same group.
  const large = mesh.triangleCount > PART_COLOR_TRIANGLE_LIMIT;
  if (large) {
    const quick = largeLooks.get(mesh)?.parts === group.groupedShapes ? largeLooks.get(mesh)!.colors : largeFaceColors(group);
    if (quick) {
      largeLooks.set(mesh, { parts: group.groupedShapes, colors: quick });
      const color = quick.some((entry) => exportColorKey(entry) === exportColorKey(group.color)) ? group.color : mostOf(quick);
      return { body: { ...withFaceColors({ ...withoutParts(group), kind: "mesh", color: "" }, quick), color }, cut: false, color };
    }
  }
  if (large && (lastLarge?.mesh !== mesh || lastLarge.parts !== group.groupedShapes)) {
    lastLarge?.geometry?.dispose();
    lastLarge = { mesh, parts: group.groupedShapes, geometry: buildPartColoredMeshGeometry(mesh, group.groupedShapes) };
  }
  const geometry = large ? lastLarge!.geometry : getPartColoredMeshGeometry({ ...group, importedMesh: mesh });
  if (!geometry) return null;
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");
  const cut = Boolean(geometry.userData.splitTriangleCount);
  const count = Math.floor(position.count / 3);
  if (!count || (!cut && count !== mesh.triangleCount)) return null;
  const facesOf = new Map<string, { faces: number[]; area: number }>();
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const triangle = new THREE.Triangle(a, b, c);
  const shown = new THREE.Color();
  let entry: { faces: number[]; area: number } | undefined;
  let [r, g, bl] = [-1, -1, -1];
  for (let face = 0; face < count; face += 1) {
    const at = face * 3;
    if (!entry || color.getX(at) !== r || color.getY(at) !== g || color.getZ(at) !== bl) {
      [r, g, bl] = [color.getX(at), color.getY(at), color.getZ(at)];
      const key = `#${shown.setRGB(r, g, bl).getHexString()}`;
      entry = facesOf.get(key);
      if (!entry) facesOf.set(key, entry = { faces: [], area: 0 });
    }
    a.fromBufferAttribute(position, at);
    b.fromBufferAttribute(position, at + 1);
    c.fromBufferAttribute(position, at + 2);
    entry.faces.push(face);
    entry.area += triangle.getArea();
  }
  // The view stands the mesh on its lowest point.
  const lowest = lowestY(mesh.positions);
  const positions = cut ? Array.from(position.array, (value, index) => (index % 3 === 1 ? value + lowest : value)) : mesh.positions;
  const size = [shapeWidth(group), group.height, shapeDepth(group)].map((value) => Number(Math.max(1e-4, value).toFixed(4))) as PaintVec3;
  const paint = [...facesOf].map(([key, { faces }]): PaintStroke => ({ mode: "faces", color: key, size: [...size], faces: paintFaceRuns(faces), faceCount: count }));
  const most = [...facesOf].reduce((best, next) => (next[1].area > best[1].area ? next : best))[0];
  const own = exportColorKey(group.color);
  return {
    body: { ...withoutParts(group), kind: "mesh", importedMesh: cut ? { ...mesh, positions, normals: undefined, triangleCount: count } : mesh, paint },
    cut,
    color: [...facesOf.keys()].some((key) => exportColorKey(key) === own) ? group.color : most,
  };
}

/** A group that is not cut, one of solids alone, has no mesh: its parts side by side, each in its colours. */
function uncutGroupLook(group: WorkplaneShape): GroupLook | null {
  const only = resolvedExportColor(group);
  const solids = multicolorExportSolids(group, false);
  if (!solids) return only ? { body: { ...withoutParts(group), color: only }, cut: false, color: only } : null;
  const positions: number[] = [];
  const colors: string[] = [];
  const triangle = new THREE.Triangle();
  const normal = new THREE.Vector3();
  solids.forEach(({ probe, color, faceColors }, order) => {
    const position = probe.geometry.getAttribute("position");
    // Ground two parts share is the one's higher in the list: the others lie a little below it, by less than paint reaches.
    const below = (0.01 * order) / solids.length;
    for (let face = 0; face * 3 < position.count; face += 1) {
      triangle.setFromAttributeAndIndices(position, face * 3, face * 3 + 1, face * 3 + 2);
      triangle.getNormal(normal);
      for (const corner of [triangle.a, triangle.b, triangle.c]) positions.push(...corner.addScaledVector(normal, -below).toArray());
      colors.push(faceColors?.[face] ?? color);
    }
  });
  freeSolids(solids);
  const body = splitShapeFromWorldPositions(group, positions, group.id, group.name);
  if (!body || body.importedMesh?.triangleCount !== colors.length) return null;
  const own = exportColorKey(group.color);
  const color = colors.some((entry) => exportColorKey(entry) === own) ? group.color : colors[0];
  // Every colour a stroke, the body's own too: withFaceColors leaves out the one the body has.
  return { body: { ...withFaceColors({ ...withoutParts(body), color: "" }, colors), color }, cut: false, color };
}

/** The colour of each face of a body painted with strokes of faces alone, undefined where none of them lies. */
function faceColorsOf(shape: WorkplaneShape): (string | undefined)[] {
  const colors = new Array<string | undefined>(shape.importedMesh?.triangleCount ?? 0).fill(undefined);
  for (const stroke of shape.paint ?? []) {
    if (stroke.faceCount !== colors.length || !stroke.faces) continue;
    for (let at = 0; at + 1 < stroke.faces.length; at += 2) colors.fill(stroke.color, stroke.faces[at], stroke.faces[at] + stroke.faces[at + 1]);
  }
  return colors;
}

/**
 * The parts of a cut group as solids without their bounds trees, as multicolorExportSolids places them, each in its own
 * colour: imported parts by one matrix, straight from their triangles, which takes a tenth of the time on a large body.
 * Null where no matrix places a part (a taper, a fillet that kept its size), or a bin has letters in a colour.
 */
export function partsByMatrix(group: WorkplaneShape, outer = new THREE.Matrix4()): PartColorSolid[] | null {
  const mesh = group.importedMesh;
  if (!mesh || shapeHasShapeDeform(group) || preservesEdgeTreatmentSize(group)) return null;
  const inGroup = outer.clone().multiply(matrixOf(group)).multiply(new THREE.Matrix4().makeTranslation(0, -lowestY(mesh.positions) * (group.height / Math.max(0.001, mesh.baseHeight)), 0)).multiply(scaleOf(group));
  const solids: PartColorSolid[] = [];
  for (const part of group.groupedShapes ?? []) {
    if (part.hole || part.hidden) continue;
    if (gridfinityLabelColor(part)) return null;
    if (part.groupedShapes?.length && groupShowsPartColors(part)) {
      const inner = partsByMatrix(part, inGroup);
      if (!inner) return null;
      solids.push(...inner);
      continue;
    }
    let positions: Float32Array;
    let place = inGroup;
    if (part.kind === "mesh" && part.importedMesh && !shapeHasShapeDeform(part) && !preservesEdgeTreatmentSize(part)) {
      positions = Float32Array.from(part.importedMesh.positions);
      place = inGroup.clone().multiply(matrixOf(part)).multiply(scaleOf(part));
    } else {
      const { vertices, faces } = meshForShape(part);
      positions = new Float32Array(faces.length * 9);
      faces.forEach((face, index) => face.forEach((corner, at) => positions.set(vertices[corner], index * 9 + at * 3)));
    }
    if (!positions.length) continue;
    const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)).applyMatrix4(place);
    geometry.computeBoundingBox();
    const probe = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    probe.raycast = acceleratedRaycast;
    solids.push({ probe, box: geometry.boundingBox!, color: part.color });
  }
  return solids.length ? solids : null;
}

/** shapePlacementOf as a matrix. */
function matrixOf(shape: WorkplaneShape): THREE.Matrix4 {
  const { place } = shapePlacementOf(shape);
  const [origin, x, y, z] = ([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]] as const).map((at) => new THREE.Vector3(...place(at)));
  return new THREE.Matrix4().makeBasis(x.sub(origin), y.sub(origin), z.sub(origin)).setPosition(origin);
}

/** The stretch of an imported mesh to its body's size, as resizedImportedCoordinates has it. */
function scaleOf(shape: WorkplaneShape): THREE.Matrix4 {
  const mesh = shape.importedMesh!;
  return new THREE.Matrix4().makeScale(shapeWidth(shape) / Math.max(0.001, mesh.baseWidth), shape.height / Math.max(0.001, mesh.baseHeight), shapeDepth(shape) / Math.max(0.001, mesh.baseDepth));
}

/** How far below a new face (mm) its part is looked for, as the file writer does (exportFaceColors). */
const BELOW_FACE = 0.02;
const PROBE = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

/**
 * Colours the faces the group did not have, a fillet's or the inside of a hollow, as the parts they were made in: the
 * colour of the part a point just below the face lies in, or of the nearest one. A part's paint does not go onto new
 * surface, as on a single body. Where one face reaches over several parts (a long fillet's strips do), it and those like
 * it beside it take one colour together, the one most of them lies in, not one each in a zigzag.
 */
function colorNewFaces(mesh: MeshData, colors: (string | undefined)[], solids: PartColorSolid[]) {
  const first = solids[0].color;
  if (solids.every((solid) => exportColorKey(solid.color) === exportColorKey(first))) {
    colors.forEach((color, face) => { if (color === undefined) colors[face] = first; });
    return;
  }
  const raycaster = new THREE.Raycaster();
  const hits: THREE.Intersection[] = [];
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  // A part's tree is built when a point needs it: on a large body it takes longer than all else here.
  const treeOf = (solid: PartColorSolid) => {
    if (!solid.probe.geometry.boundsTree) computeBoundsTree.call(solid.probe.geometry, { targetLeafSize: 12 });
    return solid.probe.geometry.boundsTree as MeshBVH;
  };
  const partAt = (point: THREE.Vector3) => {
    const around = solids.filter((solid) => solid.box.containsPoint(point));
    // The point lies in the body, so in one of its parts: the only one that reaches there, or any where all share a colour.
    if (around.length && around.every((solid) => solid.color === around[0].color)) return around[0].color;
    for (const solid of around) {
      treeOf(solid);
      raycaster.set(point, PROBE);
      hits.length = 0;
      solid.probe.raycast(raycaster, hits);
      if (hits.length % 2 === 1) return solid.color;
    }
    let [nearest, distance] = [first, Number.POSITIVE_INFINITY];
    for (const solid of solids) {
      if (solid.box.distanceToPoint(point) >= distance) continue;
      const away = treeOf(solid).closestPointToPoint(point, hit, 0, distance)?.distance ?? Number.POSITIVE_INFINITY;
      if (away < distance) [nearest, distance] = [solid.color, away];
    }
    return nearest;
  };
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const triangle = new THREE.Triangle(...(corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
  const [middle, normal, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const torn = new Map<number, { color: string; area: number }>();
  mesh.faces.forEach((face, index) => {
    if (colors[index] !== undefined) return;
    corners.forEach((corner, at) => corner.fromArray(mesh.vertices[face[at]]));
    triangle.getMidpoint(middle);
    triangle.getNormal(normal);
    const color = partAt(point.copy(middle).addScaledVector(normal, -BELOW_FACE));
    // Just inside its corners, so that a face ending where a part ends is not taken to reach into the next.
    if (corners.every((corner) => partAt(point.copy(corner).lerp(middle, 0.02).addScaledVector(normal, -BELOW_FACE)) === color)) colors[index] = color;
    else torn.set(index, { color, area: triangle.getArea() });
  });
  if (!torn.size) return;
  // The torn faces that share a side, by the places of its corners.
  const place = (corner: number) => mesh.vertices[corner].map((value) => Math.round(value * 1e4)).join();
  const beside = new Map<string, number[]>();
  const sidesOf = (index: number) => {
    const at = mesh.faces[index].map(place);
    return [0, 1, 2].map((side) => [at[side], at[(side + 1) % 3]].sort().join("|"));
  };
  torn.forEach((_, index) => sidesOf(index).forEach((side) => beside.set(side, [...(beside.get(side) ?? []), index])));
  const seen = new Set<number>();
  torn.forEach((_, start) => {
    if (seen.has(start)) return;
    seen.add(start);
    const patch = [start];
    const areas = new Map<string, number>();
    for (let at = 0; at < patch.length; at += 1) {
      const { color, area } = torn.get(patch[at])!;
      areas.set(color, (areas.get(color) ?? 0) + area);
      for (const side of sidesOf(patch[at])) for (const next of beside.get(side)!) {
        if (seen.has(next)) continue;
        seen.add(next);
        patch.push(next);
      }
    }
    const color = [...areas].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
    patch.forEach((index) => { colors[index] = color; });
  });
}

/**
 * `made`, the one body a step made of `group`, with the colours the group showed as paint, and without what is left of
 * the group. `newSurface: false` for a step that moves every face (Offset): what does not lie where the group had a
 * colour stays plain, as on a painted body. A group that shows one colour, or none of its parts', is only freed of its
 * group fields.
 */
export function withGroupColorsAsPaint(group: WorkplaneShape, made: WorkplaneShape, { newSurface = true }: { newSurface?: boolean } = {}): WorkplaneShape {
  if (!group.groupedShapes?.length) return made;
  // A group in one colour, whose paint the step has laid already, and a bundle go as they are, without their parts.
  if (group.hole || group.groupOperation === "bundle" || !groupShowsPartColors(group)) {
    return canonicalizeShape({ ...made, groupedShapes: undefined, groupedBaseWidth: undefined, groupedBaseDepth: undefined, groupedBaseHeight: undefined, multicolor: undefined });
  }
  const plain = withoutParts(made);
  const look = groupLook(group);
  if (!look) return canonicalizeShape(plain);
  plain.color = look.color;
  const laid = withRebasedPaint(look.body, plain);
  const colors = faceColorsOf(laid);
  if (newSurface && colors.includes(undefined)) {
    const solids = partsByMatrix(group) ?? multicolorExportSolids(group, false);
    if (solids) {
      try {
        colorNewFaces(meshForShape({ ...laid, paint: undefined }), colors, solids);
      } finally {
        freeSolids(solids);
      }
    }
  }
  return canonicalizeShape(withFaceColors({ ...laid, paint: undefined }, colors.map((color) => color ?? look.color)));
}

function freeSolids(solids: PartColorSolid[]) {
  solids.forEach(({ probe }) => {
    if (probe.geometry.boundsTree) disposeBoundsTree.call(probe.geometry);
    probe.geometry.dispose();
    (probe.material as THREE.Material).dispose();
  });
}

const paintedBodies = new WeakMap<WorkplaneShape, WorkplaneShape>();

/**
 * A cut group showing its parts' colours as one painted body that looks the same and closes as the group's mesh does,
 * for what works on the colours of one body: Simplify, a split as one body, Split by colours. Any other shape as it is.
 */
export function coloredGroupAsPaintedBody(shape: WorkplaneShape): WorkplaneShape {
  if (!isColoredCutGroup(shape)) return shape;
  const kept = paintedBodies.get(shape);
  if (kept) return kept;
  const look = groupLook(shape);
  if (!look) return shape;
  const plain: WorkplaneShape = { ...withoutParts(shape), kind: "mesh", color: look.color };
  // Divided for the view alone, the faces beside do not have the new corners: the group's own mesh is divided instead.
  const laid = look.cut ? withRebasedPaint(look.body, plain) : look.body;
  const body = withFaceColors({ ...plain, importedMesh: laid.importedMesh }, faceColorsOf(laid).map((color) => color ?? look.color));
  if (loadedManifoldRuntime()) paintedBodies.set(shape, body);
  return body;
}

/** Loads the kernel that divides a face two parts share, where one of the shapes needs it: it may still be on its way after a design was opened. */
export async function readyForGroupColors(shapes: readonly WorkplaneShape[]): Promise<void> {
  const needed = (shape: WorkplaneShape): boolean => isColoredCutGroup(shape) || Boolean(shape.groupedShapes?.some(needed));
  if (!loadedManifoldRuntime() && shapes.some(needed)) await getManifoldRuntime().catch(() => null);
}

/** splitShapesByPlaneOffThread, a cut group showing its parts' colours that is cut as one body keeping them as paint. */
export async function splitShapesByPlaneInColors(...[targets, plane, stillCurrent, signal, connectors, stretch, rebuildGroup, stretchOptions]: Parameters<typeof splitShapesByPlaneOffThread>) {
  await readyForGroupColors(targets);
  return splitShapesByPlaneOffThread(targets, plane, stillCurrent, signal, connectors, stretch, rebuildGroup, stretchOptions, coloredGroupAsPaintedBody);
}

/** Whether a step took all colours but its own off a body: the message then says so. */
export function lostItsColors(before: WorkplaneShape, after: WorkplaneShape): boolean {
  const own = exportColorKey(after.color);
  const had = exportColorOrder([before]);
  if (had.length < 2) return false;
  const has = exportColorOrder([after]);
  return !had.some((color) => color !== own && has.includes(color));
}

/** A group brought back from before a step has its own colour again where the body made of it had to take another one. */
export function withGroupColorBack(restored: WorkplaneShape, before: WorkplaneShape): WorkplaneShape {
  if (before.hole || before.groupOperation === "bundle" || !groupShowsPartColors(before) || !restored.groupedShapes?.length) return restored;
  return exportColorOrder([before]).includes(exportColorKey(before.color) ?? "") ? restored : { ...restored, color: before.color };
}

/**
 * The paint of a body made of such a group when it is hollowed again: `made` has the colours fresh from the parts, on
 * its new walls too, and what was painted on `stale` since goes on top. Null where the colours were changed on `stale`:
 * then its paint goes over as any body's does.
 */
export function withColorsBuiltAgain(stale: WorkplaneShape, made: WorkplaneShape): WorkplaneShape | null {
  const fromParts = (shape: WorkplaneShape) => (shape.paint ?? []).filter((stroke) => stroke.mode === "faces");
  const colorsOf = (shape: WorkplaneShape) => [...new Set(fromParts(shape).map((stroke) => exportColorKey(stroke.color)))].sort().join();
  if (!fromParts(made).length || colorsOf(stale) !== colorsOf(made) || exportColorKey(stale.color) !== exportColorKey(made.color)) return null;
  const since = (stale.paint ?? []).filter((stroke) => stroke.mode !== "faces");
  return since.length ? { ...made, paint: [...(made.paint ?? []), ...rebasePaintStrokes(since, stale, made)] } : made;
}
