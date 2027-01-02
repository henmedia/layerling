import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import { LIGHT_LETTER_LIMITS, lightOutlineMeasure, normalizeLightLettersSettings, type LightLettersSettings, type LightOutline, type LightRing } from "@/lib/lightLetters";
import { footRing, footWay, lightFeet, lightStands, type LightStand } from "@/lib/lightLettersStand";
import { letterPath, lineLength, simplifiedLine } from "@/lib/lightLettersPath";
import { isClosedLine, placesAlong, strokeLines, tubeWay, type TubeWay } from "@/lib/lightLettersTube";
import { capHeightOf, straightTextShapes, textGlyphCharacters } from "@/lib/textGeometry";
import { textFont } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The plan of a glowing sign, worked out seen from above by the 2D kernel: where the walls, the covers, the openings and
 * the holes lie. Every part is a stack of straight layers - an outline pulled up from one level to another, added or cut
 * away -, so the CAD kernel can build each as an exact body and the window can draw the very same outlines.
 *
 * x runs along the line, z down it: the tops of the letters are towards -z. Levels are measured from the back of the sign,
 * which lies on 0, the light coming out at the top.
 */

/** The outline of one or more letters pulled up from `from` to `to`, added to a body or cut out of it. */
export type LightLayer = {
  op: "add" | "cut";
  rings: LightRing[];
  from: number;
  to: number;
  /** An outline of x and level pulled along z instead: what a socket is made of. */
  turned?: true;
};
/** What a part is: a letter's housing, a channel for a tube, a cover, the front in one piece with the wall (`wall` and `face`), a loose back, or a socket it stands in. */
export type LightPartRole = "housing" | "channel" | "cover" | "wall" | "face" | "back" | "stand";
export type LightPart = {
  role: LightPartRole;
  /** The letter or letters it belongs to, as typed; empty for one that holds the whole sign or comes from a drawing. */
  label: string;
  /** The letter's place among the letters; -1 for a part of the whole sign. */
  letter: number;
  layers: LightLayer[];
  /** How high the part is put together, in mm. */
  bottom: number;
  top: number;
  box: LightBox;
};
export type LightBox = { minX: number; minZ: number; maxX: number; maxZ: number };

export type LightLetterPlan = {
  label: string;
  line: number;
  /** Whether the strip goes everywhere in the letter, only in some of its strokes, or nowhere. */
  fit: "all" | "some" | "none";
  /** The height of a capital, or of the outline, from which on the strip goes everywhere, in mm; null when no size does. */
  fitHeight: number | null;
  /** The letter is too thin for any room inside: it is printed solid and stays dark. */
  solid: boolean;
};

/** What the window draws, in mm. */
export type LightPicture = {
  letters: LightRing[];
  room: LightRing[];
  narrow: LightRing[];
  /** Openings through the walls, holes in the back, and the bar, the plate or the bridges that join the letters. */
  openings: LightRing[];
  holes: LightRing[];
  base: LightRing[];
  /** The way of the strip, as open or closed lines. */
  strip: LightRing[];
  /** The pieces of an LED tube in its channels, as lines along their middle, and where it would kink or finds no room. */
  tubes: LightRing[];
  tight: LightRing[];
  /** The sockets and the feet in them, seen from the front, and each socket seen from above. */
  sockets: LightRing[];
  stands: LightStand[];
  /** What can be put elsewhere, where it is now. */
  handles: { kind: "cable" | "mount"; letter: number; x: number; z: number }[];
  /** The box of every letter, which a chosen place is a share of. */
  boxes: LightBox[];
};

export type LightLettersProblem = "empty" | "lines" | "solid" | "shallow" | "large" | "proud" | "bar";

export type LightLettersPlan = {
  problem: LightLettersProblem | null;
  /** For a housing that is too shallow: the least depth that works, in mm; for a tube that stands out too far, the most it can; for a bar thicker than a channel is deep, that depth. */
  leastDepth: number;
  letters: LightLetterPlan[];
  parts: LightPart[];
  picture: LightPicture;
  box: LightBox;
  /** The strip or the tube a sign takes, end to end, in mm. */
  stripLength: number;
  /** The pieces of tube to cut, letter by letter, in mm, and the letters with a stretch too short for one. */
  tubes: { letter: number; label: string; length: number }[];
  withoutTube: string[];
  /** From the top of the strip to the cover, in mm. */
  lightRoom: number;
  /** Where the wall is too thin for a cover in it to lie on a ledge: the thinnest wall that has one, in mm. */
  ledgeWall: number | null;
  /** Letters without room for the hole they hang on, or for the hole of the cable. */
  withoutMount: string[];
  withoutCable: string[];
  /** Letters from which no opening leads to the next one. */
  withoutThrough: string[];
  /** Letters no cable gets from into their socket, and sockets without room for a screw. */
  withoutFootWay: string[];
  /** Letters that stand too close to the next one for a foot of their own: they only rest on the sockets. */
  withoutFoot: string[];
  standsWithoutScrews: number;
};

/** How thick the lip under a cover is, in mm: three lines of a 0.4 mm nozzle. */
export const LIGHT_LIP_WALL = 1.2;
/** The most and the least a lip reaches into the housing, in mm. */
const LIP_MOST = 4;
const LIP_LEAST = 1.5;
/** A rib on the cover: a half round with this radius, and how much of the lip's end it leaves free, so the cover finds its way in. */
const RIB_RADIUS = 0.8;
const RIB_LEAD = 1;
/** Ribs stand about this far apart along the lip, and stay this far away from its corners, in mm. */
const RIB_SPACING = 40;
/** The most ribs one outline gets. */
const MOST_RIBS = 200;
const RIB_CORNER = 2.5;
/** What a printer cannot print on its own: walls and gaps narrower than this are left out, in mm. */
const THIN = 0.8;
/** A letter's outline is this far from a true curve at most, in mm (for a sign up to 100 mm high; larger ones in proportion). */
const CURVE_TOLERANCE = 0.005;
/** Round corners are drawn with this many sides a turn; the CAD kernel makes true arcs of them again. */
const ROUND_SIDES = 96;
/** Letters closer than this grow together, in mm. */
const JOINED_GAP = 0.4;
/** Letters that become channels are one only where their strokes run into each other: the channels lie further apart than they do. */
const TOUCHING = 0.02;
/** A corner's tip lies this many strip radiuses from where the strip can go; a stroke that goes on further is too narrow for it. */
const CORNER_REACH = 3.4;
/** The room between the strip and a rail beside it, and how thick the rail is, in mm. */
const RAIL_GAP = 0.3;
const RAIL_WALL = 1.2;
/** What stands or is sunk in the floor stays this far away from the walls, in mm. */
const WALL_CLEAR = 0.5;
/** One row of a strip lights a stroke this many times as wide as its LEDs are away from the cover. */
const ROW_REACH = 1.5;
/** A place takes rows round it, and not one through its middle, once it is this much wider than one row lights (half of it). */
const ROW_WIDE = 0.7;
/** More rows inside one another than this are drawn by no sign one can print. */
const MOST_ROWS = 60;
const MARK_DEPTH = 0.4;
/** A cover in the wall lies on a ledge at least this wide, about one line of a 0.4 mm nozzle, in mm. */
const LEDGE_LEAST = 0.4;
/** A line of letters stands at least this many capital heights below the one above it. */
const LINE_LEADING = 1.5;
/** The most letters, or pieces of a drawing, a sign is built with. */
export const MAX_LIGHT_LETTER_PIECES = 100;

type Point = { x: number; z: number };
type Keep = <T extends { delete(): void }>(made: T) => T;
type Letter = { label: string; line: number; region: CrossSection; /** What a channel of it follows. */ lines?: LightRing[] };

export const ringArea = (ring: LightRing) => ring.reduce((sum, [x, z], index) => {
  const [nextX, nextZ] = ring[(index + 1) % ring.length];
  return sum + x * nextZ - nextX * z;
}, 0) / 2;

const boxOf = (rings: readonly LightRing[]): LightBox => {
  const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const ring of rings) {
    for (const [x, z] of ring) {
      if (x < box.minX) box.minX = x;
      if (x > box.maxX) box.maxX = x;
      if (z < box.minZ) box.minZ = z;
      if (z > box.maxZ) box.maxZ = z;
    }
  }
  return box;
};

/** Whether a point lies inside an outline: outer lines and holes alike, by how often a line to the right crosses them. */
export function insideRings(rings: readonly LightRing[], x: number, z: number): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
      const [ax, az] = ring[index];
      const [bx, bz] = ring[before];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
  }
  return inside;
}

/** Where a level line at `z` crosses an outline, from left to right. */
function crossingsAt(rings: readonly LightRing[], z: number): number[] {
  const crossings: number[] = [];
  for (const ring of rings) {
    for (let index = 0, before = ring.length - 1; index < ring.length; before = index, index += 1) {
      const [ax, az] = ring[index];
      const [bx, bz] = ring[before];
      if ((az > z) !== (bz > z)) crossings.push(((bx - ax) * (z - az)) / (bz - az) + ax);
    }
  }
  return crossings.sort((a, b) => a - b);
}

/** The point of an outline nearest to another point. */
function nearestOn(rings: readonly LightRing[], from: Point): Point & { distance: number } {
  let best = { x: from.x, z: from.z, distance: Infinity };
  for (const ring of rings) {
    for (let index = 0; index < ring.length; index += 1) {
      const [ax, az] = ring[index];
      const [bx, bz] = ring[(index + 1) % ring.length];
      const dx = bx - ax;
      const dz = bz - az;
      const length = dx * dx + dz * dz;
      const along = length > 0 ? Math.min(1, Math.max(0, ((from.x - ax) * dx + (from.z - az) * dz) / length)) : 0;
      const x = ax + along * dx;
      const z = az + along * dz;
      const distance = Math.hypot(x - from.x, z - from.z);
      if (distance < best.distance) best = { x, z, distance };
    }
  }
  return best;
}

function circleRing(x: number, z: number, radius: number, sides = 48): LightRing {
  return Array.from({ length: sides }, (_, index) => {
    const angle = (index / sides) * 2 * Math.PI;
    return [x + radius * Math.cos(angle), z + radius * Math.sin(angle)];
  });
}

/** A strip `width` wide from `a` to `b`, as an outline. */
function stripRing(a: Point, b: Point, width: number): LightRing {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const nx = (-(b.z - a.z) / length) * (width / 2);
  const nz = ((b.x - a.x) / length) * (width / 2);
  const ring: LightRing = [[a.x - nx, a.z - nz], [b.x - nx, b.z - nz], [b.x + nx, b.z + nz], [a.x + nx, a.z + nz]];
  return ringArea(ring) < 0 ? ring.reverse() : ring;
}

/** What the plan needs of the 2D kernel, every outline it makes kept to be freed at the end. */
function sectionTools(runtime: ManifoldToplevel, keep: Keep) {
  // The kernel takes no empty list: nothing is an outline without an extent.
  const empty = () => keep(new runtime.CrossSection([[[0, 0], [0, 0], [0, 0]]], "Positive"));
  const from = (rings: readonly LightRing[], rule: "EvenOdd" | "NonZero" | "Positive" = "Positive") => (rings.length ? keep(new runtime.CrossSection(rings.map((ring) => [...ring]) as [number, number][][], rule)) : empty());
  const union = (sections: readonly CrossSection[]) => (sections.length === 0 ? empty() : sections.length === 1 ? sections[0] : keep(runtime.CrossSection.union([...sections])));
  /** Moved out (or in, below 0) by a distance; corners round, so a wall is as thick there as everywhere else. */
  const grown = (section: CrossSection, by: number) => (Math.abs(by) < 1e-9 ? section : keep(section.offset(by, "Round", 2, ROUND_SIDES)));
  const mitred = (section: CrossSection, by: number) => keep(section.offset(by, "Miter", 4));
  /** Without what is thinner than `width`; what is left keeps its corners. */
  const opened = (section: CrossSection, width: number) => mitred(mitred(section, -width / 2), width / 2);
  const minus = (a: CrossSection, b: CrossSection) => keep(a.subtract(b));
  const common = (a: CrossSection, b: CrossSection) => keep(a.intersect(b));
  const tidy = (section: CrossSection, by = 0.002) => keep(section.simplify(by));
  const pieces = (section: CrossSection) => section.decompose().map(keep);
  const moved = (section: CrossSection, x: number, z: number) => keep(section.translate([x, z]));
  const hull = (section: CrossSection) => keep(section.hull());
  const rings = (section: CrossSection) => section.toPolygons() as LightRing[];
  return { from, empty, union, hull, grown, mitred, opened, minus, common, tidy, pieces, moved, rings };
}
type Tools = ReturnType<typeof sectionTools>;

/** How many straight pieces a curve of a letter is drawn with, so it stays within CURVE_TOLERANCE of the true one. */
function curvePieces(height: number) {
  return Math.min(64, Math.max(8, Math.ceil(Math.sqrt((0.16 * Math.min(height, 100)) / CURVE_TOLERANCE))));
}

/**
 * Letters that touch as one, as in a script face or in Arabic. Where the font does not tell which outline belongs to which
 * letter (`loose`), a small piece - a dot over an Arabic letter - goes to the letter nearest to it. In reading order: from
 * the right in a line that starts with Hebrew or Arabic.
 */
function grownTogether(tools: Tools, letters: Letter[], loose: boolean, capital = Infinity, fromRight = false, gap = JOINED_GAP): Letter[] {
  const boxes = letters.map(({ region }) => region.bounds());
  const wide = letters.map(({ region }) => tools.grown(region, gap / 2));
  const group = letters.map((_, index) => index);
  const find = (index: number): number => (group[index] === index ? index : (group[index] = find(group[index])));
  for (let a = 0; a < letters.length; a += 1) {
    for (let b = a + 1; b < letters.length; b += 1) {
      if (find(a) === find(b)) continue;
      if ([0, 1].some((axis) => boxes[a].max[axis] + gap < boxes[b].min[axis] || boxes[b].max[axis] + gap < boxes[a].min[axis])) continue;
      if (tools.common(wide[a], wide[b]).area() > 1e-6) group[find(b)] = find(a);
    }
  }
  const merge = () => letters.map((_, root) => root).filter((root) => find(root) === root).map((root) => {
    const members = letters.filter((_, index) => find(index) === root);
    return {
      label: members.map(({ label }) => label).join(""),
      line: letters[root].line,
      region: members.length === 1 ? members[0].region : tools.union(members.map(({ region }) => region)),
      ...(letters[root].lines ? { lines: members.flatMap(({ lines }) => lines ?? []) } : {}),
    };
  });
  let merged = merge();
  if (loose && merged.length > 1) {
    const largest = Math.max(...merged.map(({ region }) => region.area()));
    // A thin upright letter - an l, an alef - has little area too, but no dot is half as high as a capital.
    const isBase = ({ region }: Letter) => region.area() >= 0.2 * largest || region.bounds().max[1] - region.bounds().min[1] >= 0.5 * capital;
    const bases = merged.filter(isBase);
    const outlines = bases.map(({ region }) => tools.rings(tools.tidy(region, 0.05)));
    const parts = bases.map(({ region }) => [region]);
    for (const small of merged.filter((letter) => !isBase(letter))) {
      const { min, max } = small.region.bounds();
      const middle = { x: (min[0] + max[0]) / 2, z: (min[1] + max[1]) / 2 };
      const distances = outlines.map((rings) => nearestOn(rings, middle).distance);
      parts[distances.indexOf(Math.min(...distances))].push(small.region);
    }
    merged = bases.map((base, index) => ({ ...base, region: parts[index].length === 1 ? base.region : tools.union(parts[index]) }));
  }
  const place = new Map(merged.map((letter) => [letter, fromRight ? -letter.region.bounds().max[0] : letter.region.bounds().min[0]]));
  return merged.sort((a, b) => place.get(a)! - place.get(b)!);
}

/** Whether a line is read from the right: its first letter with a direction is a Hebrew or an Arabic one. */
const readsFromRight = (line: string) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/.test(/\p{L}/u.exec(line)?.[0] ?? "");

/** One sampled glyph of a line of text, already extracted from the page's loaded font so a worker needs no fonts. */
export type LightTextGlyph = {
  key: number;
  label: string;
  rings: LightRing[];
};

/** One non-empty line of text as sampled glyph outlines, ready for the 2D kernel. */
export type LightTextLine = {
  loose: boolean;
  fromRight: boolean;
  glyphs: LightTextGlyph[];
};

/**
 * Extracts the sampled glyph outlines of a text sign from the currently loaded fonts (built-in, CJK, Arabic, Hebrew and
 * custom fonts alike), so the Manifold 2D plan can run off the main thread without loading fonts in the worker.
 */
export function extractLightTextLines(input: LightLettersSettings): LightTextLine[] {
  const settings = normalizeLightLettersSettings(input);
  if (settings.source !== "text") return [];
  const size = 100;
  const scale = settings.height / capHeightOf(textFont(settings.font), size);
  // A channel tries its letters out larger from the same outlines, so these are as fine at every height.
  const divisions = settings.font === "Stencil" ? 1 : curvePieces(settings.form === "channel" ? 100 : settings.height);
  const extracted: LightTextLine[] = [];
  settings.text.split("\n").filter((line) => line.trim()).forEach((line) => {
    const shape = { text: line, font: settings.font, textSpacing: settings.spacing, textKerning: true };
    const glyphs = straightTextShapes(shape, size);
    const characters = textGlyphCharacters(shape as WorkplaneShape);
    const known = characters && characters.length === glyphs.length ? characters : null;
    const lineGlyphs: LightTextGlyph[] = [];
    glyphs.forEach((glyph, index) => {
      const sampled = glyph.extractPoints(divisions);
      const rings = [sampled.shape, ...sampled.holes].map((ring) => ring.map((point): [number, number] => [point.x * scale, -point.y * scale])).filter((ring) => ring.length >= 3);
      if (!rings.length) return;
      lineGlyphs.push({ key: known ? known[index].index : index, label: known ? known[index].char : "", rings });
    });
    extracted.push({ loose: !known, fromRight: readsFromRight(line), glyphs: lineGlyphs });
  });
  return extracted;
}

/** The letters of a text as outlines, each with its accents and dots, those that touch as one; in reading order, line by line. */
function textLetters(tools: Tools, settings: LightLettersSettings, preExtracted?: readonly LightTextLine[] | null): Letter[] {
  const sourceLines = preExtracted ?? extractLightTextLines(settings);
  const lines: { letters: Letter[]; box: LightBox }[] = [];
  sourceLines.forEach(({ loose, fromRight, glyphs }, lineIndex) => {
    const byCharacter = new Map<number, { label: string; regions: CrossSection[] }>();
    glyphs.forEach(({ key, label, rings }) => {
      const region = tools.from(rings, "EvenOdd");
      if (region.isEmpty()) return;
      const entry = byCharacter.get(key);
      if (entry) entry.regions.push(region);
      else byCharacter.set(key, { label, regions: [region] });
    });
    const letters = grownTogether(tools, [...byCharacter.values()].map(({ label, regions }) => ({ label, line: lineIndex, region: tools.union(regions) })), loose, settings.height, fromRight, settings.form === "channel" ? TOUCHING : JOINED_GAP);
    if (!letters.length) return;
    lines.push({ letters: letters.map((letter) => ({ ...letter, line: lines.length })), box: boxOf(letters.flatMap((letter) => tools.rings(letter.region))) });
  });
  if (!lines.length) return [];
  // The lines under each other, further apart where an accent or a tail would run into the line beside it.
  const widest = Math.max(...lines.map(({ box }) => box.maxX - box.minX));
  let baseline = 0;
  return lines.flatMap(({ letters, box }, index) => {
    if (index > 0) baseline += Math.max(LINE_LEADING * settings.height, lines[index - 1].box.maxZ - box.minZ + Math.max(6, 0.1 * settings.height));
    const width = box.maxX - box.minX;
    const left = settings.align === "left" ? -widest / 2 : settings.align === "right" ? widest / 2 - width : -width / 2;
    return letters.map((letter) => ({ ...letter, region: tools.tidy(tools.moved(letter.region, left - box.minX, baseline)) }));
  });
}

/** The pieces of a drawing, as letters without a name: a heart is one, a logo of three loose pieces is three. */
function outlineLetters(tools: Tools, settings: LightLettersSettings, outline: LightOutline): Letter[] {
  if (!outline.rings.length) return [];
  const scale = settings.height / lightOutlineMeasure(outline, settings.form);
  // Its lines run one way round and its holes the other: what is drawn over something else is solid, and drawn twice too.
  const region = tools.tidy(tools.from(outline.rings.map((ring) => ring.map(([x, z]): [number, number] => [x * scale, z * scale])), "NonZero"));
  const speck = THIN * THIN;
  const pieces = tools.pieces(region).filter((piece) => piece.area() > speck);
  return grownTogether(tools, pieces.map((piece) => ({ label: "", line: 0, region: piece })), false);
}

/** The line of a channel as an area so thin that it is nothing but the line: grown, it is as wide as is wanted all along, its ends and corners round. */
const HAIR = 0.01;
function hairline(tools: Tools, lines: readonly LightRing[]): CrossSection {
  return tools.from(lines.flatMap((line) => line.slice(1).map((to, index) => stripRing({ x: line[index][0], z: line[index][1] }, { x: to[0], z: to[1] }, 2 * HAIR))), "NonZero");
}

/** Half a channel for a tube from wall to wall: half the tube and its play. */
const halfChannel = (settings: LightLettersSettings) => settings.tube / 2 + settings.clearance;
const tubeOf = (settings: LightLettersSettings) => ({ width: settings.tube, bend: settings.bend, corners: settings.corners, endRoom: settings.endRoom, cutStep: settings.cutStep });

/**
 * Everything within `radius` of these lines. A closed line that does not cross itself is the area it goes round, made larger
 * and smaller: a hundred times quicker than a hair along all of it made that much wider.
 */
function alongLines(tools: Tools, lines: readonly LightRing[], radius: number): CrossSection {
  const bands: CrossSection[] = [];
  const others = lines.filter((line) => {
    if (!isClosedLine(line)) return true;
    const area = tools.from([line.slice(0, -1)], "NonZero");
    // What a line that crosses itself goes round counts twice or against itself in the sum.
    if (area.numContour() !== 1 || Math.abs(area.area() - Math.abs(ringArea(line.slice(0, -1)))) > 1e-4 * area.area()) return true;
    bands.push(tools.minus(tools.grown(area, radius), tools.grown(area, -radius)));
    return false;
  });
  if (others.length) bands.push(tools.grown(hairline(tools, others), radius - HAIR));
  return bands.length === 1 ? bands[0] : tools.union(bands);
}

/** A channel along these lines, seen from above. */
function channelAlong(tools: Tools, settings: LightLettersSettings, lines: readonly LightRing[]): CrossSection {
  // A slot between two walls that no printer leaves open is closed.
  return tools.tidy(tools.grown(alongLines(tools, lines, halfChannel(settings) + settings.wall + THIN / 2), -THIN / 2));
}

/** Letters, or the lines of a drawing, as channels: what each follows, and its outside. Channels that touch are one. */
function channelLetters(tools: Tools, settings: LightLettersSettings, outline: LightOutline | null, textLines: readonly LightTextLine[] | null): Letter[] {
  const tube = tubeOf(settings);
  const made = (label: string, line: number, lines: LightRing[]): Letter => ({ label, line, lines, region: channelAlong(tools, settings, tubeWay(lines, tube).lines) });
  let letters: Letter[];
  // A drawing of lines alone has no strokes with a middle of their own: the lines are it.
  if (settings.source === "outline" && outline?.lines && (settings.way === "outline" || !outline.rings.length)) {
    const scale = settings.height / lightOutlineMeasure(outline, "channel");
    letters = outline.lines.map((line) => made("", 0, [line.map(([x, z]): [number, number] => [x * scale, z * scale])]));
  } else {
    const shapes = settings.source === "outline" ? (outline ? outlineLetters(tools, settings, outline) : []) : textLetters(tools, settings, textLines);
    if (shapes.length > MAX_LIGHT_LETTER_PIECES) return shapes;
    letters = shapes.map(({ label, line, region }) => made(label, line, settings.way === "outline"
      ? tools.rings(region).map((ring): LightRing => [...ring, ring[0]])
      : tools.pieces(region).flatMap((piece) => strokeLines(tools.rings(tools.tidy(piece, 0.01))))));
  }
  if (letters.length > MAX_LIGHT_LETTER_PIECES) return letters;
  const lines = [...new Set(letters.map(({ line }) => line))];
  return lines.flatMap((line) => {
    const row = letters.filter((letter) => letter.line === line);
    const fromRight = row.length > 1 && settings.source === "text" && row[0].region.bounds().min[0] > row[row.length - 1].region.bounds().min[0];
    const together = grownTogether(tools, row, false, Infinity, fromRight);
    // Laid anew where several are one: where two lines cross only one of them runs through.
    return together.length === row.length ? together : together.map((letter) => made(letter.label, letter.line, letter.lines!));
  });
}

/** Whether a tube goes everywhere in a letter without a kink, and from which size on it does. */
function tubeFit(settings: LightLettersSettings, lines: readonly LightRing[], way: TubeWay): Pick<LightLetterPlan, "fit" | "fitHeight"> {
  const { height } = settings;
  if (!way.tight.length && !way.crowded.length) return { fit: "all", fitHeight: height };
  const fits = (scale: number) => {
    const larger = tubeWay(lines.map((line) => line.map(([x, z]): [number, number] => [x * scale, z * scale])), tubeOf(settings));
    return !larger.tight.length && !larger.crowded.length;
  };
  const fit = way.pieces.length ? "some" : "none";
  const most = LIGHT_LETTER_LIMITS.height.max;
  let low = height;
  let high = height;
  while (high < most && !fits(high / height)) {
    low = high;
    high = Math.min(most, high * 1.5);
  }
  if (!fits(high / height)) return { fit, fitHeight: null };
  while (high / low > 1.03 && high - low > 1) {
    const middle = Math.sqrt(low * high);
    if (fits(middle / height)) high = middle;
    else low = middle;
  }
  // A little more than the least: a letter of that height has curves of its own, not quite these ones made larger.
  const named = Math.min(most, Math.ceil(1.02 * high));
  return { fit, fitHeight: fits(named / height) ? named : Math.min(most, Math.ceil(high * 10) / 10) };
}

/**
 * The heights from which on a tube fits, tried out on the sign as it would be: letters that stand apart then may be one now, and
 * a letter that is fine at this height may be too tight at the next.
 */
function triedFits(tools: Tools, settings: LightLettersSettings, outline: LightOutline | null, textLines: readonly LightTextLine[] | null, fits: readonly LightLetterPlan[]): LightLetterPlan[] {
  const tight = fits.filter(({ fit }) => fit !== "all");
  if (!tight.length || tight.some(({ fitHeight }) => fitHeight === null)) return [...fits];
  const named = Math.max(...tight.map(({ fitHeight }) => fitHeight!));
  let height: number | null = named;
  for (let round = 0; round < 8 && height !== null; round += 1) {
    const larger: LightLettersSettings = { ...settings, height };
    const scale = height / settings.height;
    const lines = textLines?.map((line) => ({ ...line, glyphs: line.glyphs.map((glyph) => ({ ...glyph, rings: glyph.rings.map((ring) => ring.map(([x, z]): [number, number] => [x * scale, z * scale])) })) })) ?? null;
    const heights: (number | null)[] = channelLetters(tools, larger, outline, lines).flatMap((letter) => {
      const found = tubeFit(larger, letter.lines ?? [], tubeWay(letter.lines ?? [], tubeOf(larger)));
      return found.fit === "all" ? [] : [found.fitHeight];
    });
    if (!heights.length) break;
    height = heights.includes(null) ? null : Math.max(...heights.map((one) => one!));
  }
  return fits.map((letter) => (letter.fit !== "all" && letter.fitHeight === named ? { ...letter, fitHeight: height } : letter));
}

type Gap = { from: Point; to: Point; length: number };

/** The way across the gap between two outlines where they are nearest, in the middle of the stretch where they are about as near. */
function gapBetween(tools: Tools, a: CrossSection, b: CrossSection): Gap {
  const [ringsA, ringsB] = [a, b].map((section) => tools.rings(tools.tidy(section, 0.02)));
  let distance = Infinity;
  let near: Point = { x: 0, z: 0 };
  for (const [from, onto] of [[ringsA, ringsB], [ringsB, ringsA]]) {
    for (const ring of from) {
      for (const [x, z] of ring) {
        const at = nearestOn(onto, { x, z });
        if (at.distance >= distance) continue;
        distance = at.distance;
        near = { x: (x + at.x) / 2, z: (z + at.z) / 2 };
      }
    }
  }
  const reach = (distance / 2) * 1.02 + 0.05;
  const between = tools.pieces(tools.common(tools.grown(a, reach), tools.grown(b, reach))).sort((one, other) => other.area() - one.area())[0];
  if (between) {
    const { min, max } = between.bounds();
    near = { x: (min[0] + max[0]) / 2, z: (min[1] + max[1]) / 2 };
  }
  const from = nearestOn(ringsA, near);
  const to = nearestOn(ringsB, near);
  return { from, to, length: Math.hypot(to.x - from.x, to.z - from.z) };
}

/** The direction of a way across a gap; for outlines that touch, from the middle of the one to the middle of the other. */
function wayOf(gap: Gap, a: CrossSection, b: CrossSection): Point {
  let dx = gap.to.x - gap.from.x;
  let dz = gap.to.z - gap.from.z;
  if (Math.hypot(dx, dz) < 1e-3) {
    const [one, other] = [a, b].map((section) => section.bounds());
    dx = other.min[0] + other.max[0] - one.min[0] - one.max[0];
    dz = other.min[1] + other.max[1] - one.min[1] - one.max[1];
  }
  const length = Math.hypot(dx, dz) || 1;
  return { x: dx / length, z: dz / length };
}

/**
 * The straight opening from the room inside one letter to the room inside another across a gap, `width` wide: it starts
 * and ends just inside the two rooms, so no wall further in is cut. Null where a room does not lie behind the whole
 * width of it.
 */
function openingAcross(roomA: readonly LightRing[], roomB: readonly LightRing[], gap: Gap, way: Point, width: number, wall: number): LightRing | null {
  const farthest = 3 * wall + 0.75 * width;
  const inwards = (rooms: readonly LightRing[], start: Point, sign: number) => {
    let reach = 0;
    for (const share of [-0.5, -0.25, 0, 0.25, 0.5]) {
      const x = start.x - way.z * share * width;
      const z = start.z + way.x * share * width;
      let depth = -1;
      for (let step = 0; step <= farthest; step += 0.15) {
        if (!insideRings(rooms, x + sign * way.x * step, z + sign * way.z * step)) continue;
        depth = step;
        break;
      }
      if (depth < 0) return null;
      reach = Math.max(reach, depth);
    }
    return reach + 0.2;
  };
  const before = inwards(roomA, gap.from, -1);
  const after = inwards(roomB, gap.to, 1);
  if (before === null || after === null) return null;
  return stripRing({ x: gap.from.x - way.x * before, z: gap.from.z - way.z * before }, { x: gap.to.x + way.x * after, z: gap.to.z + way.z * after }, width);
}

/** The straight way from the room of a letter out through its wall, where the wall is nearest to a point; null where the room does not lie behind it. */
function exitNear(letter: Built, spot: Point, width: number, wall: number): { ring: LightRing; /** Its stretch outside the letter. */ beyond: LightRing; at: Point } | null {
  const outer = letter.rings.filter((ring) => ringArea(ring) > 0);
  const at = nearestOn(outer, spot);
  const within = nearestOn(letter.roomRings, at);
  const way = { x: at.x - within.x, z: at.z - within.z };
  const length = Math.hypot(way.x, way.z);
  if (!(length > 0.1) || length > 3 * wall) return null;
  const [ux, uz] = [way.x / length, way.z / length];
  let deepest = 0;
  for (const share of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const from = { x: at.x - uz * share * width, z: at.z + ux * share * width };
    let step = 0;
    while (step < 3 * wall + 0.75 * width && !insideRings(letter.roomRings, from.x - ux * step, from.z - uz * step)) step += 0.15;
    if (step >= 3 * wall + 0.75 * width) return null;
    deepest = Math.max(deepest, step);
  }
  const out = 1 + 0.5 * width;
  const end = { x: at.x + ux * out, z: at.z + uz * out };
  return { beyond: stripRing({ x: at.x + ux * 0.1, z: at.z + uz * 0.1 }, end, width), ring: stripRing({ x: at.x - ux * (deepest + 0.2), z: at.z - uz * (deepest + 0.2) }, end, width), at: { x: at.x, z: at.z } };
}

/** The opening from a letter to the next one in its line: level where that can be done, else where the two are nearest. */
function openingToNext(tools: Tools, one: Built, other: Built, width: number, wall: number): LightRing | null {
  const [a, b] = one.box.minX <= other.box.minX ? [one, other] : [other, one];
  const top = Math.max(a.box.minZ, b.box.minZ);
  const bottom = Math.min(a.box.maxZ, b.box.maxZ);
  const wanted = top + 0.6 * (bottom - top);
  const ways: { gap: Gap; cost: number }[] = [];
  for (let row = 1; row < 28; row += 1) {
    const z = top + ((bottom - top) * row) / 28;
    const from = crossingsAt(a.rings, z).at(-1);
    const to = crossingsAt(b.rings, z)[0];
    if (from === undefined || to === undefined || to < from) continue;
    ways.push({ gap: { from: { x: from, z }, to: { x: to, z }, length: to - from }, cost: to - from + 0.25 * Math.abs(z - wanted) });
  }
  ways.sort((one, other) => one.cost - other.cost);
  for (const narrower of [1, 0.75]) {
    for (const { gap } of ways) {
      const opening = openingAcross(a.roomRings, b.roomRings, gap, { x: 1, z: 0 }, width * narrower, wall);
      if (opening) return opening;
    }
    const gap = gapBetween(tools, a.region, b.region);
    const opening = openingAcross(a.roomRings, b.roomRings, gap, wayOf(gap, a.region, b.region), width * narrower, wall);
    if (opening) return opening;
  }
  return null;
}

/** Points on an even grid inside an outline, its rows at the same levels for every letter. */
function spotsIn(rings: readonly LightRing[], most: number): Point[] {
  if (!rings.length) return [];
  const box = boxOf(rings);
  const step = Math.max(1, Math.sqrt(((box.maxX - box.minX) * (box.maxZ - box.minZ)) / most));
  const spots: Point[] = [];
  for (let z = Math.ceil(box.minZ / step) * step; z <= box.maxZ; z += step) {
    const crossings = crossingsAt(rings, z);
    for (let index = 0; index + 1 < crossings.length; index += 2) {
      const from = crossings[index];
      const to = crossings[index + 1];
      const count = Math.max(1, Math.floor((to - from) / step));
      for (let part = 0; part <= count; part += 1) spots.push({ x: count === 1 && to - from < step ? (from + to) / 2 : from + ((to - from) * part) / count, z });
    }
  }
  // An outline smaller than a step still has its middle.
  if (!spots.length) {
    const middle = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
    spots.push(insideRings(rings, middle.x, middle.z) ? middle : { x: rings[0][0][0], z: rings[0][0][1] });
  }
  return spots;
}

/** Two holes to hang a sign on, side by side near its top, or one where there is no room for two. */
function hangingSpots(spots: readonly Point[]): Point[] {
  if (!spots.length) return [];
  const top = Math.min(...spots.map(({ z }) => z));
  const left = Math.min(...spots.map(({ x }) => x));
  const right = Math.max(...spots.map(({ x }) => x));
  const rows = new Map<number, { from: Point; to: Point }>();
  for (const spot of spots) {
    const row = rows.get(Math.round(spot.z * 10));
    if (!row) rows.set(Math.round(spot.z * 10), { from: spot, to: spot });
    else if (spot.x < row.from.x) row.from = spot;
    else if (spot.x > row.to.x) row.to = spot;
  }
  const pairs = [...rows.values()].filter(({ from, to }) => to.x - from.x >= 20)
    .map((pair) => ({ pair, cost: 1.2 * (pair.from.z - top) - (pair.to.x - pair.from.x) }))
    .sort((a, b) => a.cost - b.cost);
  if (pairs.length) return [pairs[0].pair.from, pairs[0].pair.to];
  const cost = (spot: Point) => spot.z - top + 0.6 * Math.abs(spot.x - (left + right) / 2);
  return [spots.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best))];
}

/** Two screws as far apart as there is room, or one. */
function screwSpots(spots: readonly Point[]): Point[] {
  if (!spots.length) return [];
  let pair = [spots[0], spots[0]];
  let widest = 0;
  for (let a = 0; a < spots.length; a += 1) {
    for (let b = a + 1; b < spots.length; b += 1) {
      const distance = Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z);
      if (distance <= widest) continue;
      widest = distance;
      pair = [spots[a], spots[b]];
    }
  }
  return widest >= 15 ? pair : [spots[Math.floor(spots.length / 2)]];
}

/** Where the small ribs stand on a lip's outline: evenly spread, on the straight stretches and off the corners. */
function ribPlaces(rings: readonly LightRing[], sink: number): Point[] {
  const places: Point[] = [];
  for (const ring of rings) {
    const count = ring.length;
    const starts = [0];
    ring.forEach(([x, z], index) => {
      const [nextX, nextZ] = ring[(index + 1) % count];
      starts.push(starts[index] + Math.hypot(nextX - x, nextZ - z));
    });
    const length = starts[count];
    if (length < 6) continue;
    const headings = ring.map(([x, z], index) => Math.atan2(ring[(index + 1) % count][1] - z, ring[(index + 1) % count][0] - x));
    const at = (along: number) => {
      const where = ((along % length) + length) % length;
      let low = 0;
      let high = count - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (starts[middle] <= where) low = middle;
        else high = middle - 1;
      }
      const [x, z] = ring[low];
      return { index: low, x: x + Math.cos(headings[low]) * (where - starts[low]), z: z + Math.sin(headings[low]) * (where - starts[low]) };
    };
    /** How far the outline turns within RIB_CORNER either side of a place. */
    const bend = (along: number) => {
      const last = at(along + RIB_CORNER).index;
      let turn = 0;
      for (let index = at(along - RIB_CORNER).index, step = 0; index !== last && step < count; index = (index + 1) % count, step += 1) {
        const difference = headings[(index + 1) % count] - headings[index];
        turn += Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference)));
      }
      return turn;
    };
    const wanted = Math.min(MOST_RIBS, Math.max(length < 40 ? 2 : 3, Math.round(length / RIB_SPACING)));
    for (let number = 0; number < wanted; number += 1) {
      const target = ((number + 0.5) * length) / wanted;
      let best: { along: number; cost: number } | null = null;
      for (let step = -8; step <= 8; step += 1) {
        const along = target + (step / 8) * 0.4 * (length / wanted);
        const turn = bend(along);
        if (turn > 1) continue;
        const cost = turn + 0.02 * Math.abs(step);
        if (!best || cost < best.cost) best = { along, cost };
      }
      if (!best) continue;
      const { index, x, z } = at(best.along);
      // The body lies to the left of its outline, so the way out is to the right.
      places.push({ x: x - Math.sin(headings[index]) * sink, z: z + Math.cos(headings[index]) * sink });
    }
  }
  return places;
}

/** A letter with everything the parts are made of. */
type Built = {
  label: string;
  line: number;
  region: CrossSection;
  rings: LightRing[];
  box: LightBox;
  /** The room inside the walls. */
  room: CrossSection;
  /** The cover that goes into the letter; null where the cover lies on it. */
  plate: CrossSection | null;
  roomRings: LightRing[];
  /** The room the strip has at the back: less the lip of a loose back. */
  floorRoom: CrossSection;
  pieces: CrossSection[];
  openings: LightRing[];
  bridges: LightRing[];
  /** Ways of the cable out of the letter: through its wall, or down its foot. */
  ways: LightRing[];
  /** The tube in a channel, and the lines it was laid along; null for a housing. */
  tube: TubeWay | null;
  lines: LightRing[];
  /** What sticks out of a channel to hang it by. */
  lugs: LightRing[];
};

/** Which strokes the strip fits in, and from which size of the letter on it goes everywhere. */
function stripFit(tools: Tools, region: CrossSection, reach: number, height: number): Pick<LightLetterPlan, "fit" | "fitHeight"> {
  // The letter `scale` times as high has the same walls and strip: as good as the letter as it is with both that much smaller.
  const everywhere = (scale: number, rest = 1e-4) => {
    const rough = tools.tidy(region, Math.min(0.1, 0.002 * height * scale) / scale);
    const middle = tools.grown(rough, -reach / scale);
    if (middle.isEmpty()) return false;
    return tools.minus(rough, tools.grown(middle, (CORNER_REACH * reach) / scale)).area() < rest * rough.area();
  };
  if (everywhere(1)) return { fit: "all", fitHeight: height };
  const fit = tools.grown(region, -reach).isEmpty() ? "none" : "some";
  const largest = LIGHT_LETTER_LIMITS.height.max / height;
  if (largest <= 1 || !everywhere(largest)) return { fit, fitHeight: null };
  let low = 1;
  let high = largest;
  while (high / low > 1.01) {
    const middle = Math.sqrt(low * high);
    if (everywhere(middle)) high = middle;
    else low = middle;
  }
  // At the height that is named it has to fit for certain, whatever the letter's curves are drawn with there.
  let named = Math.ceil(high * height);
  while (named < LIGHT_LETTER_LIMITS.height.max && !everywhere(named / height, 0.5e-4)) named += 1;
  return { fit, fitHeight: named };
}

const EMPTY_BOX: LightBox = { minX: 0, minZ: 0, maxX: 0, maxZ: 0 };
const NO_PICTURE: LightPicture = { letters: [], room: [], narrow: [], openings: [], holes: [], base: [], strip: [], tubes: [], tight: [], sockets: [], stands: [], handles: [], boxes: [] };
const noPlan = (problem: LightLettersProblem, leastDepth = 0, letters: LightLetterPlan[] = [], picture = NO_PICTURE): LightLettersPlan => ({
  problem, leastDepth, letters, parts: [], picture, box: picture.letters.length ? boxOf(picture.letters) : EMPTY_BOX, stripLength: 0, tubes: [], withoutTube: [], lightRoom: 0, ledgeWall: null, withoutMount: [], withoutCable: [], withoutThrough: [], withoutFootWay: [], withoutFoot: [], standsWithoutScrews: 0,
});

/** How far the lip of a cover, or of a loose back, reaches into the housing. */
export function lightLipHeight(settings: LightLettersSettings, floor: number) {
  const inside = settings.depth - floor;
  const strip = settings.stripPlace === "wall" ? settings.strip : settings.stripHeight;
  return Math.max(LIP_LEAST, Math.min(LIP_MOST, 0.3 * inside, inside - strip - 0.5));
}

/** How thick the floor under the strip is: the back, or the plate where the letters stand on one. */
export function lightFloor(settings: LightLettersSettings) {
  return settings.base === "contour" || settings.base === "plate" ? settings.baseThickness : settings.back;
}

/**
 * The whole sign worked out from its settings, and from an outline when it is no text. The fonts have to be loaded; a
 * letter the font does not have is drawn as the font draws it.
 */
export function lightLettersPlan(runtime: ManifoldToplevel, input: LightLettersSettings, outline?: LightOutline | null, textLines?: readonly LightTextLine[] | null): LightLettersPlan {
  const made = new Set<{ delete(): void }>();
  const keep: Keep = (section) => {
    made.add(section);
    return section;
  };
  try {
    return planned(sectionTools(runtime, keep), normalizeLightLettersSettings(input), outline ?? null, textLines ?? null);
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    made.forEach(freeManifold);
  }
}

/** The stretches of a line whose points, one every `step` mm, are wanted; a closed line that is wanted all the way stays closed. */
function stretches(line: LightRing, wanted: (point: readonly [number, number]) => boolean, step: number): LightRing[] {
  const found: LightRing[] = [];
  let run: LightRing = [];
  const points = line.flatMap((to, index): LightRing => {
    if (!index) return [to];
    const from = line[index - 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    return Array.from({ length: steps }, (_, step): [number, number] => [from[0] + ((to[0] - from[0]) * (step + 1)) / steps, from[1] + ((to[1] - from[1]) * (step + 1)) / steps]);
  });
  for (const point of points) {
    if (wanted(point)) run.push(point);
    else if (run.length) {
      found.push(run);
      run = [];
    }
  }
  if (run.length === points.length) return [line];
  if (run.length) found.push(run);
  // A closed line starts anywhere: its last stretch runs on into its first.
  const closed = Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1e-6;
  if (closed && found.length > 1 && found[0][0] === points[0] && run.length) found[0] = [...found.pop()!, ...found[0].slice(1)];
  return found.map((stretch) => simplifiedLine(stretch, 0.05));
}

/**
 * The way of a strip through a letter: down the middle of its strokes, and where a shape is wider than one row lights - a
 * heart, a logo, a huge letter - in rows that follow its outline, `apart` from one another and half of that from the wall.
 */
function stripRows(tools: Tools, room: CrossSection, reach: CrossSection, strip: number, apart: number): LightRing[] {
  const rows: LightRing[] = [];
  // Half as wide as a place must be for a row on either side of its middle, a strip's width and a little between them.
  const wide = Math.max(ROW_WIDE * apart, (apart + strip) / 2 + 0.5);
  // The rows beside it light what is shorter.
  const shortest = Math.max(2 * strip, apart);
  const step = Math.max(1, apart / 10);
  let left = room;
  let allowed = reach;
  for (let round = 0; round < MOST_ROWS && !left.isEmpty(); round += 1) {
    const broad = tools.opened(left, 2 * wide);
    const ringed = broad.isEmpty() ? broad : tools.tidy(tools.grown(left, -apart / 2), 0.02);
    const outlines = tools.rings(ringed).filter((ring) => ring.length > 2);
    const near = tools.grown(broad, 0.05);
    const area = tools.rings(near);
    // Mostly they stay in the broad parts all the way, and then nothing has to be looked at point by point.
    const within = tools.minus(ringed, near).area() < 1e-3;
    const loops = outlines.flatMap((ring): LightRing[] => {
      const line: LightRing = [...ring, ring[0]];
      return within ? [line] : stretches(line, ([x, z]) => insideRings(area, x, z), step);
    }).filter((line) => lineLength(line) >= 2 * strip);
    // What is as narrow as one row takes, beside the broad parts more than their corners: a row through its middle.
    if (!loops.length) rows.push(...letterPath(tools.rings(left), tools.rings(allowed), strip).filter((line) => !round || lineLength(line) >= shortest));
    else if (!tools.opened(tools.minus(left, broad), strip).isEmpty()) {
      const free = ([x, z]: readonly [number, number]) => !insideRings(area, x, z) && nearestOn(loops, { x, z }).distance > 0.6 * apart;
      rows.push(...letterPath(tools.rings(left), tools.rings(allowed), strip).flatMap((line) => stretches(line, free, step)).filter((line) => lineLength(line) >= shortest));
    }
    rows.push(...loops);
    if (!loops.length) break;
    left = tools.tidy(tools.common(tools.grown(left, -apart), broad), 0.02);
    allowed = left;
  }
  return rows;
}

/** The least a wall of a channel stands above its floor, so that it holds a tube at all, in mm. */
const LEAST_WALL = 2;
/** How thick a lug is, how much there is of it round its hole, and how far its hole stays away from a wall, in mm. */
const LUG_HEIGHT = 3;
const LUG_RIM = 2.5;
const LUG_CLEAR = 0.8;
/** Bars in the floor of a channel: how wide they are and how far apart, in mm. */
const FLOOR_BAR = 6;
const FLOOR_BARS_APART = 25;
/** How much of the floor stays along each wall between two bars, in mm, at least: the walls and their ribs stand on it, and no cut lies in their face. */
const FLOOR_EDGE = 0.8;

function planned(tools: Tools, input: LightLettersSettings, outline: LightOutline | null, textLines: readonly LightTextLine[] | null): LightLettersPlan {
  const channel = input.form === "channel";
  // A channel is a housing without a cover, as deep as the tube lies in it.
  const settings: LightLettersSettings = channel ? { ...input, cover: "none", stripPlace: "back", guide: "none", through: input.through === "strip" ? "cable" : input.through, depth: lightFloor(input) + input.tubeHeight - input.proud } : input;
  const letters = channel ? channelLetters(tools, settings, outline, textLines) : settings.source === "outline" ? (outline ? outlineLetters(tools, settings, outline) : []) : textLetters(tools, settings, textLines);
  if (!letters.length) return noPlan(!channel && settings.source === "outline" && outline?.lines ? "lines" : "empty");
  if (letters.length > MAX_LIGHT_LETTER_PIECES) return noPlan("large", 0, [], { ...NO_PICTURE, letters: letters.flatMap(({ region }) => tools.rings(region)) });
  // One sign, its middle on 0.
  const whole = boxOf(letters.flatMap(({ region }) => tools.rings(region)));
  const middle = { x: (whole.minX + whole.maxX) / 2, z: (whole.minZ + whole.maxZ) / 2 };
  const { wall, clearance, depth } = settings;
  const fused = settings.cover === "fused";
  const floor = lightFloor(settings);
  const lip = lightLipHeight(settings, floor);
  // The lip of a loose back stands in the room too, and the strip lies within it.
  const lipRoom = fused ? clearance + LIGHT_LIP_WALL : 0;
  const open = settings.cover === "none";
  const stripWidth = settings.stripPlace === "wall" ? settings.stripHeight : settings.strip;
  const reach = wall + lipRoom + stripWidth / 2;
  // Drawings have no names: their pieces go by their number.
  const built = letters.map(({ label, line, region: drawn, lines: along }, index): Built => {
    if (channel) {
      const lines = (along ?? []).map((one) => one.map(([x, z]): [number, number] => [x - middle.x, z - middle.z]));
      const lay = (seams: readonly Point[]) => tubeWay(lines, tubeOf(settings), seams);
      let tube = lay([]);
      const region = channelAlong(tools, settings, tube.lines);
      const room = tools.tidy(alongLines(tools, tube.lines, halfChannel(settings)));
      const rings = tools.rings(region);
      const box = boxOf(rings);
      // The ends of a ring meet where its cable was put.
      const seams = settings.places.filter((spot) => spot.kind === "cable" && spot.letter === index).map(({ x, y }) => ({ x: box.minX + x * (box.maxX - box.minX), z: box.minZ + y * (box.maxZ - box.minZ) }));
      if (seams.length) tube = lay(seams);
      return { label: label.trim() || String(index + 1), line, region, rings, box, room, roomRings: tools.rings(room), floorRoom: room, plate: null, pieces: tools.pieces(region), openings: [], bridges: [], ways: [], tube, lines, lugs: [] };
    }
    const region = tools.moved(drawn, -middle.x, -middle.z);
    const hollow = tools.tidy(tools.opened(tools.grown(region, -wall), THIN));
    // The cover that goes into the letter: where nothing of it is left, the letter would stay an open box, so it is solid.
    const plate = settings.cover === "in" ? tools.tidy(tools.grown(tools.grown(region, -(wall / 2 + clearance + THIN / 2)), THIN / 2)) : null;
    const room = plate?.isEmpty() ? plate : hollow;
    const floorRoom = fused ? tools.tidy(tools.opened(tools.grown(region, -(wall + lipRoom)), THIN)) : room;
    const rings = tools.rings(region);
    return { label: label.trim() || String(index + 1), line, region, rings, box: boxOf(rings), room, roomRings: tools.rings(room), floorRoom, plate, pieces: tools.pieces(region), openings: [], bridges: [], ways: [], tube: null, lines: [], lugs: [] };
  });
  const first = built.map((letter): LightLetterPlan => ({ label: letter.label, line: letter.line, solid: letter.room.isEmpty(), ...(letter.tube ? tubeFit(settings, letter.lines, letter.tube) : stripFit(tools, letter.region, reach, settings.height)) }));
  const fits = channel ? triedFits(tools, settings, outline, textLines, first) : first;
  const allRings = built.flatMap((letter) => letter.rings);
  if (built.every((letter) => letter.room.isEmpty())) return noPlan("solid", 0, fits, { ...NO_PICTURE, letters: allRings });

  const topSkin = settings.cover === "in" ? settings.coverThickness : 0;
  const lightRoom = depth - topSkin - floor - settings.stripHeight;
  const stripTall = settings.stripPlace === "wall" ? settings.strip : settings.stripHeight;
  // A bar runs behind the letters as high as it is thick: the covers go above it.
  const barTop = settings.base === "bar" ? settings.baseThickness + topSkin : 0;
  const leastDepth = channel ? floor + LEAST_WALL : Math.ceil(Math.max(barTop, floor + topSkin + Math.max(4, stripTall + (open ? 0 : settings.cover === "in" ? 1 : LIP_LEAST + 0.5))) * 2) / 2;
  const picture: LightPicture = { ...NO_PICTURE, letters: allRings, room: built.flatMap((letter) => letter.roomRings), narrow: [], openings: [], holes: [], base: [], strip: [], tubes: built.flatMap(({ tube }) => tube?.pieces.map(({ line }) => line) ?? []), tight: built.flatMap(({ tube }) => (tube ? [...tube.tight, ...tube.crowded] : [])), handles: [], boxes: built.map((letter) => letter.box) };
  // Where the strip does not go: the strokes a corner does not explain.
  built.forEach((letter, index) => {
    if (channel || fits[index].fit === "all" || letter.floorRoom.isEmpty()) return;
    const goes = tools.grown(letter.region, -reach);
    const far = goes.isEmpty() ? letter.room : tools.minus(letter.region, tools.grown(goes, CORNER_REACH * reach));
    const narrow = goes.isEmpty() ? letter.room : tools.minus(letter.room, tools.grown(goes, 0.65 * stripWidth));
    for (const piece of tools.pieces(narrow)) if (tools.common(piece, far).area() > 1e-3) picture.narrow.push(...tools.rings(piece));
  });
  if (channel && depth < leastDepth - 1e-9) return noPlan("proud", floor + settings.tubeHeight - leastDepth, fits, picture);
  if (channel && depth < barTop - 1e-9) return noPlan("bar", depth, fits, picture);
  if (depth < leastDepth - 1e-9) return noPlan("shallow", leastDepth, fits, picture);

  // What joins the letters: the dots of an i to its stem, and with a bar everything the bar itself does not reach.
  const bridgeOf = (a: CrossSection, b: CrossSection, wide: number) => {
    const gap = gapBetween(tools, a, b);
    const way = wayOf(gap, a, b);
    const least = Math.min(...[a, b].flatMap((section) => {
      const { min, max } = section.bounds();
      return [max[0] - min[0], max[1] - min[1]];
    }));
    const width = Math.max(2, Math.min(wide, 0.6 * least));
    const ring = stripRing({ x: gap.from.x - way.x * wall, z: gap.from.z - way.z * wall }, { x: gap.to.x + way.x * wall, z: gap.to.z + way.z * wall }, width);
    return { gap, way, ring };
  };
  /** The shortest gaps that join pieces to one: from the nearest pair on, until nothing is left over. */
  const joins = (pieces: readonly CrossSection[]) => {
    const pairs: { a: number; b: number; near: number }[] = [];
    const rough = pieces.map((piece) => tools.rings(tools.tidy(piece, 0.05)));
    for (let a = 0; a < pieces.length; a += 1) {
      for (let b = a + 1; b < pieces.length; b += 1) {
        let near = Infinity;
        for (const [from, onto] of [[rough[a], rough[b]], [rough[b], rough[a]]]) for (const ring of from) for (const [x, z] of ring) near = Math.min(near, nearestOn(onto, { x, z }).distance);
        pairs.push({ a, b, near });
      }
    }
    pairs.sort((one, other) => one.near - other.near);
    const group = pieces.map((_, index) => index);
    const find = (index: number): number => (group[index] === index ? index : (group[index] = find(group[index])));
    return pairs.filter(({ a, b }) => {
      if (find(a) === find(b)) return false;
      group[find(a)] = find(b);
      return true;
    });
  };

  const throughWidth = settings.through === "strip" ? settings.strip + 1 : settings.cableDiameter + 0.5;
  // Nothing lies over the openings of a letter without a cover: they may be notches in its wall.
  const openingCeiling = open ? depth + 1 : depth - (settings.cover === "on" ? lip : topSkin) - THIN;
  const openingHeight = Math.min(settings.through === "strip" ? settings.stripHeight + 1 : settings.cableDiameter + 0.5, openingCeiling - floor);
  const canOpen = openingHeight >= 1.5;
  const plated = settings.base === "contour" || settings.base === "plate";
  for (const letter of built) {
    if (letter.pieces.length < 2) continue;
    for (const { a, b } of joins(letter.pieces)) {
      const { gap, way, ring } = bridgeOf(letter.pieces[a], letter.pieces[b], 10);
      if (!plated) letter.bridges.push(ring);
      // The light of a dot comes over the bridge, whatever leads from letter to letter.
      const width = Math.min(throughWidth, settings.cableDiameter + 0.5);
      const opening = canOpen ? openingAcross(letter.roomRings, letter.roomRings, gap, way, width, wall) ?? openingAcross(letter.roomRings, letter.roomRings, gap, way, 0.6 * width, wall) : null;
      if (opening) letter.openings.push(opening);
    }
  }
  const withoutThrough: string[] = [];
  if (settings.through !== "none") {
    built.forEach((letter, index) => {
      const next = built[index + 1];
      if (!next || next.line !== letter.line || letter.room.isEmpty() || next.room.isEmpty()) return;
      const opening = canOpen ? openingToNext(tools, letter, next, throughWidth, wall) : null;
      if (!opening) {
        withoutThrough.push(letter.label);
        return;
      }
      letter.openings.push(opening);
      next.openings.push(opening);
    });
  }

  // One letter alone gets no bar that is wider than the letter is high: there is nothing to join, and it stands by itself.
  const behind = settings.base === "letters" ? null : baseUnder(tools, settings, built, (pieces) => joins(pieces).map(({ a, b }) => bridgeOf(pieces[a], pieces[b], settings.barWidth).ring));
  const base = behind?.isEmpty() ? null : behind;

  // The way of the strip, its length, and what shows it on the floor.
  const tubes = built.flatMap(({ tube, label }, letter) => tube?.pieces.map(({ length }) => ({ letter, label, length })) ?? []);
  const withoutTube = built.filter(({ tube }) => tube?.short).map(({ label }) => label);
  let stripLength = tubes.reduce((sum, { length }) => sum + length, 0);
  const guides = built.map((letter) => {
    if (channel || letter.floorRoom.isEmpty()) return null;
    if (settings.stripPlace === "wall") {
      const loops = tools.rings(tools.grown(letter.floorRoom, -settings.stripHeight / 2)).filter((ring) => ringArea(ring) > 0);
      loops.forEach((ring) => {
        const closed: LightRing = [...ring, ring[0]];
        picture.strip.push(closed);
        stripLength += lineLength(closed);
      });
      return null;
    }
    const lines = stripRows(tools, letter.floorRoom, tools.grown(letter.region, -reach), settings.strip, Math.max(ROW_REACH * lightRoom, 1.5 * settings.strip));
    lines.forEach((line) => { stripLength += lineLength(line); });
    picture.strip.push(...lines);
    if (settings.guide === "none" || !lines.length) return null;
    /** The strip where it lies, its open ends `longer`, all of it `more` wider on either side. */
    const along = (longer: number, more = 0) => tools.union(lines.flatMap((line) => {
      const closed = Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1e-6;
      if (closed) {
        const round = tools.from([line.slice(0, -1)], "NonZero");
        return [tools.minus(tools.grown(round, settings.strip / 2 + more), tools.grown(round, -settings.strip / 2 - more))];
      }
      const open = tools.union(line.slice(1).flatMap((to, index) => {
        const from = line[index];
        const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        const [ux, uz] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        const before = index === 0 ? longer : 0;
        const after = index === line.length - 2 ? longer : 0;
        const [a, b] = [{ x: from[0] - ux * before, z: from[1] - uz * before }, { x: to[0] + ux * after, z: to[1] + uz * after }];
        const joint = index > 0 ? [tools.from([circleRing(from[0], from[1], settings.strip / 2)])] : [];
        return [tools.from([stripRing(a, b, settings.strip)]), ...joint];
      }));
      return [tools.grown(open, more)];
    }));
    // Clear of the walls: where one is as near as a rail it holds the strip itself, and two faces a hair apart are none a
    // kernel or a printer can make.
    const free = tools.grown(letter.floorRoom, -WALL_CLEAR);
    if (settings.guide === "mark") return tools.tidy(tools.opened(tools.common(along(0), free), THIN), 0.02);
    return tools.tidy(tools.opened(tools.common(tools.minus(along(0, RAIL_GAP + RAIL_WALL), along(settings.strip, RAIL_GAP)), free), THIN), 0.02);
  });

  // The holes in the back: what the sign hangs on first, near its top, then the cable's near its foot, clear of them.
  const screwHole = (settings.screw + 0.5) / 2;
  const headHole = settings.screw + 0.5;
  const slot = Math.max(6, 2 * settings.screw);
  const mountShapes = built.map((): CrossSection[] => []);
  const withoutMount: string[] = [];
  const hung = (letter: Built) => {
    if (settings.mount === "screws") return tools.rings(tools.grown(letter.floorRoom, -(headHole + 0.5)));
    const wide = tools.grown(letter.floorRoom, -(headHole + 0.5));
    const narrow = tools.grown(letter.floorRoom, -(screwHole + 0.5));
    // The slot runs from the wide hole towards the top: both ends and the middle of it need room.
    return tools.rings(tools.common(tools.common(wide, tools.moved(narrow, 0, slot)), tools.moved(narrow, 0, slot / 2)));
  };
  const mountRings = ({ x, z }: Point): LightRing[] => (settings.mount === "screws"
    ? [circleRing(x, z, screwHole)]
    : [circleRing(x, z, headHole), stripRing({ x, z }, { x, z: z - slot }, 2 * screwHole), circleRing(x, z - slot, screwHole)]);
  // Where a place was chosen by hand for something, those places alone count.
  const chosenFor = (kind: "cable" | "mount", index: number): Point[] => settings.places.filter((spot) => spot.kind === kind && spot.letter === index)
    .map(({ x, y }) => ({ x: built[index].box.minX + x * (built[index].box.maxX - built[index].box.minX), z: built[index].box.minZ + y * (built[index].box.maxZ - built[index].box.minZ) }));
  const byHand = built.map((_, index) => chosenFor("mount", index));
  const cablesByHand = built.some((_, index) => chosenFor("cable", index).length);
  const plateMounts: LightRing[][] = [];
  /** Beside a channel, as its floor is no wider than the tube: lugs on its outside, or holes in the plate next to it. */
  const besideChannels = () => {
    const all = tools.union(built.map((letter) => letter.region));
    const shifted = (area: CrossSection) => (settings.mount === "keyholes" ? tools.union([area, tools.moved(area, 0, slot), tools.moved(area, 0, slot / 2)]) : area);
    const wide = settings.mount === "keyholes" ? headHole : screwHole;
    const kept = (area: CrossSection, more: number) => tools.union([tools.grown(area, wide + more), shifted(tools.grown(area, screwHole + more))]);
    if (plated && base) {
      // The head of a screw needs its room beside the walls too.
      const within = tools.grown(base, -(headHole + 2));
      const inner = settings.mount === "keyholes" ? tools.common(within, tools.moved(within, 0, slot)) : within;
      const room = tools.rings(tools.minus(inner, kept(all, headHole - screwHole + LUG_CLEAR)));
      const chosen = byHand.flatMap((spots, letter) => spots.map((spot) => ({ letter, ...(insideRings(room, spot.x, spot.z) ? spot : nearestOn(room, spot)) })));
      const spots = chosen.length ? chosen : (settings.mount === "screws" ? screwSpots : hangingSpots)(spotsIn(room, 400)).map((spot) => ({ letter: built.reduce((best, { rings }, index) => (nearestOn(rings, spot).distance < nearestOn(built[best].rings, spot).distance ? index : best), 0), ...spot }));
      if (!room.length || !spots.length) withoutMount.push(...built.map(({ label }) => label));
      else spots.forEach(({ letter, x, z }) => {
        plateMounts.push(mountRings({ x, z }));
        picture.handles.push({ kind: "mount", letter, x, z });
      });
      return;
    }
    const chosenByHand = byHand.some((spots) => spots.length);
    // A bar holds its letters together: the first and the last carry it.
    const carriers = built.map((_, index) => index).filter((index) => !base || index === 0 || index === built.length - 1);
    const lugReach = wide + LUG_RIM + LUG_CLEAR + 1;
    const lugReachZ = Math.max(wide, screwHole + (settings.mount === "keyholes" ? slot : 0)) + LUG_RIM + LUG_CLEAR + 1;
    built.forEach((letter, index) => {
      if (chosenByHand ? !byHand[index].length : !carriers.includes(index)) return;
      // The hole lies just off the wall, and off every other letter as far as its rim reaches.
      const near = kept(letter.region, LUG_CLEAR);
      const nearBox = near.bounds();
      const others = built
        .filter((other, otherIndex) => otherIndex !== index
          && other.box.maxX + lugReach >= nearBox.min[0]
          && other.box.minX - lugReach <= nearBox.max[0]
          && other.box.maxZ + lugReachZ >= nearBox.min[1]
          && other.box.minZ - lugReach <= nearBox.max[1])
        .map(({ region }) => region);
      const blockedRings = others.length ? tools.rings(kept(tools.union(others), LUG_RIM + LUG_CLEAR)) : null;
      const edge = tools.rings(near).flatMap((ring) => {
        const line: LightRing = [...ring, ring[0]];
        return placesAlong(line, 2).map(({ x, z }) => ({ x, z }));
      }).filter(({ x, z }) => !blockedRings || !insideRings(blockedRings, x, z));
      if (!edge.length) {
        withoutMount.push(letter.label);
        return;
      }
      const spots = chosenByHand
        ? byHand[index].map((spot) => edge.reduce((best, one) => (Math.hypot(one.x - spot.x, one.z - spot.z) < Math.hypot(best.x - spot.x, best.z - spot.z) ? one : best)))
        : settings.mount === "screws" ? screwSpots(edge) : [edge.reduce((best, one) => {
          const across = (letter.box.minX + letter.box.maxX) / 2;
          return one.z + 0.6 * Math.abs(one.x - across) < best.z + 0.6 * Math.abs(best.x - across) ? one : best;
        })];
      for (const spot of spots) {
        const hole = tools.union(mountRings(spot).map((ring) => tools.from([ring])));
        letter.lugs.push(...tools.rings(tools.tidy(tools.grown(hole, LUG_RIM))).filter((ring) => ringArea(ring) > 0));
        mountShapes[index].push(hole);
        picture.handles.push({ kind: "mount", letter: index, ...spot });
      }
    });
  };
  if (channel && settings.mount !== "none") besideChannels();
  else if (settings.mount !== "none" && byHand.some((spots) => spots.length)) {
    /** Beside the letters on the plate, all of a hole within its edge and clear of every wall: the slot of a keyhole too. */
    const beside = (hole: number) => tools.minus(tools.grown(base!, -(hole + 2)), tools.grown(tools.union(built.map((letter) => letter.region)), hole + 1));
    const besideSlot = () => {
      const narrow = beside(screwHole);
      return tools.common(tools.common(beside(headHole), tools.moved(narrow, 0, slot)), tools.moved(narrow, 0, slot / 2));
    };
    const between = !plated || !base ? [] : tools.rings(settings.mount === "keyholes" ? besideSlot() : beside(headHole));
    byHand.forEach((spots, letter) => spots.forEach((spot) => {
      const rings = built[letter].floorRoom.isEmpty() ? [] : hung(built[letter]);
      const within = insideRings(rings, spot.x, spot.z);
      const near = between.length ? (insideRings(between, spot.x, spot.z) ? { ...spot, distance: 0 } : nearestOn(between, spot)) : null;
      if (near && !within && near.distance <= nearestOn(rings, spot).distance) {
        const at = { x: near.x, z: near.z };
        plateMounts.push(mountRings(at));
        picture.handles.push({ kind: "mount", letter, ...at });
        return;
      }
      if (!rings.length) {
        withoutMount.push(built[letter].label);
        return;
      }
      const found = within ? spot : nearestOn(rings, spot);
      mountShapes[letter].push(tools.union(mountRings(found).map((ring) => tools.from([ring]))));
      picture.handles.push({ kind: "mount", letter, x: found.x, z: found.z });
    }));
  } else if (settings.mount !== "none") {
    const pick = settings.mount === "screws" ? screwSpots : hangingSpots;
    const rooms = built.map(hung);
    const chosen: { letter: number; spot: Point }[] = [];
    if (base) {
      // One body: two holes for all of it, as far apart as its letters allow.
      const spots = rooms.flatMap((rings, letter) => spotsIn(rings, Math.max(40, 600 / built.length)).map((spot) => ({ letter, spot })));
      for (const spot of pick(spots.map((one) => one.spot))) chosen.push(spots.find((one) => one.spot === spot)!);
      if (!chosen.length) withoutMount.push(...built.map(({ label }) => label));
    } else {
      rooms.forEach((rings, letter) => {
        const spots = pick(spotsIn(rings, 400));
        if (!spots.length) withoutMount.push(built[letter].label);
        spots.forEach((spot) => chosen.push({ letter, spot }));
      });
    }
    for (const { letter, spot } of chosen) {
      mountShapes[letter].push(tools.union(mountRings(spot).map((ring) => tools.from([ring]))));
      picture.handles.push({ kind: "mount", letter, ...spot });
    }
  }
  // In a channel no hole is wider than the tube's room.
  const cableRadius = channel ? Math.max(0.75, Math.min(settings.cableDiameter / 2, halfChannel(settings) - 0.4)) : settings.cableDiameter / 2;
  const withoutCable: string[] = [];
  const cableRings = built.map((letter, index): LightRing[] => {
    const wanted = cablesByHand ? false : settings.cable === "every" || (settings.cable === "first" && built.findIndex(({ line, room }) => line === letter.line && !room.isEmpty()) === index);
    const own = settings.cable === "none" ? [] : chosenFor("cable", index);
    if (!(wanted || own.length) || letter.room.isEmpty()) return [];
    if (letter.tube && !own.length) {
      // One where each piece of tube ends: two ends that meet share it.
      const ends = letter.tube.ends.filter((end, at, all) => !all.slice(0, at).some((other) => Math.hypot(other.x - end.x, other.z - end.z) < 2 * cableRadius + 1)).slice(0, settings.cable === "first" ? 1 : undefined);
      if (!ends.length) withoutCable.push(letter.label);
      return ends.map(({ x, z }) => {
        picture.handles.push({ kind: "cable", letter: index, x, z });
        return circleRing(x, z, cableRadius);
      });
    }
    let free = tools.grown(letter.floorRoom, -(cableRadius + (channel ? 0.2 : 0.5)));
    if (mountShapes[index].length) free = tools.minus(free, tools.grown(tools.union(mountShapes[index]), cableRadius + 1.5));
    if (own.length) {
      const rings = tools.rings(free);
      return own.flatMap((spot): LightRing[] => {
        if (!free.isEmpty() && insideRings(rings, spot.x, spot.z)) {
          picture.handles.push({ kind: "cable", letter: index, ...spot });
          return [circleRing(spot.x, spot.z, cableRadius)];
        }
        // On the wall or past it the cable goes out through the wall, unless it would run into another letter or stroke there.
        const exit = !free.isEmpty() && insideRings(letter.roomRings, spot.x, spot.z) ? null : exitNear(letter, spot, settings.cableDiameter + 0.5, wall);
        const beyond = exit ? tools.from([exit.beyond]) : null;
        if (exit && beyond && built.every(({ region }, other) => tools.common(region, beyond).area() <= (other === index ? 0.2 * settings.cableDiameter : 1e-3))) {
          letter.ways.push(exit.ring);
          picture.handles.push({ kind: "cable", letter: index, ...exit.at });
          return [];
        }
        if (free.isEmpty()) {
          withoutCable.push(letter.label);
          return [];
        }
        const { x, z } = nearestOn(rings, spot);
        picture.handles.push({ kind: "cable", letter: index, x, z });
        return [circleRing(x, z, cableRadius)];
      });
    }
    const spots = spotsIn(tools.rings(free), 400);
    if (!spots.length || free.isEmpty()) {
      withoutCable.push(letter.label);
      return [];
    }
    const across = (letter.box.minX + letter.box.maxX) / 2;
    const cost = (spot: Point) => -spot.z + 0.3 * Math.abs(spot.x - across);
    const { x, z } = spots.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best));
    picture.handles.push({ kind: "cable", letter: index, x, z });
    return [circleRing(x, z, cableRadius)];
  });

  // What the sign stands on: feet under the letters of its last line, and the sockets they are pushed into.
  const front = depth + (settings.cover === "in" || open ? 0 : settings.coverThickness);
  const feetTo = fused && !base ? front : depth;
  const wayTall = Math.min(settings.cableDiameter + 0.5, openingCeiling - floor);
  const lastLine = Math.max(...built.map(({ line }) => line));
  const standing = settings.stand === "none" ? [] : built.map((letter, index) => ({ index, box: letter.box, rings: letter.rings, roomRings: letter.roomRings, line: letter.line })).filter(({ line }) => line === lastLine);
  const feet = lightFeet(standing, settings, { joined: Boolean(base) });
  const ground = Math.max(...standing.map(({ box }) => box.maxZ), ...(base ? [base.bounds().max[1]] : []));
  const withoutFoot = base ? [] : standing.filter(({ index }) => !feet.some(({ letter }) => letter === index)).map(({ index }) => built[index].label);
  const footRings = built.map((_, index) => feet.filter((foot) => foot.letter === index).map((foot) => footRing(foot, ground)));
  const withoutFootWay: string[] = [];
  for (const foot of feet) {
    const way = wayTall >= 1.5 ? footWay(foot, ground, settings) : null;
    if (way) built[foot.letter].ways.push(way);
    else if (!built[foot.letter].room.isEmpty()) withoutFootWay.push(built[foot.letter].label);
  }
  const stands = standing.length ? lightStands(base ? { ...settings, stand: "whole" } : settings, { letters: standing, feet, ground, to: feetTo, way: { from: floor, to: floor + wayTall }, front }) : [];
  const standsWithoutScrews = settings.standScrews ? stands.filter(({ screws }) => !screws.length).length : 0;
  picture.stands = stands;
  picture.sockets = [...stands.map(({ box: { minX, maxX } }): LightRing => [[minX, ground], [maxX, ground], [maxX, ground + settings.standHeight], [minX, ground + settings.standHeight]]), ...footRings.flat()];

  // Between two letters both have it.
  picture.openings = [...new Set(built.flatMap((letter) => [...letter.openings, ...letter.ways]))];
  picture.holes = built.flatMap((_, index) => [...mountShapes[index].flatMap((shape) => tools.rings(shape)), ...cableRings[index]]);
  picture.holes.push(...plateMounts.flat());
  picture.base = [...(base ? tools.rings(base) : []), ...built.flatMap((letter) => [...letter.bridges, ...letter.lugs])];

  // The parts, put together.
  const parts: LightPart[] = [];
  const part = (role: LightPartRole, letter: number, layers: LightLayer[]) => {
    const solid = layers.filter((layer) => layer.rings.length);
    const added = solid.filter((layer) => layer.op === "add");
    if (!added.length) return;
    parts.push({ role, letter, label: letter < 0 ? "" : built[letter].label, layers: solid, bottom: Math.min(...added.map((layer) => layer.from)), top: Math.max(...added.map((layer) => layer.to)), box: boxOf(added.flatMap((layer) => layer.rings)) });
  };
  const add = (section: CrossSection | null, from: number, to: number): LightLayer => ({ op: "add", rings: section ? tools.rings(section) : [], from, to });
  /** All the ribs of a lip at once: they stand apart, and one layer is joined to it in one step. */
  const ribLayer = (rings: LightRing[], from: number, to: number): LightLayer => ({ op: "add", rings, from, to });
  const cut = (rings: LightRing[], from: number, to: number): LightLayer => ({ op: "cut", rings, from, to });
  const barred = (letter: Built) => Boolean(letter.tube) && settings.channelFloor === "bars" && settings.base === "letters";
  const backHoles = (index: number) => {
    // Channel lugs sit outside the channel room, so a thicker bar or stand foot overlapping a lug must be cut through too.
    const mountTop = Math.max(floor, built[index].lugs.length ? Math.max(LUG_HEIGHT, joined ? settings.baseThickness : 0, footRings[index].length ? feetTo : 0) : 0) + 0.5;
    const cableTop = Math.max(floor, built[index].lugs.length ? LUG_HEIGHT : 0) + 0.5;
    return [
      ...mountShapes[index].flatMap((shape) => tools.rings(shape)).map((ring) => cut([ring], -1, mountTop)),
      ...(barred(built[index]) ? [] : cableRings[index].map((ring) => cut([ring], -1, cableTop))),
    ];
  };
  const lugLayers = (letter: Built) => letter.lugs.map((ring): LightLayer => ({ op: "add", rings: [ring], from: 0, to: Math.min(depth, Math.max(floor, LUG_HEIGHT)) }));
  /** What is left out of the floor of a channel between its bars, its cable holes with it: each bar joins both walls. */
  const floorGaps = (index: number): LightLayer[] => {
    const letter = built[index];
    if (!letter.tube || !barred(letter)) return [];
    const long = 2 * halfChannel(settings) + settings.wall;
    const bars = letter.tube.lines.flatMap((line) => placesAlong(line, FLOOR_BARS_APART).map(({ x, z, way }) => stripRing({ x: x - (way[1] * long) / 2, z: z + (way[0] * long) / 2 }, { x: x + (way[1] * long) / 2, z: z - (way[0] * long) / 2 }, FLOOR_BAR)));
    // Their corners are rounded: two that met in a point would leave walls that hang together by a line.
    const gaps = tools.grown(tools.grown(tools.minus(tools.grown(letter.room, -Math.max(FLOOR_EDGE, settings.grip > 0 ? press + 0.3 : 0)), tools.from(bars, "NonZero")), -THIN / 2), THIN / 2);
    // A cable hole at the edge of a gap opens into it: no sliver stays between the two, nor a point where they meet.
    const open = tools.union([gaps, ...cableRings[index].map((ring) => tools.from([ring]))]);
    let through = tools.tidy(tools.grown(tools.grown(tools.grown(open, THIN / 2), -THIN), THIN / 2), 0.005);
    if (!through.isEmpty()) {
      // Where two channels merge into a wider room, a bar across one line can miss both walls and stay floating inside the gap.
      const walls = tools.minus(letter.region, letter.room);
      const detached = tools.pieces(tools.minus(letter.region, through)).filter((piece) => tools.common(piece, walls).isEmpty());
      if (detached.length) through = tools.tidy(tools.union([through, ...detached.map((piece) => tools.grown(piece, 0.05))]), 0.005);
    }
    return through.isEmpty() ? [] : [cut(tools.rings(through), -1, floor + 0.5)];
  };
  /** Small ribs on the walls of a channel, which press on the tube and keep it in. */
  const channelRibs = (letter: Built): LightLayer[] => {
    if (!letter.tube || !(settings.grip > 0)) return [];
    const centres = ribPlaces(letter.roomRings, press - ribRadius);
    const ribs = tools.common(tools.from(centres.map(({ x, z }) => circleRing(x, z, ribRadius)), "NonZero"), letter.region);
    // Where the floor is open at a cable hole no rib hangs over it.
    const clear = [...letter.openings, ...letter.ways, ...(barred(letter) ? cableRings[built.indexOf(letter)] : [])];
    const left = clear.length ? tools.minus(ribs, tools.grown(tools.from(clear, "NonZero"), 0.2)) : ribs;
    return left.isEmpty() ? [] : [add(tools.tidy(tools.opened(left, 0.4)), floor - 0.4 * Math.min(1, floor), depth - Math.min(RIB_LEAD, (depth - floor) / 2))];
  };
  const openingCuts = (letter: Built) => [...letter.openings.map((ring) => cut([ring], floor, floor + openingHeight)), ...letter.ways.map((ring) => cut([ring], floor, floor + wayTall))];
  const bridgeLayers = (letter: Built) => letter.bridges.map((ring): LightLayer => ({ op: "add", rings: [ring], from: 0, to: fused ? floor : Math.max(floor, 2) }));
  const guideLayers = (index: number): LightLayer[] => {
    const guide = guides[index];
    if (!guide || guide.isEmpty()) return [];
    const holes = [...mountShapes[index], ...cableRings[index].map((ring) => tools.from([ring]))];
    if (settings.guide === "mark") return [cut(tools.rings(guide), floor - Math.min(MARK_DEPTH, floor / 4), floor + 0.5)];
    const clear = holes.length ? tools.opened(tools.minus(guide, tools.grown(tools.union(holes), 1)), THIN) : guide;
    return clear.isEmpty() ? [] : [add(clear, floor - 0.3 * Math.min(1, floor), floor + Math.min(2, settings.stripHeight))];
  };
  /** A lip that stands in the room with the clearance all round, and the ribs on it that hold it there. */
  const lipOf = (letter: Built) => {
    // Its corners round, so they never touch the corner of a wall the printer rounds off.
    const outer = tools.tidy(tools.grown(tools.grown(letter.region, -(wall + clearance + THIN / 2)), THIN / 2));
    if (outer.isEmpty()) return null;
    const within = tools.opened(tools.grown(outer, -LIGHT_LIP_WALL), THIN);
    return { ring: tools.tidy(tools.minus(outer, within)), ribs: ribsOn(tools.rings(outer)) };
  };
  const press = clearance + settings.grip;
  const ribRadius = Math.max(RIB_RADIUS, press + 0.45);
  const ribsOn = (rings: readonly LightRing[]) => (settings.grip > 0 ? ribPlaces(rings, ribRadius - press).map(({ x, z }) => circleRing(x, z, ribRadius)) : []);

  const joined = base !== null;
  /** The housings, or the loose backs, of these letters as one body. */
  const lower = (indices: readonly number[]): LightLayer[] => {
    const some = indices.map((index) => built[index]);
    const under = joined ? [add(base, 0, settings.baseThickness)] : [];
    if (fused) {
      return [
        ...under,
        ...(plated ? [] : some.map((letter) => add(letter.region, 0, floor))),
        ...some.flatMap(bridgeLayers),
        // A bar thicker than the back would stand in the room of the strip.
        ...(joined && settings.baseThickness > floor ? some.map((letter) => cut(tools.rings(tools.grown(letter.region, clearance)), floor, settings.baseThickness + 1)) : []),
        ...(joined && settings.baseThickness > floor ? some.flatMap(openingCuts) : []),
        ...some.flatMap((letter) => {
          const found = lipOf(letter);
          if (!found) return [];
          // Without what an opening leaves of it that is thinner than a printer can make.
          const gaps = [...letter.openings, ...letter.ways];
          const clear = gaps.length ? tools.from(gaps, "NonZero") : null;
          const open = clear ? tools.tidy(tools.opened(tools.minus(found.ring, tools.grown(clear, 0.2)), LIGHT_LIP_WALL - 0.2)) : found.ring;
          return [
            add(open, floor - 0.4 * Math.min(1, floor), floor + lip),
            ribLayer(found.ribs.filter((ring) => !clear || tools.common(clear, tools.from([ring])).isEmpty()), floor - 0.4 * Math.min(1, floor), floor + lip - RIB_LEAD),
          ];
        }),
        ...indices.flatMap(guideLayers),
        ...indices.flatMap(backHoles),
        ...plateMounts.flat().map((ring) => cut([ring], -1, settings.baseThickness + 1)),
        // The plate carries the feet here: whole through it, and under the loose letters in front of it.
        ...(joined ? indices.flatMap((index) => footRings[index].flatMap((ring): LightLayer[] => {
          const under = built[index].box.maxZ + clearance + 0.3;
          return [{ op: "add", rings: [ring], from: 0, to: Math.min(floor, settings.baseThickness) }, { op: "add", rings: [ring.map(([x, z]): [number, number] => [x, Math.max(z, under)])], from: 0, to: feetTo }];
        })) : []),
        ...(joined ? some.flatMap((letter) => letter.ways.map((ring) => cut([ring], floor, floor + wayTall))) : []),
      ];
    }
    return [
      ...under,
      ...some.map((letter) => add(letter.region, 0, depth)),
      ...indices.flatMap((index) => footRings[index].map((ring): LightLayer => ({ op: "add", rings: [ring], from: 0, to: feetTo }))),
      ...some.flatMap(bridgeLayers),
      ...some.flatMap(lugLayers),
      ...some.map((letter) => cut(letter.roomRings, floor, depth + 1)),
      ...indices.flatMap(floorGaps),
      ...some.flatMap(channelRibs),
      ...some.flatMap((letter) => (letter.plate && !letter.plate.isEmpty() && !letter.room.isEmpty() ? [cut(tools.rings(tools.tidy(tools.grown(letter.region, -wall / 2))), depth - settings.coverThickness, depth + 1)] : [])),
      ...some.flatMap(openingCuts),
      ...indices.flatMap(guideLayers),
      ...indices.flatMap(backHoles),
      ...plateMounts.flat().map((ring) => cut([ring], -1, settings.baseThickness + 1)),
    ];
  };
  const everyLetter = built.map((_, index) => index);
  const under = channel ? "channel" : fused ? "back" : "housing";
  if (joined) part(under, -1, lower(everyLetter));
  else everyLetter.forEach((index) => part(under, index, lower([index])));
  built.forEach((letter, index) => {
    if (fused) {
      part("wall", index, [
        add(letter.region, floor, depth),
        ...(joined ? [] : footRings[index].flatMap((ring): LightLayer[] => [{ op: "add", rings: [ring], from: floor, to: depth }, add(tools.minus(tools.from([ring], "NonZero"), letter.region), depth, feetTo)])),
        cut(letter.roomRings, floor - 1, depth + 1),
        ...letter.openings.map((ring) => cut([ring], floor - 1, floor + openingHeight)),
        ...letter.ways.map((ring) => cut([ring], floor - 1, floor + wayTall)),
      ]);
      part("face", index, [add(letter.region, depth, depth + settings.coverThickness)]);
      return;
    }
    if (open) return;
    if (settings.cover === "in") {
      // A letter without room for light stays closed in front.
      if (letter.room.isEmpty()) return;
      const plate = letter.plate!;
      const from = depth - settings.coverThickness;
      part("cover", index, [add(plate, from, depth), ribLayer(ribsOn(tools.rings(plate)), from + 0.4 * settings.coverThickness, depth)]);
      return;
    }
    const found = lipOf(letter);
    const inside = depth + 0.4 * settings.coverThickness;
    part("cover", index, [
      add(letter.region, depth, depth + settings.coverThickness),
      ...(found ? [add(found.ring, depth - lip, inside), ribLayer(found.ribs, depth - lip + RIB_LEAD, inside)] : []),
    ]);
  });
  for (const { letter, box: { minX, maxX, minZ, maxZ }, layers } of stands) {
    parts.push({ role: "stand", letter, label: letter < 0 ? "" : built[letter].label, layers, bottom: minZ, top: maxZ, box: { minX, maxX: Math.max(maxX, ...layers.flatMap(({ op, turned, rings }) => (op === "add" && turned ? rings.flatMap((ring) => ring.map(([x]) => x)) : []))), minZ: ground, maxZ: ground + settings.standHeight } });
  }
  const ledgeWall = settings.cover === "in" && wall / 2 - clearance < LEDGE_LEAST - 1e-9 ? Math.ceil(20 * (clearance + LEDGE_LEAST) - 1e-6) / 10 : null;
  const box = boxOf(parts.flatMap(({ box: { minX, minZ, maxX, maxZ } }): LightRing[] => [[[minX, minZ], [maxX, maxZ]]]));
  return { problem: null, leastDepth, letters: fits, parts, picture, box, stripLength, tubes, withoutTube, lightRoom, ledgeWall, withoutMount, withoutCable, withoutThrough, withoutFootWay, withoutFoot, standsWithoutScrews };
}

/** The bar or the plate behind the letters. `bridges` gives the ways that join loose pieces. */
function baseUnder(tools: Tools, settings: LightLettersSettings, built: readonly Built[], bridges: (pieces: CrossSection[]) => LightRing[]): CrossSection {
  const letters = tools.union(built.map((letter) => letter.region));
  const { min, max } = letters.bounds();
  const { margin } = settings;
  if (settings.base === "plate") {
    const corner = Math.min(margin, 8);
    const inner: LightRing = [[min[0] - margin + corner, min[1] - margin + corner], [max[0] + margin - corner, min[1] - margin + corner], [max[0] + margin - corner, max[1] + margin - corner], [min[0] - margin + corner, max[1] + margin - corner]];
    return tools.tidy(tools.grown(tools.from([inner]), corner));
  }
  if (settings.base === "contour") {
    // Grown further than wanted and back again, the plate closes over the gaps between the letters, and between words.
    const filled = (section: CrossSection) => tools.from(tools.rings(section).filter((ring) => ringArea(ring) > 0));
    const closed = (section: CrossSection, extra: number) => (extra ? tools.grown(tools.grown(section, extra), -extra) : section);
    const wide = tools.tidy(filled(tools.grown(tools.tidy(letters, 0.01), margin)), 0.01);
    // How far is found on a rough outline, which is many times quicker; the plate itself is made of the true one.
    const rough = tools.tidy(wide, 0.1);
    for (let extra = 0; extra <= 4 * settings.height; extra = extra ? extra * 1.6 : 2) {
      if (tools.pieces(closed(rough, extra)).length > 1) continue;
      const plate = tools.tidy(filled(closed(wide, extra)), 0.005);
      if (tools.pieces(plate).length === 1) return plate;
    }
    return tools.tidy(filled(tools.grown(tools.hull(letters), margin)), 0.005);
  }
  // The bar: one for each line, at the level where it runs behind the most letters.
  const width = settings.barWidth;
  const bars: CrossSection[] = [];
  const spans: { from: number; to: number; z: number }[] = [];
  for (const line of new Set(built.map((letter) => letter.line))) {
    const row = built.filter((letter) => letter.line === line).sort((one, other) => one.box.minX - other.box.minX);
    const top = Math.min(...row.map(({ box }) => box.minZ));
    const bottom = Math.max(...row.map(({ box }) => box.maxZ));
    /** Where a bar at this level enters and leaves a letter; null where it does not run behind it across its whole width. */
    const across = (letter: Built, z: number) => {
      const rows = [-0.45, 0, 0.45].map((share) => crossingsAt(letter.rings, z + share * width));
      return rows.every((crossings) => crossings.length) ? { from: Math.max(...rows.map((crossings) => crossings[0])), to: Math.min(...rows.map((crossings) => crossings[crossings.length - 1])) } : null;
    };
    let best = { z: (top + bottom) / 2, score: -Infinity };
    for (let step = 0; step <= 40; step += 1) {
      const z = top + ((bottom - top) * step) / 40;
      const behind = row.filter((letter) => across(letter, z)).length;
      const ends = Number(Boolean(across(row[0], z))) + Number(Boolean(across(row[row.length - 1], z)));
      const score = 10 * behind + 6 * ends - Math.abs(z - (top + bottom) / 2) / Math.max(1, bottom - top);
      if (score > best.score) best = { z, score };
    }
    const first = across(row[0], best.z)?.from ?? (row[0].box.minX + row[0].box.maxX) / 2;
    const last = across(row[row.length - 1], best.z)?.to ?? (row[row.length - 1].box.minX + row[row.length - 1].box.maxX) / 2;
    const [from, to] = [Math.min(first, last), Math.max(first, last)];
    spans.push({ from, to, z: best.z });
    if (to - from > 1) bars.push(tools.from([stripRing({ x: from, z: best.z }, { x: to, z: best.z }, width)]));
  }
  // Several lines hang together by an upright bar where all of them are.
  if (spans.length > 1) {
    const from = Math.max(...spans.map((span) => span.from));
    const to = Math.min(...spans.map((span) => span.to));
    const x = (from + to) / 2;
    bars.push(tools.from([stripRing({ x, z: spans[0].z }, { x, z: spans[spans.length - 1].z }, width)]));
  }
  const bar = tools.union(bars);
  const loose: CrossSection[] = [];
  let carried = bars.length ? [bar] : [];
  for (const letter of built) {
    // A dot already hangs on its letter.
    for (const piece of letter.bridges.length ? tools.pieces(tools.union([letter.region, ...letter.bridges.map((ring) => tools.from([ring]))])) : letter.pieces) {
      if (bars.length && tools.common(piece, bar).area() > Math.min(12, 0.2 * piece.area())) carried.push(piece);
      else loose.push(piece);
    }
  }
  carried = carried.length ? [tools.union(carried)] : [];
  const ways = loose.length && carried.length + loose.length > 1 ? bridges([...carried, ...loose]) : [];
  return tools.tidy(tools.union([...bars, ...ways.map((ring) => tools.from([ring]))]));
}
