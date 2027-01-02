/**
 * The colours of a group cut into one body and showing its parts' colours (Multicolor), as paint on that body. A fillet,
 * a hollowing, Simplify or a split as one body leaves the group without its parts, which its colours came from. They go
 * over as paint per face, as a painted 3MF has it, taken from the coloured mesh the view draws (viewportShapeObjects.ts),
 * and from there the way of any painted body (withRebasedPaint). Beside the view and not in lib, whose geometry also
 * runs in the workers, which draw nothing.
 */
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree, type MeshBVH } from "three-mesh-bvh";
import { callOffPartColorJob, partColorJobOf } from "@/components/workplane/partColorJobs";
import { buildPartColoredMeshGeometry, getPartColoredMeshGeometry, lowestY, partColorsOffThread, partsResourceKey, PART_COLOR_TRIANGLE_LIMIT } from "@/components/workplane/viewportShapeObjects";
import { DirectedEdgeTable } from "@/lib/edgeTable";
import { exportColorOrder, exportFaceColors, multicolorExportSolids, resolvedExportColor, type PartColorSolid } from "@/lib/editorBooleans";
import { restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { getManifoldRuntime, meshForShape, shapePlacementOf, twistedFaceSources, type MeshData } from "@/lib/editorMeshCore";
import { exportColorKey } from "@/lib/exportColors";
import { twistBandCount } from "@/lib/heightSlices";
import { cutAlongSolids, PAINT_CUT_TIME, type SolidsOnFace } from "@/lib/facePaintCut";
import { meshExportFileOffThread, splitShapesByPlaneOffThread } from "@/lib/geometryWorker";
import { groupShowsPartColors } from "@/lib/groupColors";
import { groupShowsPartPaint } from "@/lib/groupPaint";
import { weldFlatOnGrid } from "@/lib/gridWeld";
import { gridfinityLabelColor } from "@/lib/gridfinityLetterColor";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { loadedManifoldRuntime, madeToKeep, makingPastTheView, makingToKeep, manifoldFaults, manifoldRevision, noteManifoldFault } from "@/lib/manifoldHandle";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { canPaintShape, type PaintStroke, type PaintVec3 } from "@/lib/paint";
import { dividedImportedMesh, facesBelow, paintBaseMesh, paintBodyMatrix, rebasePaintStrokes, withRebasedPaint } from "@/lib/paintMesh";
import { withFaceColors } from "@/lib/pieceOfPaintedBody";
import { separateMeshParts } from "@/lib/separatedParts";
import { paintFaceRuns } from "@/lib/slicerPaint";
import { isSurfacePatternBundle } from "@/lib/surfaceTextureShape";
import { canonicalizeShape, preservesEdgeTreatmentSize, shapeDepth, shapeHasExtrudeDeform, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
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
    multicolorFromPaint: undefined,
    // A group showing its parts' colours can carry paint of its own that it does not show.
    paint: undefined,
    lightLetters: undefined,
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

/** Whether a part that shows, or one in it, has paint of its own. */
const hasPaintedPart = (part: WorkplaneShape): boolean => !part.hidden && !part.hole && Boolean(part.paint?.length || part.groupedShapes?.some(hasPaintedPart));

/**
 * The colours of a large group's faces as the file has them, whole triangles where two parts share a face: a face that
 * lies in the box of one part alone is that part's, the writer's rays decide the others. Null with a painted part in it.
 */
export function largeFaceColors(group: WorkplaneShape): string[] | null {
  const solids = group.groupedShapes!.some(hasPaintedPart) ? null : partsByMatrix(group);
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

/** `of`: the kernel its parts were drawn with, and whether for what is kept (makingPastTheView). */
type LargeColors = { mesh: object; geometry: THREE.BufferGeometry | null; of?: string };

const partsDrawnWith = () => (manifoldFaults() > 0 ? `${manifoldRevision()}:${makingPastTheView()}` : "");

/** The coloured mesh of the last large group, by its parts: let go with the group, or for the next large one. */
let lastLarge = new WeakMap<object, LargeColors>();

/** Those of all large groups an operation needs, for as long as one is at work: it reads the first after the last is found. */
let largeAtWork: WeakMap<object, LargeColors> | null = null;
let atWork = 0;

/** Begins an operation; what is given back ends it, however often it is called. */
function keepLargeAtWork(): () => void {
  atWork += 1;
  largeAtWork ??= new WeakMap();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    atWork -= 1;
    if (!atWork) largeAtWork = null;
  };
}

function largeColorsOf(mesh: object, parts: WorkplaneShape[]): LargeColors | undefined {
  return [largeAtWork?.get(parts), lastLarge.get(parts)].find((colors) => colors?.mesh === mesh && colors.of === partsDrawnWith());
}

function keepLargeColors(parts: WorkplaneShape[], found: LargeColors): LargeColors {
  const colors = { ...found, of: found.of ?? partsDrawnWith() };
  // It is never drawn: nothing to free on the graphics card.
  lastLarge = new WeakMap([[parts, colors]]);
  largeAtWork?.set(parts, colors);
  return colors;
}

/** Whether a group's mesh is cut into bands for its twist: its colours are found on the mesh itself, and go over to the bands. */
const isTwisted = (group: WorkplaneShape) => Boolean(group.importedMesh) && shapeHasExtrudeDeform(group) && twistBandCount(group.extrudeTwist ?? 0) > 1;

/** `straight`, the painted body of a group without its twist, twisted as the group is. */
function twistedAs(group: WorkplaneShape, straight: WorkplaneShape): WorkplaneShape {
  const colors = faceColorsOf(straight);
  const own = straight.color;
  return { ...withFaceColors({ ...straight, extrudeTwist: group.extrudeTwist, paint: undefined, color: "" }, colors.map((color) => color ?? own)), color: own };
}

function groupLook(group: WorkplaneShape): GroupLook | null {
  if (isTwisted(group)) {
    const look = groupLook({ ...group, extrudeTwist: undefined });
    return look && { ...look, body: twistedAs(group, look.body) };
  }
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
      if (ofWholeParts()) largeLooks.set(mesh, { parts: group.groupedShapes, colors: quick });
      const color = quick.some((entry) => exportColorKey(entry) === exportColorKey(group.color)) ? group.color : mostOf(quick);
      return { body: { ...withFaceColors({ ...withoutParts(group), kind: "mesh", color: "" }, quick), color }, cut: false, color };
    }
  }
  const geometry = large
    ? (largeColorsOf(mesh, group.groupedShapes) ?? keepLargeColors(group.groupedShapes, { mesh, geometry: buildPartColoredMeshGeometry(mesh, group.groupedShapes) })).geometry
    : getPartColoredMeshGeometry({ ...group, importedMesh: mesh });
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
  // A cut group among them as it is seen, the walls of its holes too, not as the parts it was cut from.
  const solids = multicolorExportSolids(forColorFile(group), false);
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
  const bands = twistedFaceSources(shape);
  const colors = new Array<string | undefined>(bands?.length ?? shape.importedMesh?.triangleCount ?? 0).fill(undefined);
  for (const stroke of shape.paint ?? []) {
    if (stroke.mode !== "faces" || !stroke.faces) continue;
    if (stroke.faceCount === colors.length) {
      for (let at = 0; at + 1 < stroke.faces.length; at += 2) colors.fill(stroke.color, stroke.faces[at], stroke.faces[at] + stroke.faces[at + 1]);
    } else if (bands && shape.importedMesh && stroke.faceCount === shape.importedMesh.triangleCount) {
      const named = new Uint8Array(stroke.faceCount);
      for (let at = 0; at + 1 < stroke.faces.length; at += 2) named.fill(1, stroke.faces[at], stroke.faces[at] + stroke.faces[at + 1]);
      for (let face = 0; face < bands.length; face += 1) if (named[bands[face]]) colors[face] = stroke.color;
    }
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
/** A part's surface running through a new face for less than this (mm) is no border to see. */
const BORDER = 0.002;
/** What looking for a face's borders takes, in milliseconds on a normal PC: for each face, and each side of the parts' outlines. */
const BORDER_TIME = 0.2;
const OUTLINE_TIME = 0.002;
/** At how many depths the parts are looked for below a face outside them all. */
const DEPTHS = 9;
const PROBE = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

/** Where a solid's surface meets the plane at `offset` along `normal`: closed outlines of points, or null where it is open there. */
function outlinesInPlane(tree: MeshBVH, normal: THREE.Vector3, offset: number): THREE.Vector3[][] | null {
  const corners = [0, 1, 2].map(() => new THREE.Vector3());
  const heights = [0, 0, 0];
  const points = new Map<number, THREE.Vector3>();
  const next = new Map<number, number[]>();
  // In the plane two coordinates say which point it is: not the one along the normal.
  const steep = [normal.x, normal.y, normal.z].map(Math.abs);
  const [across, up] = steep[0] >= Math.max(steep[1], steep[2]) ? [1, 2] : steep[1] >= steep[2] ? [0, 2] : [0, 1];
  // The same place whichever of its two faces the edge is met from.
  const crossing = (one: number, two: number) => {
    const [above, below] = heights[one] >= 0 ? [one, two] : [two, one];
    const point = new THREE.Vector3().lerpVectors(corners[above], corners[below], heights[above] / (heights[above] - heights[below]));
    const key = Math.round(point.getComponent(across) * 1e4) * 0x4000000 + Math.round(point.getComponent(up) * 1e4);
    if (!points.has(key)) points.set(key, point);
    return key;
  };
  tree.shapecast({
    intersectsBounds: (box) => {
      const middle = (box.min.x + box.max.x) * normal.x + (box.min.y + box.max.y) * normal.y + (box.min.z + box.max.z) * normal.z;
      const reach = (box.max.x - box.min.x) * Math.abs(normal.x) + (box.max.y - box.min.y) * Math.abs(normal.y) + (box.max.z - box.min.z) * Math.abs(normal.z);
      return Math.abs(middle - 2 * offset) <= reach + 1e-6;
    },
    intersectsRange: (first, count) => {
      for (let face = first; face < first + count; face += 1) {
        for (let side = 0; side < 3; side += 1) {
          const at = tree.geometry.index ? tree.geometry.index.getX(face * 3 + side) : face * 3 + side;
          heights[side] = corners[side].fromBufferAttribute(tree.geometry.getAttribute("position"), at).dot(normal) - offset;
        }
        // A corner in the plane counts as above it, for every face it belongs to: so the outlines close there too.
        if (heights[0] >= 0 === heights[1] >= 0 && heights[1] >= 0 === heights[2] >= 0) continue;
        let from = 0;
        let to = 0;
        for (let side = 0; side < 3; side += 1) {
          const after = (side + 1) % 3;
          if (heights[side] >= 0 && heights[after] < 0) from = crossing(side, after);
          else if (heights[side] < 0 && heights[after] >= 0) to = crossing(side, after);
        }
        if (from === to) continue;
        const list = next.get(from);
        if (list) list.push(to);
        else next.set(from, [to]);
      }
      return false;
    },
  });
  const loops: THREE.Vector3[][] = [];
  for (const [start, list] of next) {
    while (list.length) {
      const loop = [points.get(start)!];
      let at = list.pop()!;
      while (at !== start) {
        loop.push(points.get(at)!);
        const onward = next.get(at)?.pop();
        if (onward === undefined) return null;
        at = onward;
      }
      if (loop.length > 2) loops.push(loop);
    }
  }
  return loops;
}

/** Which part a point of a body lies in: `solids` in the body's frame, the first that holds it. */
function partFinder(solids: PartColorSolid[]) {
  const raycaster = new THREE.Raycaster();
  const hits: THREE.Intersection[] = [];
  const hit = { point: new THREE.Vector3(), distance: 0, faceIndex: 0 };
  // A part's tree is built when a point needs it: on a large body it takes longer than all else here.
  const treeOf = (solid: PartColorSolid) => {
    if (!solid.probe.geometry.boundsTree) computeBoundsTree.call(solid.probe.geometry, { targetLeafSize: 12 });
    return solid.probe.geometry.boundsTree as MeshBVH;
  };
  const apart = solids.reduce((box, solid) => box.union(solid.box), new THREE.Box3()).getSize(new THREE.Vector3()).length() / 10;
  const cast = (solid: PartColorSolid) => {
    treeOf(solid);
    hits.length = 0;
    solid.probe.raycast(raycaster, hits);
    return hits;
  };
  /** The colour of the part, of the nearest where the point lies in none, and how far that one is. */
  const partAt = (point: THREE.Vector3): { color: string; away: number } => {
    const around = solids.filter((solid) => solid.box.containsPoint(point));
    // Where no other colour is near, the only one that reaches there has it: no tree is built for that. Near another it
    // can be new ground between the two, in an inner corner filled up.
    if (around.length && !solids.some((solid) => solid.color !== around[0].color && solid.box.distanceToPoint(point) < apart)) return { color: around[0].color, away: 0 };
    for (const solid of around) {
      raycaster.set(point, PROBE);
      if (cast(solid).length % 2 === 1) return { color: solid.color, away: 0 };
    }
    let [nearest, distance] = [solids[0].color, Number.POSITIVE_INFINITY];
    for (const solid of solids) {
      if (solid.box.distanceToPoint(point) >= distance) continue;
      const away = treeOf(solid).closestPointToPoint(point, hit, 0, distance)?.distance ?? Number.POSITIVE_INFINITY;
      if (away < distance) [nearest, distance] = [solid.color, away];
    }
    return { color: nearest, away: distance };
  };
  /** How far a part lies from a point outside them all along `down`, up to `most`; 0 for none. */
  const depthBelow = (point: THREE.Vector3, down: THREE.Vector3, most: number) => {
    let depth = Number.POSITIVE_INFINITY;
    for (const solid of solids) {
      if (solid.box.distanceToPoint(point) > most) continue;
      raycaster.set(point, down);
      for (const { distance } of cast(solid)) depth = Math.min(depth, distance);
    }
    return depth <= most ? depth : 0;
  };
  return { treeOf, partAt, depthBelow };
}

/** Whether a solid's surface runs through a triangle, further than `within` (mm) inside its sides. */
function surfaceCrosses(tree: MeshBVH, triangle: THREE.Triangle, normal: THREE.Vector3, within: number): boolean {
  const corners = [triangle.a, triangle.b, triangle.c];
  const box = new THREE.Box3().setFromPoints(corners);
  const sides = corners.map((corner, at) => {
    const inward = new THREE.Vector3().crossVectors(normal, corners[(at + 1) % 3].clone().sub(corner)).normalize();
    return { inward, offset: inward.dot(corner) + within };
  });
  const offset = normal.dot(triangle.a);
  return tree.shapecast({
    intersectsBounds: (bounds) => bounds.intersectsBox(box),
    intersectsTriangle: (face) => {
      const heights = [face.a, face.b, face.c].map((corner) => corner.dot(normal) - offset);
      if (heights.every((height) => height >= 0) || heights.every((height) => height < 0)) return false;
      const [from, to] = [0, 1, 2].flatMap((side) => {
        const [one, two] = [heights[side], heights[(side + 1) % 3]];
        if (one >= 0 === two >= 0) return [];
        const ends = [face.a, face.b, face.c];
        return [new THREE.Vector3().lerpVectors(ends[side], ends[(side + 1) % 3], one / (one - two))];
      });
      let [start, end] = [0, 1];
      for (const { inward, offset: least } of sides) {
        const [one, two] = [inward.dot(from) - least, inward.dot(to) - least];
        if (one <= 0 && two <= 0) return false;
        if (one < 0) start = Math.max(start, one / (one - two));
        else if (two < 0) end = Math.min(end, one / (one - two));
      }
      return start < end;
    },
  });
}

/**
 * The colours of a finished body must not cost it: where laying them fails it comes as it does `without` them. Not with
 * `whole`, where the kernel's memory gave out under a body that is kept: the parts' colours would be lost without a word.
 */
function orWithout<T>(colored: () => T, without: () => T, whole = false): T {
  try {
    return colored();
  } catch (error) {
    noteManifoldFault(error);
    if (whole && makingToKeep() && isKernelMemoryFault(error)) throw error;
    console.warn("layerling: the colours of a group could not be laid", error);
    return without();
  }
}

/** The faces across the three sides of a face. */
function facesBeside(mesh: MeshData): (face: number) => number[] {
  const { ids } = weldFlatOnGrid(Float64Array.from(mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner]))), 1e-4);
  const next = (side: number) => (side % 3 === 2 ? side - 2 : side + 1);
  const table = new DirectedEdgeTable(ids.length);
  const faceAt = new Int32Array(table.capacity);
  for (let side = 0; side < ids.length; side += 1) faceAt[table.slot(ids[side], ids[next(side)])] = Math.floor(side / 3);
  return (face) => [0, 1, 2].flatMap((corner) => {
    const slot = table.find(ids[next(face * 3 + corner)], ids[face * 3 + corner]);
    return slot < 0 ? [] : [faceAt[slot]];
  });
}

/**
 * Colours the faces the group did not have, a fillet's or the inside of a hollow, as the parts they were made in: the
 * colour of the part a point just below the face lies in, or of the nearest one. A part's paint does not go onto new
 * surface, as on a single body. A face that reaches over several parts (a long fillet's strips do, and a hollow's floor)
 * is divided where they meet (cutAlongSolids): the parts are cut by a plane beside the face, just below it, or as far
 * below as the next part lies where the new surface was added outside them all, in an inner corner. Where that does not
 * work out or takes too long, colorTornFaces has them. Gives back the body, divided or as it was, and its faces' colours.
 * With `since` the body has had other steps since it was a group: null where the parts do not lie in it any more, and a
 * part's colour changed on the body since is the one its faces have now (solidsAsSince).
 */
function colorNewFaces(body: WorkplaneShape, colors: (string | undefined)[], solids: PartColorSolid[], painted: boolean, since: { seen: readonly ColorPair[] | null } | null = null): { body: WorkplaneShape; colors: (string | undefined)[] } | null {
  const first = solids[0].color;
  if (solids.every((solid) => exportColorKey(solid.color) === exportColorKey(first))) return { body, colors: colors.map((color) => color ?? first) };
  // In the body's own frame, the one its mesh can be divided in.
  const mesh = paintBaseMesh(body);
  const inBody = paintBodyMatrix(body).invert();
  solids.forEach((solid) => {
    solid.probe.geometry.applyMatrix4(inBody);
    solid.probe.geometry.computeBoundingBox();
    solid.box = solid.probe.geometry.boundingBox!;
  });
  const parts = partFinder(solids);
  if (since && !solidsAsSince(mesh, colors, solids, parts.partAt, since.seen)) return null;
  const triangle = new THREE.Triangle();
  const corners = [triangle.a, triangle.b, triangle.c];
  const [middle, normal, down, point] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const box = new THREE.Box3();
  const setTriangle = (face: number) => {
    corners.forEach((corner, at) => corner.fromArray(mesh.vertices[mesh.faces[face][at]]));
    triangle.getMidpoint(middle);
    triangle.getNormal(normal);
    down.copy(normal).negate();
  };
  // A thin triangle can have gone to the colour beside it (piecesOf): it is asked for again.
  const isThin = () => triangle.getArea() * 2 < BELOW_FACE * (triangle.a.distanceTo(triangle.b) + triangle.b.distanceTo(triangle.c) + triangle.c.distanceTo(triangle.a));
  // The faces a border can run through, by the plane they lie in: a flat side's, or the two of a strip's facet, are cut
  // alike. `near` and `far`: how far below it the parts begin.
  type Plane = { normal: THREE.Vector3; offset: number; near: number; far: number; faces: { face: number; color: string }[] };
  const planes = new Map<string, Plane>();
  const look = (index: number) => {
    setTriangle(index);
    const known = isThin() ? undefined : colors[index];
    const { color, away } = known === undefined ? parts.partAt(point.copy(middle).addScaledVector(down, BELOW_FACE)) : { color: known, away: 0 };
    let [near, far] = [0, 0];
    if (away > 0) {
      const depths = [middle, ...corners.map((corner) => corner.clone().lerp(middle, 0.02))].map((at) => parts.depthBelow(at, down, 4 * away + BELOW_FACE));
      near = Math.min(...depths);
      far = Math.max(...depths);
    }
    box.setFromPoints(corners).expandByPoint(point.copy(triangle.a).addScaledVector(down, 2 * far + BELOW_FACE)).expandByScalar(BELOW_FACE);
    if (!solids.some((solid) => solid.color !== color && solid.box.intersectsBox(box))) {
      colors[index] = color;
      return;
    }
    const offset = middle.dot(normal);
    const key = `${[normal.x, normal.y, normal.z].map((value) => Math.round(value * 1e4)).join()},${Math.round(offset * 1e3)},${away > 0}`;
    const plane = planes.get(key);
    if (plane) {
      plane.faces.push({ face: index, color });
      plane.near = Math.min(plane.near, near);
      plane.far = Math.max(plane.far, far);
    } else planes.set(key, { normal: normal.clone(), offset, near, far, faces: [{ face: index, color }] });
  };
  const fresh = mesh.faces.flatMap((_, index) => (colors[index] === undefined ? [index] : []));
  fresh.forEach(look);
  // So are those at the rim of a round hole, which the kernel can facet a little differently.
  if (!painted) mesh.faces.forEach((_, index) => {
    if (colors[index] === undefined) return;
    setTriangle(index);
    if (!isThin()) return;
    const { color, away } = parts.partAt(point.copy(middle).addScaledVector(down, BELOW_FACE));
    if (away === 0) colors[index] = color;
  });
  const on = new Map<number, SolidsOnFace>();
  let time = 0;
  const runtime = body.kind === "mesh" && body.importedMesh?.positions.length === mesh.faces.length * 9 ? loadedManifoldRuntime() : null;
  const divide = ({ normal: up, offset, near, far, faces }: Plane) => {
    // Where the parts begin at different depths below a face (an inner corner filled up), the first one met there has it.
    const depths = far > near ? Array.from({ length: DEPTHS }, (_, at) => near + ((2 * far - near - near) * at) / (DEPTHS - 1) + BELOW_FACE) : [far + BELOW_FACE];
    const outlines = new Map<number, { color: string; loops: { loop: THREE.Vector3[]; box: THREE.Box3 }[] }[] | null>();
    for (const { face, color } of faces) {
      setTriangle(face);
      const crossed = depths.some((depth, at) => {
        corners.forEach((corner) => corner.addScaledVector(up, (at ? depths[at - 1] : 0) - depth));
        box.setFromPoints(corners);
        return solids.some((solid) => solid.box.intersectsBox(box) && surfaceCrosses(parts.treeOf(solid), triangle, up, colors[face] === undefined ? BORDER : BELOW_FACE));
      });
      if (!crossed) {
        colors[face] = color;
        continue;
      }
      if (!runtime || time > PAINT_CUT_TIME) continue;
      const covers: { color: string; loops: THREE.Vector3[][] }[] = [];
      for (const depth of depths) {
        let cuts = outlines.get(depth);
        if (cuts === undefined) {
          const made = solids.map((solid) => ({ color: solid.color, loops: outlinesInPlane(parts.treeOf(solid), up, offset - depth) }));
          // A part that is open there cannot say what it covers.
          cuts = made.some(({ loops }) => !loops) ? null : made.map(({ color: own, loops }) => ({ color: own, loops: loops!.map((loop) => ({ loop, box: new THREE.Box3().setFromPoints(loop) })) }));
          outlines.set(depth, cuts);
          time += (cuts ?? []).reduce((sum, { loops }) => loops.reduce((count, { loop }) => count + loop.length, sum), 0) * OUTLINE_TIME;
        }
        if (!cuts) return;
        setTriangle(face);
        box.setFromPoints(corners.map((corner) => corner.addScaledVector(up, -depth))).expandByScalar(BORDER);
        for (const { color: own, loops } of cuts) {
          const reaching = loops.filter((entry) => entry.box.intersectsBox(box)).map(({ loop }) => loop);
          if (reaching.length) covers.push({ color: own, loops: reaching });
        }
      }
      if (covers.length) on.set(face, covers);
      time += BORDER_TIME;
    }
  };
  planes.forEach(divide);
  // The first strip of a fillet lies so close to the old face that its triangles took a colour from there, each a whole
  // one: they are divided as well, going on from the new faces, a few rows beside them and further where one is divided.
  // Not in a group with paint of a part's own.
  if (on.size && !painted) {
    const beside = facesBeside(mesh);
    const seen = new Set(fresh);
    for (let ring = fresh, row = 0; ring.length; row += 1) {
      const next = [...new Set(ring.flatMap(beside))].filter((face) => !seen.has(face) && colors[face] !== undefined);
      planes.clear();
      next.forEach((face) => { seen.add(face); look(face); });
      planes.forEach(divide);
      ring = next.filter((face) => row < 3 || on.has(face));
    }
  }
  // Too much for the kernel, the faces stay whole: a large group would else never take a step.
  const cut = runtime && on.size && time <= PAINT_CUT_TIME ? orWithout(() => cutAlongSolids(runtime, mesh, on), () => null) : null;
  if (cut && cut !== "tooLong") {
    cut.whole.forEach((color, face) => { colors[face] ??= color; });
    const divided = cut.mesh;
    if (divided) {
      body = { ...body, importedMesh: dividedImportedMesh(body.importedMesh!, mesh, divided) };
      colors = divided.source.map((face, at) => divided.colors[at] ?? colors[face]);
    }
  }
  if (colors.includes(undefined)) colorTornFaces(paintBaseMesh(body), colors, parts.partAt);
  return { body, colors };
}

/** Up to how many faces of each colour are looked at to see where they lay before, and in which colour. */
const SINCE_SAMPLES = 200;

/** Ground that had the colour `was` and has `now`. */
type ColorPair = { was: string; now: string; area: number };

/** Some faces of each colour, so that a small part is not passed over beside a large one, and for how many each stands. */
function facesToAsk(colors: readonly (string | undefined)[]): { face: number; weight: number }[] {
  const facesOf = new Map<string, number[]>();
  colors.forEach((color, face) => {
    if (color === undefined) return;
    const faces = facesOf.get(color);
    if (faces) faces.push(face);
    else facesOf.set(color, [face]);
  });
  return [...facesOf.values()].flatMap((faces) => {
    const weight = Math.max(1, faces.length / SINCE_SAMPLES);
    return Array.from({ length: Math.min(faces.length, SINCE_SAMPLES) }, (_, at) => ({ face: faces[Math.floor(at * weight)], weight }));
  });
}

/** The ground of a body that no stroke of faces has: brought back from before a step it has the body's colour of now, which can be that of a stroke of then too. */
const OWN_GROUND = "";

/** The colours a body had and has now where the two lie on each other: `before` and `now` stand in the same place. */
function colorPairs(before: WorkplaneShape, now: WorkplaneShape): ColorPair[] {
  const had = faceColorsOf(before);
  const has = faceColorsOf(now).map((color) => color ?? now.color);
  const mesh = paintBaseMesh(now);
  const into = paintBodyMatrix(before).invert().multiply(paintBodyMatrix(now));
  const flipped = into.determinant() < 0;
  const asked = facesToAsk(has);
  const vertices = asked.flatMap(({ face }) => mesh.faces[face].map((corner) => new THREE.Vector3(...mesh.vertices[corner]).applyMatrix4(into)));
  const faces = asked.map((_, at) => (flipped ? [at * 3, at * 3 + 2, at * 3 + 1] : [at * 3, at * 3 + 1, at * 3 + 2]) as [number, number, number]);
  const below = facesBelow({ name: now.name, vertices: vertices.map((vertex) => vertex.toArray()), faces }, paintBaseMesh(before));
  return asked.flatMap(({ face, weight }, at) => {
    const under = below[at];
    if (under === undefined) return [];
    return [{ was: had[under] ?? OWN_GROUND, now: has[face], area: weight * new THREE.Triangle(vertices[at * 3], vertices[at * 3 + 1], vertices[at * 3 + 2]).getArea() }];
  });
}

/**
 * Gives the parts the colours their faces have now; false when the body does not lie where they do. `seen`: what became
 * of the colours the group showed, where a part has paint of its own and its faces do not say what became of its colour.
 */
function solidsAsSince(mesh: MeshData, colors: readonly (string | undefined)[], solids: PartColorSolid[], partAt: (point: THREE.Vector3) => { color: string; away: number }, seen: readonly ColorPair[] | null): boolean {
  const triangle = new THREE.Triangle();
  const [middle, normal] = [new THREE.Vector3(), new THREE.Vector3()];
  const pairs: ColorPair[] = [];
  let [all, inside] = [0, 0];
  for (const { face, weight } of facesToAsk(colors)) {
    [triangle.a, triangle.b, triangle.c].forEach((corner, side) => corner.fromArray(mesh.vertices[mesh.faces[face][side]]));
    const area = triangle.getArea() * weight;
    if (area < 1e-9) continue;
    triangle.getNormal(normal);
    const { color, away } = partAt(triangle.getMidpoint(middle).addScaledVector(normal, -BELOW_FACE));
    all += area;
    if (away < BELOW_FACE) inside += area;
    pairs.push({ was: color, now: colors[face]!, area });
  }
  const now = colorsSince(seen ?? pairs);
  const same = pairs.reduce((sum, pair) => sum + (exportColorKey(now(pair.was)) === exportColorKey(pair.now) ? pair.area : 0), 0);
  // Walls laid outside lie in none of them but have their colours, and a painted part has other ones but lies there.
  if (Math.max(inside, same) < all * 0.6) return false;
  solids.forEach((solid) => { solid.color = now(solid.color); });
  return true;
}

/** What a colour has become: the one most of its ground has now, itself where none of that is seen. */
function colorsSince(pairs: readonly ColorPair[]): (color: string) => string {
  const areas = new Map<string, Map<string, number>>();
  for (const { was, now, area } of pairs) {
    const key = exportColorKey(was) ?? was;
    const list = areas.get(key) ?? new Map<string, number>();
    areas.set(key, list.set(now, (list.get(now) ?? 0) + area));
  }
  return (color) => {
    const list = areas.get(exportColorKey(color) ?? color);
    const most = list ? [...list].reduce((best, next) => (next[1] > best[1] ? next : best))[0] : color;
    return exportColorKey(most) === exportColorKey(color) ? color : most;
  };
}

/** The new faces that could not be divided: those that reach over several parts and share a side take one colour together, the one most of them lies in, not one each in a zigzag. */
function colorTornFaces(mesh: MeshData, colors: (string | undefined)[], partAt: (point: THREE.Vector3) => { color: string }) {
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const triangle = new THREE.Triangle(...(corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3]));
  const [middle, normal, point] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const torn = new Map<number, { color: string; area: number }>();
  mesh.faces.forEach((face, index) => {
    if (colors[index] !== undefined) return;
    corners.forEach((corner, at) => corner.fromArray(mesh.vertices[face[at]]));
    triangle.getMidpoint(middle);
    triangle.getNormal(normal);
    const { color } = partAt(point.copy(middle).addScaledVector(normal, -BELOW_FACE));
    // Just inside its corners, so that a face ending where a part ends is not taken to reach into the next.
    if (corners.every((corner) => partAt(point.copy(corner).lerp(middle, 0.02).addScaledVector(normal, -BELOW_FACE)).color === color)) colors[index] = color;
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
 * the group. `newSurface: false` for a step that moves every face (movesEveryFace): what does not lie where the group had a
 * colour stays plain, as on a painted body. `outward`, a hollow with its walls laid outside, takes the parts' colours
 * altogether: a strip that lies on an old edge by chance would keep one. A group that shows one colour, or none of its parts', is only freed of its
 * group fields. A body that was such a group before an earlier step has the parts in its history (withPartColorsOnNewFaces).
 */
export function withGroupColorsAsPaint(group: WorkplaneShape, made: WorkplaneShape, { newSurface = true, outward = false }: { newSurface?: boolean; outward?: boolean } = {}): WorkplaneShape {
  return madeToKeep(() => orWithout(() => coloredByGroup(withoutHiddenPaint(group), made, newSurface, outward), () => (group.groupedShapes?.length ? canonicalizeShape(withoutParts(made)) : made), true));
}

/** A group that is not cut as it shows: without Multicolor chosen for it, its parts' paint stays hidden (groupShowsPartPaint). */
function withoutHiddenPaint(group: WorkplaneShape): WorkplaneShape {
  if (!group.groupedShapes?.length || group.importedMesh || !groupShowsPartColors(group)) return group;
  const shows = groupShowsPartPaint(group);
  const parts = group.groupedShapes.map((part) => withoutHiddenPaint(shows || !part.paint?.length ? part : { ...part, paint: undefined }));
  return parts.some((part, index) => part !== group.groupedShapes![index]) ? { ...group, groupedShapes: parts } : group;
}

function coloredByGroup(group: WorkplaneShape, made: WorkplaneShape, newSurface: boolean, outward: boolean): WorkplaneShape {
  if (outward && !group.groupedShapes?.length && groupBehind(group)) return withoutFaceStrokes(made);
  if (!group.groupedShapes?.length) return newSurface ? withPartColorsOnNewFaces(group, made) : made;
  // A group in one colour, whose paint the step has laid already, and a bundle go as they are, without their parts.
  if (group.hole || group.groupOperation === "bundle" || !groupShowsPartColors(group)) {
    return canonicalizeShape({ ...made, groupedShapes: undefined, groupOperation: undefined, groupedBaseWidth: undefined, groupedBaseDepth: undefined, groupedBaseHeight: undefined, multicolor: undefined, lightLetters: undefined });
  }
  const plain = withoutParts(made);
  const look = groupLook(group);
  if (!look) return canonicalizeShape(plain);
  plain.color = look.color;
  if (outward) return canonicalizeShape(plain);
  let laid = withRebasedPaint(look.body, plain);
  let colors = faceColorsOf(laid);
  if (newSurface && colors.includes(undefined)) {
    const solids = partsByMatrix(group) ?? multicolorExportSolids(group, false);
    if (solids) {
      try {
        ({ body: laid, colors } = colorNewFaces({ ...laid, paint: undefined }, colors, solids, group.groupedShapes.some(hasPaintedPart))!);
      } finally {
        freeSolids(solids);
      }
    }
  }
  return canonicalizeShape(withFaceColors({ ...laid, paint: undefined }, colors.map((color) => color ?? look.color)));
}

/** The strokes that name faces: colours from parts or from a file, not laid by hand. */
const faceStrokes = (shape: WorkplaneShape) => (shape.paint ?? []).filter((stroke) => stroke.mode === "faces");

/** A body with the paint laid by hand alone. */
function withoutFaceStrokes(shape: WorkplaneShape): WorkplaneShape {
  const paint = (shape.paint ?? []).filter((stroke) => stroke.mode !== "faces");
  return { ...shape, paint: paint.length ? paint : undefined };
}

/** A body with a colour on each of its faces, its own one (`own`) too: what it leaves bare on another body is new surface there. */
function withEveryFaceColored(shape: WorkplaneShape, own = shape.color): WorkplaneShape {
  const colors = faceColorsOf(shape).map((color) => color ?? own);
  return { ...withFaceColors({ ...shape, paint: undefined, color: "" }, colors), color: shape.color };
}

/**
 * Whether a step leaves no face where a part of a group was: an offset, a texture, a hollow with its walls laid outside.
 * Outside all parts nothing says where one ends and the next begins, so the body comes in its own colour.
 */
export function movesEveryFace({ kind, shellOutward }: Pick<NonNullable<WorkplaneShape["edgeTreatments"]>[number], "kind" | "shellOutward">): boolean {
  return kind === "offset" || kind === "surfaceTexture" || Boolean(shellOutward);
}

/** The group a body was before its first step, where the body stands now; null where its parts say nothing of the body any more (movesEveryFace). */
function groupBehind(shape: WorkplaneShape): WorkplaneShape | null {
  const history = shape.edgeTreatmentHistory ?? [];
  const at = history.findLastIndex(({ before }) => Boolean(before.groupedShapes?.length) && !before.hole && before.groupOperation !== "bundle" && groupShowsPartColors(before));
  if (at < 0 || history.slice(at).some(({ feature }) => movesEveryFace(feature)) || shapeHasShapeDeform(shape)) return null;
  return withGroupColorBack(restoreShapeBeforeEdgeTreatment(shape, history[at]), history[at].before);
}

/**
 * Whether a body without paint of faces never had any: the group behind it showed one colour alone, and no step so far
 * laid open a part of another colour inside. Else its paint was taken off by hand.
 */
function neverShowedOthers(shape: WorkplaneShape, group: WorkplaneShape): boolean {
  const look = groupLook(group);
  if (!look || (look.body.paint?.length ?? 0) > 1) return false;
  const solids = partsByMatrix(group) ?? multicolorExportSolids(group, false);
  if (!solids) return true;
  try {
    const own = exportColorKey(look.body.paint?.[0].color ?? look.color);
    const others = solids.filter((solid) => exportColorKey(solid.color) !== own).map((solid) => solid.box.clone().expandByScalar(BELOW_FACE));
    const bare = { ...shape, paint: undefined };
    const mesh = paintBaseMesh(bare);
    const inWorld = paintBodyMatrix(bare);
    const vertices = mesh.vertices.map((vertex) => new THREE.Vector3(...vertex).applyMatrix4(inWorld));
    const box = new THREE.Box3();
    // As its colours were found when the steps were made, only where one of the others can be.
    const colors = mesh.faces.map((face) => {
      box.setFromPoints(face.map((corner) => vertices[corner]));
      return others.some((other) => other.intersectsBox(box)) ? undefined : look.color;
    });
    if (!colors.includes(undefined)) return true;
    return colorNewFaces(bare, colors, solids, group.groupedShapes!.some(hasPaintedPart))!.colors.every((color) => exportColorKey(color) === own || exportColorKey(color) === exportColorKey(look.color));
  } finally {
    freeSolids(solids);
  }
}

/**
 * `made`, what a step made of `source`, a body that was a group showing its parts' colours before an earlier step: its
 * paint lies on it already, and the new faces take the colours of the parts as they do on the first step.
 */
function withPartColorsOnNewFaces(source: WorkplaneShape, made: WorkplaneShape): WorkplaneShape {
  if (source.hole || !made.importedMesh) return made;
  const group = groupBehind(source);
  if (!group) return made;
  if (!faceStrokes(source).length && !neverShowedOthers(source, group)) return made;
  const laid = withRebasedPaint({ ...withEveryFaceColored(source) }, { ...made, paint: undefined });
  const known = faceColorsOf(laid);
  if (!known.includes(undefined)) return made;
  const solids = partsByMatrix(group) ?? multicolorExportSolids(group, false);
  if (!solids) return made;
  try {
    const painted = group.groupedShapes!.some(hasPaintedPart);
    const look = painted ? groupLook(group) : null;
    const colored = colorNewFaces({ ...laid, paint: undefined }, known, solids, painted, { seen: look && colorPairs(look.body, source) });
    if (!colored) return made;
    const body = withFaceColors({ ...colored.body, paint: undefined }, colored.colors.map((color) => color ?? made.color));
    const paint = [...(body.paint ?? []), ...(made.paint ?? []).filter((stroke) => stroke.mode !== "faces")];
    return canonicalizeShape({ ...body, paint: paint.length ? paint : undefined });
  } finally {
    freeSolids(solids);
  }
}

function freeSolids(solids: PartColorSolid[]) {
  solids.forEach(({ probe }) => {
    if (probe.geometry.boundsTree) disposeBoundsTree.call(probe.geometry);
    probe.geometry.dispose();
    (probe.material as THREE.Material).dispose();
  });
}

/** Whether colours found now are those of the parts as they are, so that a later step can have them: not a view's once a kernel broke. */
const ofWholeParts = () => makingToKeep() || manifoldFaults() === 0;

const paintedBodies = new WeakMap<WorkplaneShape, WorkplaneShape>();

/**
 * A cut group showing its parts' colours as one painted body that looks the same and closes as the group's mesh does,
 * for what works on the colours of one body: Simplify, a split as one body, Split by colours. Any other shape as it is.
 */
export function coloredGroupAsPaintedBody(shape: WorkplaneShape): WorkplaneShape {
  if (!isColoredCutGroup(shape)) return shape;
  const kept = paintedBodies.get(shape);
  if (kept) return kept;
  if (isTwisted(shape)) {
    const straight = coloredGroupAsPaintedBody({ ...shape, extrudeTwist: undefined });
    if (straight.groupedShapes?.length) return shape;
    const twisted = withFaceColors({ ...straight, extrudeTwist: shape.extrudeTwist, paint: undefined }, faceColorsOf(straight).map((color) => color ?? straight.color));
    if (loadedManifoldRuntime() && ofWholeParts()) paintedBodies.set(shape, twisted);
    return twisted;
  }
  const look = groupLook(shape);
  if (!look) return shape;
  const plain: WorkplaneShape = { ...withoutParts(shape), kind: "mesh", color: look.color };
  // Divided for the view alone, the faces beside do not have the new corners: the group's own mesh is divided instead.
  const laid = look.cut ? withRebasedPaint(look.body, plain) : look.body;
  const body = withFaceColors({ ...plain, importedMesh: laid.importedMesh }, faceColorsOf(laid).map((color) => color ?? look.color));
  if (loadedManifoldRuntime() && ofWholeParts()) paintedBodies.set(shape, body);
  return body;
}

/**
 * Loads the kernel that divides a face two parts share, where one of the shapes needs it, a group that is not cut and a
 * bundle among them, for what is made of them: it may still be on its way after a design was opened. Then waits for the
 * colours of cut groups the worker is still finding, or is to find: all there are in the shapes, or with `forFile` only
 * those forColorFile reads. A `signal` calls off what no one else waits for.
 */
export async function readyForGroupColors(shapes: readonly WorkplaneShape[], { signal, forFile = false }: { signal?: AbortSignal; forFile?: boolean } = {}): Promise<void> {
  const needed = (shape: WorkplaneShape): boolean => isColoredCutGroup(shape)
    || Boolean(shape.groupedShapes?.length && !shape.importedMesh && !shape.hole && groupShowsPartColors(shape)) || Boolean(shape.groupedShapes?.some(needed))
    // A body that was such a group before a step takes the colours of its new faces from the parts of then (groupBehind).
    || Boolean(shape.edgeTreatmentHistory?.some(({ before }) => needed(before)));
  if (!loadedManifoldRuntime() && shapes.some(needed)) await getManifoldRuntime().catch(() => null);
  // Colours that would hold the page are found off it first (partColorsOffThread); without a worker groupLook finds them.
  if (signal?.aborted) return;
  const all = (shape: WorkplaneShape): WorkplaneShape[] => [...(isColoredCutGroup(shape) ? [shape] : []), ...(shape.groupedShapes ?? []).flatMap(all)];
  const letLargeGo = keepLargeAtWork();
  try {
    await Promise.all(shapes.flatMap(forFile ? coloredForFile : all).map(({ importedMesh, groupedShapes }) => {
      const [mesh, parts] = [importedMesh!, groupedShapes ?? []];
      const known = largeColorsOf(mesh, parts);
      if (known) keepLargeColors(parts, known);
      const found = partColorsOffThread(mesh, parts, known ? undefined : (geometry) => { keepLargeColors(parts, { mesh, geometry }); });
      if (signal && !known && mesh.triangleCount > PART_COLOR_TRIANGLE_LIMIT) callOffWith(signal, mesh, parts, found);
      return found;
    }));
  } finally {
    // What was waited for is read at once, before this.
    setTimeout(letLargeGo, 0);
  }
}

/** Calls the search for a large group's colours off with `signal`, unless another step waits for it. Those of a smaller one the view may want. */
function callOffWith(signal: AbortSignal, mesh: object, parts: WorkplaneShape[], found: Promise<void>) {
  // The key partColorsOffThread asks under: a large group is only looked at there with a painted part.
  const job = partColorJobOf(mesh, `${partsResourceKey(parts)}:${manifoldRevision()}`);
  if (!job) return;
  const callOff = () => { if (job.waiting < 2) callOffPartColorJob(mesh, job.key); };
  signal.addEventListener("abort", callOff, { once: true });
  const done = () => signal.removeEventListener("abort", callOff);
  void found.then(done, done);
}

/** Whether a texture with its pattern as a part of its own is the shape or lies in it. */
const holdsPattern = (shape: WorkplaneShape): boolean => isSurfacePatternBundle(shape) || Boolean(shape.groupedShapes?.some(holdsPattern));

/**
 * Colours half of a texture with its pattern as a part of its own, or of a group with one: each face as the part it lies
 * on. A pattern has tens of thousands of small faces, for which withGroupColorsAsPaint takes many seconds. The faces of
 * the cut are not divided where parts meet: each has one colour.
 */
function patternColors(group: WorkplaneShape) {
  return (part: WorkplaneShape) => madeToKeep(() => orWithout(() => {
    // A cut group in it as it is seen, the walls of its holes too.
    const solids = multicolorExportSolids(forColorFile(withoutHiddenPaint(group)));
    if (!solids) return part;
    try {
      return canonicalizeShape(withFaceColors({ ...part, paint: undefined }, exportFaceColors(meshForShape(part), solids, part.color)));
    } finally {
      freeSolids(solids);
    }
  }, () => part, true));
}

/**
 * splitShapesByPlaneOffThread, a cut group showing its parts' colours that is cut as one body keeping them as paint. A
 * group that is not cut goes part by part where it can, and a bundle; with connectors, mirrored, or with a texture, it is
 * joined and cut as one body too, and its two halves take the colours of its parts, on the cut faces as well.
 */
export async function splitShapesByPlaneInColors(...[targets, plane, stillCurrent, signal, connectors, stretch, rebuildGroup, stretchOptions]: Parameters<typeof splitShapesByPlaneOffThread>) {
  const letLargeGo = keepLargeAtWork();
  // Called off, a cut may never answer.
  signal?.addEventListener("abort", letLargeGo, { once: true });
  if (signal?.aborted) letLargeGo();
  try {
    await readyForGroupColors(targets);
    // A stretch moves what lies beyond its plane away from its parts.
    return await splitShapesByPlaneOffThread(targets, plane, stillCurrent, signal, connectors, stretch, rebuildGroup, stretchOptions, (shape) => madeToKeep(() => coloredGroupAsPaintedBody(shape)), stretch === undefined ? halfInColors : undefined);
  } finally {
    signal?.removeEventListener("abort", letLargeGo);
    letLargeGo();
  }
}

/** Half of a group that is not cut, in the colours of its parts. */
function halfInColors(target: WorkplaneShape, half: WorkplaneShape): WorkplaneShape {
  if (!target.groupedShapes?.length || target.importedMesh || target.hole || !groupShowsPartColors(target)) return half;
  // A bundle, a texture with its pattern as a part of its own among them, as a group showing its parts' paint too; one with a hole in it stays as it was.
  const bundle = target.groupOperation === "bundle";
  if (bundle && target.groupedShapes.some((part) => part.hole)) return half;
  const group: WorkplaneShape = bundle ? { ...target, groupOperation: undefined, multicolor: true } : target;
  return holdsPattern(target) ? patternColors(group)(half) : withGroupColorsAsPaint(group, half);
}

/** separateMeshParts, the pieces of a cut group showing its parts' colours keeping them as paint: a piece of several has no one colour. */
export const separateMeshPartsInColors = (shape: WorkplaneShape) => separateMeshParts(madeToKeep(() => coloredGroupAsPaintedBody(shape)));

/** Whether a group goes into a file that keeps colours part by part. */
const goesByParts = (shape: WorkplaneShape) => Boolean(shape.groupedShapes?.length) && (shape.groupOperation === "bundle" || (!shape.importedMesh && groupShowsPartColors(shape)));

/** The cut groups forColorFile asks the colours of. */
function coloredForFile(shape: WorkplaneShape): WorkplaneShape[] {
  if (shape.hidden || shape.hole) return [];
  return goesByParts(shape) ? shape.groupedShapes!.flatMap(coloredForFile) : isColoredCutGroup(shape) ? [shape] : [];
}

/** A body as it goes into a file that keeps colours: a cut group showing its parts' colours as one painted body, in a bundle or an uncut group too. */
function forColorFile(shape: WorkplaneShape): WorkplaneShape {
  if (shape.hidden || shape.hole) return shape;
  if (goesByParts(shape)) {
    const parts = shape.groupedShapes!.map(forColorFile);
    return parts.some((part, index) => part !== shape.groupedShapes![index]) ? { ...shape, groupedShapes: parts } : shape;
  }
  const body = orWithout(() => coloredGroupAsPaintedBody(shape), () => shape, true);
  // One that shows a single colour stays as it is: as a plain body it would be joined with its neighbours.
  return body.paint?.length ? body : shape;
}

/**
 * meshExportFileOffThread, a cut group showing its parts' colours written in the colours the view shows. The writer gives
 * each triangle one colour: where two parts share a face, or paint ends within one, a long triangle ran over into the
 * other's ground. The colours keep the order of the design, which is that of the slicer's filaments.
 */
export async function meshExportFileInColors(...[shapes, format, title, thumbnail, options, signal]: Parameters<typeof meshExportFileOffThread>): ReturnType<typeof meshExportFileOffThread> {
  if (signal?.aborted) return new Promise(() => {});
  if (format === "stl") return meshExportFileOffThread(shapes, format, title, thumbnail, options, signal);
  await readyForGroupColors(shapes, { forFile: true });
  if (signal?.aborted) return new Promise(() => {});
  // Written to a file, the colours are those of the parts as they are, or the kernel's error (madeToKeep).
  const bodies = madeToKeep(() => shapes.map(forColorFile));
  // Only another shape can cut one, and with it the parts inside are asked for.
  const groups = shapes.length > 1 ? shapes.map((shape, index) => (bodies[index] === shape ? null : shape)) : undefined;
  return meshExportFileOffThread(bodies, format, title, thumbnail, { ...options, colorOrder: exportColorOrder(shapes), groups }, signal);
}

/** The body of a texture whose pattern is a part of its own, any other shape itself: the pattern's colour is no paint. */
const withoutPatternPart = (shape: WorkplaneShape) => (isSurfacePatternBundle(shape) ? shape.groupedShapes![0] : shape);

/** Whether a step took all colours but its own off a body: the message then says so. */
export function lostItsColors(before: WorkplaneShape, after: WorkplaneShape): boolean {
  const body = withoutPatternPart(after);
  const own = exportColorKey(body.color);
  const had = exportColorOrder([withoutPatternPart(before)]);
  if (had.length < 2) return false;
  const has = exportColorOrder([body]);
  return !had.some((color) => color !== own && has.includes(color));
}

/** A group brought back from before a step has its own colour again where the body made of it had to take another one. */
export function withGroupColorBack(restored: WorkplaneShape, before: WorkplaneShape): WorkplaneShape {
  if (before.hole || before.groupOperation === "bundle" || !groupShowsPartColors(before) || !restored.groupedShapes?.length) return restored;
  return exportColorOrder([before]).includes(exportColorKey(before.color) ?? "") ? restored : { ...restored, color: before.color };
}

/** A painted body brought back from before a step in its own colour of then, to build it again: withPaintSince gives it that of now, and tells what became of each. */
export function withPaintedColorBack(restored: WorkplaneShape, before: WorkplaneShape): WorkplaneShape {
  return faceStrokes(restored).length ? { ...restored, color: before.color } : restored;
}

/**
 * The paint of a body made of such a group when it is hollowed again: `made` has the colours fresh from the parts, on
 * its new walls too, each as it was changed on `stale` since, and what was painted there by hand goes on top. Null where
 * `stale` has other colours than that: then its paint goes over as any body's does. Which of them is the body's own and
 * which are paint can change with the size where the group shows its own colour nowhere (groupLook).
 */
export function withColorsBuiltAgain(stale: WorkplaneShape, made: WorkplaneShape): WorkplaneShape | null {
  if (!faceStrokes(made).length || !faceStrokes(stale).length) return null;
  const colorsOf = (shape: WorkplaneShape) => [...new Set([shape.color, ...faceStrokes(shape).map((stroke) => stroke.color)].map((color) => exportColorKey(color)))].sort().join();
  const now = colorsSince(colorPairs(made, stale));
  const fresh = { ...made, color: now(OWN_GROUND) || made.color, paint: faceStrokes(made).map((stroke) => ({ ...stroke, color: stroke.color && now(stroke.color) })) };
  if (colorsOf(stale) !== colorsOf(fresh)) return null;
  const sameOwn = exportColorKey(stale.color) === exportColorKey(fresh.color);
  // Rubbed out, a place has the body's own colour: that of `stale`, also where `fresh` has another one.
  const since = (stale.paint ?? []).filter((stroke) => stroke.mode !== "faces").map((stroke) => (sameOwn || stroke.color || stroke.mode === "gaps" ? stroke : { ...stroke, color: stale.color }));
  // `made` can have some of them already, from a fillet's picture of the body.
  return { ...fresh, paint: [...fresh.paint, ...rebasePaintStrokes(since, stale, made)] };
}

/**
 * `made`, a body built again or brought back from before a step, with the paint `stale` has now in place of its own.
 * What `stale` had no surface for, a rim grown wider or a lid closed again, keeps the colour `made` has there from the
 * body it was made of; the paint of `stale` alone would leave it bare.
 */
export function withPaintSince(stale: WorkplaneShape, made: WorkplaneShape): WorkplaneShape {
  return orWithout(() => coloredSince(stale, made), () => withRebasedPaint(stale, made), true);
}

/**
 * Whether a hollow with its walls laid outside that `made` has no more took the parts' colours (coloredByGroup). Not asked
 * of an offset or a texture: they can leave some faces theirs, so a body without any can have had them taken off by hand.
 */
function outwardTookColors(stale: WorkplaneShape, made: WorkplaneShape): boolean {
  const kept = new Set(made.edgeTreatmentHistory?.map(({ id }) => id));
  return (stale.edgeTreatmentHistory ?? []).some(({ id, feature, before }, at, history) => {
    if (!feature.shellOutward || kept.has(id)) return false;
    // The body kept from before a step is kept without the steps before that.
    return isColoredCutGroup(before) || (faceStrokes(before).length > 0 && groupBehind({ ...before, edgeTreatmentHistory: history.slice(0, at) }) !== null);
  });
}

function coloredSince(stale: WorkplaneShape, made: WorkplaneShape): WorkplaneShape {
  if (!canPaintShape(made)) return { ...made, paint: undefined };
  if (!faceStrokes(stale).length && faceStrokes(made).length) {
    // It was a hollow outward that took them, or they are of a part inside another, which only a thicker wall lays open.
    const group = groupBehind(stale);
    if (outwardTookColors(stale, made) || (group && neverShowedOthers(stale, group))) return { ...made, color: stale.color, paint: [...faceStrokes(made), ...rebasePaintStrokes(stale.paint ?? [], stale, made)] };
  }
  if (!stale.paint?.length) return { ...made, color: stale.color, paint: undefined };
  const again = withColorsBuiltAgain(stale, made);
  if (again) return again;
  if (!faceStrokes(stale).length || !faceStrokes(made).length) return withRebasedPaint(stale, { ...made, color: stale.color });
  // The ground no stroke has under a colour none of them has, as OWN_GROUND in colorPairs: a stroke has to name a real one.
  const taken = new Set([stale.color, ...[...stale.paint, ...made.paint!].map((stroke) => stroke.color)].map((color) => color?.toLowerCase()));
  const ground = Array.from({ length: taken.size + 1 }, (_, at) => `#${String(at).padStart(6, "0")}`).find((color) => !taken.has(color))!;
  const colored = withEveryFaceColored(made, ground);
  const laid = withRebasedPaint({ ...withEveryFaceColored(stale) }, { ...made, color: stale.color, paint: undefined });
  const now = faceColorsOf(laid);
  const was = faceColorsOf({ ...laid, paint: rebasePaintStrokes(colored.paint!, colored, laid) });
  const mesh = paintBaseMesh(laid);
  const triangle = new THREE.Triangle();
  const pairs = now.flatMap((color, face) => {
    if (color === undefined || was[face] === undefined) return [];
    [triangle.a, triangle.b, triangle.c].forEach((corner, side) => corner.fromArray(mesh.vertices[mesh.faces[face][side]]));
    return [{ was: was[face]!, now: color, area: triangle.getArea() }];
  });
  const since = colorsSince(pairs);
  const own = since(ground) === ground ? since(made.color) : since(ground);
  const body = withFaceColors({ ...laid, paint: undefined }, now.map((color, face) => color ?? (was[face] && was[face] !== ground ? since(was[face]!) : own)));
  const strokes = rebasePaintStrokes(stale.paint.filter((stroke) => stroke.mode !== "faces"), stale, made);
  return { ...body, paint: [...(body.paint ?? []), ...strokes] };
}
