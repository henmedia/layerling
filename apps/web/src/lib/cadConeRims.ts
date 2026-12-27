import type { OcctKernel, ShapeHandle, Vec3 } from "occt-wasm";
import { isKernelMemoryFault } from "@/lib/kernelFault";

/**
 * The kernel refuses every chamfer, whatever its size, on a round rim between a flat face and a cone where the rim is one
 * whole circle that runs round against the cone's own direction (occt-wasm 5.26.0; a fillet there works, as do half
 * circles, and rims on a cylinder). Bodies built here never have such a rim. One read from a STEP file does: there a cone
 * always widens along its axis, so one that narrows comes back turned round while its circles stay, and other programs
 * write a circle whichever way round they like.
 *
 * A circle turned round is the same circle. The kernel has no call for that, so it is done in the body's BREP text: such
 * an edge gets its circle, and its curves in the two faces, the other way round, and the outlines take it reversed. No
 * face, corner or edge is added, moved or numbered anew, so an edge is found in the turned body by its number.
 */

const TURN = 2 * Math.PI;

/** Reads the numbers of the curve and surface tables one after the other. Throws at whatever it does not know. */
class TableReader {
  private readonly tokens: string[];
  private at = 0;
  constructor(text: string) {
    this.tokens = text.split(/\s+/).filter(Boolean);
  }
  number() {
    const value = Number(this.tokens[this.at]);
    if (this.at >= this.tokens.length || !Number.isFinite(value)) throw new Error("not a number in a BREP table");
    this.at += 1;
    return value;
  }
  numbers(count: number) {
    return Array.from({ length: count }, () => this.number());
  }
  /** The entries of the table that starts here under its name. */
  table<T>(name: string, entry: () => T): T[] {
    if (this.tokens[this.at] !== name) throw new Error(`no ${name} table`);
    this.at += 1;
    return Array.from({ length: this.number() }, entry);
  }
  skipTo(name: string) {
    this.at = this.tokens.indexOf(name, this.at);
    if (this.at < 0) throw new Error(`no ${name} table`);
  }
  /** A curve in the plane (2 dimensions) or in space (3): its kind, and the numbers of a line or a circle; of one trimmed, what it is trimmed from. */
  curve = (dimensions: 2 | 3): { kind: number; values: number[] } => {
    const kind = this.number();
    // A line: a point and a direction. The conics: a centre and their axes, then one radius or two.
    const frame = dimensions === 2 ? 6 : 12;
    const plain = [0, 2 * dimensions, frame + 1, frame + 2, frame + 1, frame + 2][kind];
    if (kind >= 1 && plain !== undefined) return { kind, values: this.numbers(plain) };
    if (kind === 6) {
      const [rational, degree] = this.numbers(2);
      this.numbers((degree + 1) * (dimensions + (rational ? 1 : 0)));
    } else if (kind === 7) {
      const [rational, , , poles, knots] = this.numbers(5);
      this.numbers(poles * (dimensions + (rational ? 1 : 0)) + knots * 2);
    } else if (kind === 8) {
      this.numbers(2);
      return this.curve(dimensions);
    } else if (kind === 9) {
      this.numbers(dimensions === 2 ? 1 : 4);
      this.curve(dimensions);
    } else {
      throw new Error(`curve of kind ${kind}`);
    }
    return { kind, values: [] };
  };
  /** The kind of a surface; of one cut to a rectangle, what it is cut from. */
  surface = (): number => {
    const kind = this.number();
    const plain = [0, 12, 13, 14, 13, 14][kind];
    if (kind >= 1 && plain !== undefined) {
      this.numbers(plain);
    } else if (kind === 6 || kind === 7) {
      this.numbers(kind === 6 ? 3 : 6);
      this.curve(3);
    } else if (kind === 8) {
      const [uRational, vRational, uDegree, vDegree] = this.numbers(4);
      this.numbers((uDegree + 1) * (vDegree + 1) * (uRational || vRational ? 4 : 3));
    } else if (kind === 9) {
      const [uRational, vRational, , , , , uPoles, vPoles, uKnots, vKnots] = this.numbers(10);
      this.numbers(uPoles * vPoles * (uRational || vRational ? 4 : 3) + (uKnots + vKnots) * 2);
    } else if (kind === 10) {
      this.numbers(4);
      return this.surface();
    } else if (kind === 11) {
      this.numbers(1);
      this.surface();
    } else {
      throw new Error(`surface of kind ${kind}`);
    }
    return kind;
  };
}

const PLANE = 1;
const CONE = 3;
const LINE = 1;
const CIRCLE = 2;

/** A curve in a face run through from its end: at 2π - t what it was at t. Null for one that is neither a line nor a circle. */
function turnedInFace({ kind, values }: { kind: number; values: number[] }): string | null {
  if (kind === LINE) {
    const [x, y, dx, dy] = values;
    return `1 ${x + TURN * dx} ${y + TURN * dy} ${-dx} ${-dy} `;
  }
  if (kind !== CIRCLE) return null;
  const [cx, cy, xx, xy, yx, yy, radius] = values;
  return `2 ${cx} ${cy} ${xx} ${xy} ${-yx} ${-yy} ${radius}`;
}

/**
 * The BREP text of a body with every whole circle between a flat face and a cone running round the cone's way, or null
 * where they all do or the text is not of a kind known here.
 */
export function brepWithConeRimsTurned(text: string): string | null {
  const shapesAt = /^TShapes (\d+)\s*$/m.exec(text);
  const tablesAt = /^Curve2ds \d+\s*$/m.exec(text);
  if (!shapesAt || !tablesAt || !text.startsWith("CASCADE Topology V", text.search(/\S/))) return null;
  const tables = text.slice(tablesAt.index, shapesAt.index);
  let inFaces: { kind: number; values: number[] }[];
  let inSpace: { kind: number; values: number[] }[];
  let surfaces: number[];
  try {
    const reader = new TableReader(tables);
    inFaces = reader.table("Curve2ds", () => reader.curve(2));
    inSpace = reader.table("Curves", () => reader.curve(3));
    reader.skipTo("Surfaces");
    surfaces = reader.table("Surfaces", reader.surface);
  } catch {
    return null;
  }

  const lines = text.slice(shapesAt.index).split("\n");
  const newInFaces: string[] = [];
  const newInSpace: string[] = [];
  const turned = new Set<string>();
  // The shapes are written from the last to the first, and each is named by its number.
  let number = Number(shapesAt[1]) + 1;
  for (let at = 1; at < lines.length; at += 1) {
    const kind = lines[at].trim();
    if (!/^(Ve|Ed|Wi|Fa|Sh|So|CS|Co)$/.test(kind)) continue;
    number -= 1;
    if (kind !== "Ed") continue;
    // After the edge's tolerance, a line for each thing known of it, up to a 0: 1 its curve, 2 its curve in a face.
    const found: { at: number; fields: number[] }[] = [];
    let plain = true;
    for (let line = at + 2; line < lines.length && lines[line].trim() !== "0"; line += 1) {
      const fields = lines[line].trim().split(/\s+/);
      if (fields[0] === "1" || fields[0] === "2") found.push({ at: line, fields: fields.map(Number) });
      // Its continuity across two faces does not ask which way it runs. A seam or a mesh does: left alone.
      else if (fields[0] !== "4") plain = false;
    }
    const space = found.filter(({ fields }) => fields[0] === 1 && fields.length === 5);
    const faces = found.filter(({ fields }) => fields[0] === 2 && fields.length === 6);
    // Its curve in a flat face is often left out: the kernel works that one out from the face.
    if (!plain || space.length !== 1 || faces.length < 1 || faces.length > 2 || found.length !== 1 + faces.length) continue;
    const [, curveId, , first, last] = space[0].fields;
    const circle = inSpace[curveId - 1];
    if (circle?.kind !== CIRCLE || !(Math.abs(last - first - TURN) < 1e-6)) continue;
    const kindOf = (face: { fields: number[] }) => surfaces[face.fields[2] - 1];
    const cone = faces.find((face) => kindOf(face) === CONE);
    if (!cone || !faces.every((face) => face === cone || kindOf(face) === PLANE)) continue;
    const onCone = inFaces[cone.fields[1] - 1];
    if (onCone?.kind !== LINE || !(onCone.values[2] < -0.5) || Math.abs(onCone.values[3]) > 1e-6) continue;
    const curves = faces.map((face) => inFaces[face.fields[1] - 1]).map((curve) => curve && turnedInFace(curve));
    if (curves.some((curve) => !curve)) continue;
    const range = `${TURN - last} ${TURN - first}`;
    faces.forEach((face, index) => {
      newInFaces.push(curves[index]!);
      lines[face.at] = `2  ${inFaces.length + newInFaces.length} ${face.fields[2]} ${face.fields[3]} ${range}`;
    });
    const v = circle.values;
    newInSpace.push(`2 ${[...v.slice(0, 3), -v[3], -v[4], -v[5], ...v.slice(6, 9), -v[9], -v[10], -v[11], v[12]].join(" ")}`);
    lines[space[0].at] = `1  ${inSpace.length + newInSpace.length} ${space[0].fields[2]} ${range}`;
    turned.add(String(number));
  }
  if (turned.size === 0) return null;

  // The outlines take a turned circle the other way round: "+12 0 -10 0 *", the number of a shape and its place.
  let wires = false;
  for (let at = 1; at < lines.length; at += 1) {
    const line = lines[at].trim();
    if (/^(Ve|Ed|Wi|Fa|Sh|So|CS|Co)$/.test(line)) wires = line === "Wi";
    else if (wires && /^[+-]\d/.test(line)) lines[at] = lines[at].replace(/([+-])(\d+)(?= \d)/g, (whole, sign: string, id: string) => (turned.has(id) ? `${sign === "+" ? "-" : "+"}${id}` : whole));
  }
  const withMore = (all: string, name: string, more: string[], next: string) => all
    .replace(new RegExp(`^${name} (\\d+)`, "m"), (_, count: string) => `${name} ${Number(count) + more.length}`)
    .replace(new RegExp(`^${next} \\d+`, "m"), (head) => `${more.join("\n")}\n${head}`);
  const longer = withMore(withMore(tables, "Curve2ds", newInFaces, "Curves"), "Curves", newInSpace, "Polygon3D");
  return text.slice(0, tablesAt.index) + longer + lines.join("\n");
}

function letGo(cad: OcctKernel, handle: ShapeHandle) {
  try {
    cad.release(handle);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
}

/** Whether the edge is one whole circle between a flat face and a cone that runs against the cone's own direction. */
function runsAgainstCone(cad: OcctKernel, edge: ShapeHandle, faces: ShapeHandle[]): boolean {
  if (faces.length !== 2 || !faces.some((face) => cad.surfaceType(face) === "plane")) return false;
  const cone = faces.find((face) => cad.surfaceType(face) === "cone");
  const surface = cone === undefined ? null : cad.surfaceData(cone);
  if (surface?.kind !== "cone") return false;
  const { first, last } = cad.curveParameters(edge);
  const [from, to] = [cad.curvePointAtParam(edge, first), cad.curvePointAtParam(edge, first + (last - first) / 8)];
  const { location, axis } = surface;
  const [a, b] = [from, to].map((point): Vec3 => ({ x: point.x - location.x, y: point.y - location.y, z: point.z - location.z }));
  const round = axis.x * (a.y * b.z - a.z * b.y) + axis.y * (a.z * b.x - a.x * b.z) + axis.z * (a.x * b.y - a.y * b.x);
  return surface.isDirect ? round < 0 : round > 0;
}

/** Whether one of these edges, by their place among the body's edges, is a rim the kernel refuses to chamfer (see above). */
export function hasRimAgainstCone(cad: OcctKernel, body: ShapeHandle, edges: readonly ShapeHandle[], picked: readonly number[]): boolean {
  const circles = picked.filter((place) => edges[place] !== undefined && cad.curveType(edges[place]) === "circle" && cad.curveIsClosed(edges[place]));
  if (circles.length === 0) return false;
  const around = cad.ancestorsIndexed(body, "edge", "face");
  const faces = cad.getSubShapes(body, "face");
  try {
    return circles.some((place) => runsAgainstCone(cad, edges[place], Array.from(around.values.subarray(around.offsets[place], around.offsets[place + 1]), (face) => faces[face])));
  } finally {
    for (const face of faces) letGo(cad, face);
  }
}

/**
 * The same body with its rims turned to run round their cones' way: the same faces and edges in the same order. Null where
 * there is none to turn or it does not come back as the same body.
 */
export function withConeRimsTurned(cad: OcctKernel, body: ShapeHandle): ShapeHandle | null {
  // A bare copy: a body that was meshed carries its triangles along, and their lines know which way an edge runs.
  const copy = cad.copy(body);
  let text: string | null;
  try {
    text = brepWithConeRimsTurned(cad.toBREP(copy));
  } finally {
    letGo(cad, copy);
  }
  if (text === null) return null;
  const turned = cad.fromBREP(text);
  const volume = cad.getVolume(body);
  const same = cad.isValid(turned)
    && (["solid", "face", "edge", "vertex"] as const).every((kind) => cad.subShapeCount(turned, kind) === cad.subShapeCount(body, kind))
    && Math.abs(cad.getVolume(turned) - volume) <= Math.abs(volume) * 1e-6;
  if (same) return turned;
  letGo(cad, turned);
  return null;
}
