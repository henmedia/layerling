import { strFromU8, unzipSync } from "fflate";
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { createShapeObject, flushGroupDisplayMerges } from "@/components/workplane/viewportShapeObjects";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The colours of an exported file held against those the 3D view shows, point by point all over the surface: the file
 * is read back from its bytes, the view's bodies are the very objects the editor draws. Lengths are in mm.
 */

/** Triangles in the editor's frame (Y up), nine numbers each, with a colour ("#rrggbb", small letters) and the body they belong to. */
export type ColouredSurface = { positions: number[]; colours: string[]; bodies: number[] };

const newSurface = (): ColouredSurface => ({ positions: [], colours: [], bodies: [] });

/** The bodies as the 3D view draws them once it has joined the parts of plain groups, holes left out. */
export function viewSurface(shapes: readonly WorkplaneShape[]): ColouredSurface {
  const surface = newSurface();
  const drawn = shapes.filter((shape) => !shape.hole && !shape.hidden);
  drawn.forEach((shape) => createShapeObject(shape));
  flushGroupDisplayMerges();
  drawn.forEach((shape, body) => {
    const object = createShapeObject(shape);
    object.updateMatrixWorld(true);
    object.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || !mesh.userData.shapeSurface) return;
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      const position = geometry.getAttribute("position");
      const colours = geometry.getAttribute("color");
      const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
      const mirrored = mesh.matrixWorld.determinant() < 0;
      const corner = new THREE.Vector3();
      for (let at = 0; at + 2 < position.count; at += 3) {
        for (const index of mirrored ? [0, 2, 1] : [0, 1, 2]) surface.positions.push(...corner.fromBufferAttribute(position, at + index).applyMatrix4(mesh.matrixWorld).toArray());
        const run = Array.isArray(mesh.material) ? geometry.groups.find(({ start, count }) => at >= start && at < start + count) : null;
        const material = materials[run?.materialIndex ?? 0];
        const colour = material.vertexColors && colours ? new THREE.Color(colours.getX(at), colours.getY(at), colours.getZ(at)) : material.color;
        surface.colours.push(`#${colour.getHexString()}`);
        surface.bodies.push(body);
      }
    });
  });
  return surface;
}

const attribute = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

/** What a slicer reads from `paint_color` on a whole triangle: the filament's number (TriangleSelector, two bits "not split" first). */
function paintedFilament(text: string): number {
  const digits = [...text].reverse().map((digit) => parseInt(digit, 16));
  if (digits[0] !== 0xc) return digits[0] / 4;
  return digits[1] === 0xf ? 18 + digits[2] : 3 + digits[1];
}

/**
 * A 3MF layerling wrote, read from its text alone. A triangle's colour is the one of the colour group it names; where a
 * slicer reads its filament from the paint on it, or from the object when nothing is painted, that has to be the same.
 */
export function threeMfSurface(bytes: Uint8Array): ColouredSurface {
  const model = strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
  const surface = newSurface();
  const groups = [...model.matchAll(/<m:colorgroup id="(\d+)"><m:color color="(#\w{6})/g)].map((match) => ({ id: match[1], colour: match[2].toLowerCase() }));
  const colourOf = new Map(groups.map(({ id, colour }) => [id, colour]));
  [...model.matchAll(/<object ([^>]*)>(.*?)<\/object>/gs)].forEach(([, head, content], body) => {
    const corners = [...content.matchAll(/<vertex [^>]*>/g)].map(([tag]) => ["x", "y", "z"].map((axis) => Number(attribute(tag, axis))));
    const own = colourOf.get(attribute(head, "pid")!);
    for (const [tag] of content.matchAll(/<triangle [^>]*>/g)) {
      const colour = colourOf.get(attribute(tag, "pid")!)!;
      const paint = attribute(tag, "paint_color");
      const printed = paint ? groups[paintedFilament(paint) - 1]?.colour : own;
      if (printed !== colour) throw new Error(`a slicer prints ${printed} where the file says ${colour}: ${tag}`);
      for (const name of ["v1", "v2", "v3"]) {
        const [x, y, z] = corners[Number(attribute(tag, name))];
        surface.positions.push(x, z, -y);
      }
      surface.colours.push(colour);
      surface.bodies.push(body);
    }
  });
  return surface;
}

/** An OBJ layerling wrote. A corner has one colour for all its faces, so a body of several says each face's in a comment ("# colour #"). */
export function objSurface(bytes: Uint8Array): ColouredSurface {
  const surface = newSurface();
  const corners: { at: number[]; colour: string }[] = [];
  let body = -1;
  let named: string | null = null;
  for (const line of strFromU8(bytes).split("\n")) {
    const [kind, ...rest] = line.trim().split(/\s+/);
    if (kind === "o") {
      body += 1;
      named = null;
    } else if (line.startsWith("# colour #")) named = line.trim().slice(9);
    else if (kind === "v") {
      const [x, y, z, ...rgb] = rest.map(Number);
      corners.push({ at: [x, z, -y], colour: `#${rgb.map((value) => Math.round(value * 255).toString(16).padStart(2, "0")).join("")}` });
    } else if (kind === "f") {
      const three = rest.map((entry) => corners[parseInt(entry, 10) - 1]);
      three.forEach(({ at }) => surface.positions.push(...at));
      surface.colours.push(named ?? three[0].colour);
      surface.bodies.push(body);
    }
  }
  return surface;
}

/** Points all over a triangle, none further than `step` from the next, each with the area it stands for. */
function samplesOf(triangle: THREE.Triangle, step: number, take: (point: THREE.Vector3, area: number) => void) {
  const halve = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const [ab, bc, ca] = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
    const longest = Math.max(ab, bc, ca);
    if (longest <= step) {
      const piece = new THREE.Triangle(a, b, c);
      take(piece.getMidpoint(new THREE.Vector3()), piece.getArea());
    } else if (longest === ab) {
      const middle = a.clone().lerp(b, 0.5);
      halve(a, middle, c);
      halve(middle, b, c);
    } else if (longest === bc) {
      const middle = b.clone().lerp(c, 0.5);
      halve(a, b, middle);
      halve(a, middle, c);
    } else {
      const middle = c.clone().lerp(a, 0.5);
      halve(a, b, middle);
      halve(middle, b, c);
    }
  };
  halve(triangle.a, triangle.b, triangle.c);
}

function treeOf(positions: readonly number[]) {
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(positions), 3));
  return new MeshBVH(geometry, { indirect: true });
}

const ON_SURFACE = 0.02;
const RAY = new THREE.Vector3(0.5773, 0.5774, 0.5775).normalize();

/** Whether a point lies in a solid: a ray from there leaves it once more than it goes in, for each of its bodies that lie in each other. */
const holds = (tree: MeshBVH, point: THREE.Vector3) => tree.raycast(new THREE.Ray(point, RAY), THREE.DoubleSide).reduce((out, { face }) => out + Math.sign(face!.normal.dot(RAY)), 0) !== 0;

/** The solids that show a colour each, parts of groups that show their parts' colours one by one, in the order of the Objects list. */
export function solidsIn(shapes: readonly WorkplaneShape[]): { colour: string; tree: MeshBVH }[] {
  return shapes.flatMap((shape): { colour: string; tree: MeshBVH }[] => {
    if (shape.hole || shape.hidden) return [];
    if (shape.groupedShapes?.length && (shape.multicolor || shape.groupOperation === "bundle")) return solidsIn(restoreGroupedChildren(shape));
    const mesh = meshForShape({ ...shape, paint: undefined });
    return [{ colour: shape.color.toLowerCase(), tree: treeOf(mesh.faces.flatMap((face) => face.flatMap((corner) => mesh.vertices[corner]))) }];
  });
}

export type ColourComparison = {
  /** The area in all, and of the part of it that lies on no surface the view has: the walls of holes. */
  area: number;
  walls: number;
  /** The area in a colour the view does not show there, and where it was found. */
  wrong: number;
  wrongWalls: number;
  examples: { at: number[]; file: string; shown: string[]; wall: boolean }[];
  /** The area of the walls in each colour. */
  wallColours: Record<string, number>;
};

/**
 * The colour of every place of a file's surface against the one the view shows there. Where the view has no surface, on
 * the wall of a hole that is not grouped, it is that of the part the hole runs through, the first in the Objects list
 * that has the place just below the wall; `shapes` are the bodies of the design. A place within `margin` of a border
 * between two colours may have either.
 */
export function compareColours(file: ColouredSurface, shapes: readonly WorkplaneShape[], { step = 0.7, margin = 0.06, view = viewSurface(shapes) }: { step?: number; margin?: number; view?: ColouredSurface } = {}): ColourComparison {
  const tree = treeOf(view.positions);
  const solids = shapes.map((shape) => solidsIn([shape]));
  const result: ColourComparison = { area: 0, walls: 0, wrong: 0, wrongWalls: 0, examples: [], wallColours: {} };
  const [normal, other, near, side] = Array.from({ length: 4 }, () => new THREE.Vector3());
  // Of each body the first part there: where two bodies lie in each other either may have been left standing.
  const partsAt = (point: THREE.Vector3) => solids.flatMap((parts) => parts.find((solid) => holds(solid.tree, point))?.colour ?? []);
  file.colours.forEach((colour, face) => {
    const [a, b, c] = [0, 1, 2].map((corner) => new THREE.Vector3().fromArray(file.positions, face * 9 + corner * 3));
    const triangle = new THREE.Triangle(a, b, c);
    if (triangle.getArea() < 1e-9) return;
    triangle.getNormal(normal);
    samplesOf(triangle, step, (point, area) => {
      result.area += area;
      const shown = new Set<string>();
      let nearest = Infinity;
      tree.shapecast({
        intersectsBounds: (box) => box.distanceToPoint(point) <= margin,
        intersectsTriangle: (drawn, index) => {
          if (drawn.getNormal(other).dot(normal) < 0.9) return false;
          const distance = drawn.closestPointToPoint(point, near).distanceTo(point);
          if (distance > margin) return false;
          nearest = Math.min(nearest, distance);
          shown.add(view.colours[index]);
          return false;
        },
      });
      const wall = nearest > ON_SURFACE;
      if (wall) {
        result.walls += area;
        result.wallColours[colour] = (result.wallColours[colour] ?? 0) + area;
        shown.clear();
        const along = side.subVectors(b, a).normalize().clone();
        const across = side.crossVectors(normal, along).normalize().clone();
        for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          // What the hole left there can be a skin thinner than the first of these depths.
          for (const depth of [0.03, 0.003]) partsAt(point.clone().addScaledVector(normal, -depth).addScaledVector(along, u * margin).addScaledVector(across, v * margin)).forEach((found) => shown.add(found));
        }
      }
      if (shown.has(colour)) return;
      if (wall) result.wrongWalls += area;
      else result.wrong += area;
      if (result.examples.length < 12 || (wall && result.examples.length < 40)) result.examples.push({ at: point.toArray().map((value) => Number(value.toFixed(3))), file: colour, shown: [...shown], wall });
    });
  });
  return result;
}

/** The volume of the bodies together, and the edges that are not shared by two faces going opposite ways, corners at one place taken as one. */
export function solidity(surface: ColouredSurface): { volume: number; openEdges: number } {
  let volume = 0;
  const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
  const uses = new Map<string, number>();
  const at = (face: number, corner: number) => surface.positions.slice(face * 9 + corner * 3, face * 9 + corner * 3 + 3).map((value) => Math.round(value * 1e5)).join();
  surface.colours.forEach((_, face) => {
    [a, b, c].forEach((corner, index) => corner.fromArray(surface.positions, face * 9 + index * 3));
    volume += a.dot(b.cross(c)) / 6;
    const keys = [0, 1, 2].map((corner) => at(face, corner));
    [[0, 1], [1, 2], [2, 0]].forEach(([from, to]) => {
      if (keys[from] === keys[to]) return;
      const [low, high, way] = keys[from] < keys[to] ? [keys[from], keys[to], 1] : [keys[to], keys[from], -1];
      const key = `${surface.bodies[face]}|${low}|${high}`;
      uses.set(key, (uses.get(key) ?? 0) + way);
    });
  });
  return { volume, openEdges: [...uses.values()].filter(Boolean).length };
}
