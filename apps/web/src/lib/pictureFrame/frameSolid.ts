import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { pictureFrameAcrossSamples, pictureFrameEdgeBreakClampBreaks, pictureFrameProfileBreaks, pictureFrameCornerRadius, pictureFrameCrossSection } from "./frameGeometry";
import { normalizePictureFrameSettings, pictureFrameDims, type PictureFrameSettings } from "./frameSettings";
import { pictureFrameHangerLayout, PICTURE_FRAME_KEYHOLE } from "./frameHangers";
import { pictureFrameKnuckleOutline, pictureFramePair, type PictureFrameHinge } from "./framePair";
import { pictureFrameTurnAlong, pictureFrameTurnBox, pictureFrameTurnLayout, pictureFrameTurnStops, PICTURE_FRAME_TURN, type PictureFrameTurnButton } from "./frameHolders";

export type FrameSolidFields = { settings?: PictureFrameSettings; width: number; height: number; depth: number };
type Point = { x: number; y: number; z: number };
const up = { x: 0, y: 1, z: 0 };

/** The display section, with a separate run at every change of slope. No small facets on the curved mouldings. */
function profileRuns(input: PictureFrameSettings) {
  const s = normalizePictureFrameSettings(input);
  const d = pictureFrameDims(s);
  const ts = pictureFrameAcrossSamples(s, d);
  const section = pictureFrameCrossSection(s, d, ts, d.faceWidth);
  const stops = new Set([0, 1, 2, section.length - 3, section.length - 2, section.length - 1]);
  const breaks = [
    s.edgeBreak / d.faceWidth,
    1 - s.edgeBreak / d.faceWidth,
    ...pictureFrameProfileBreaks(s.profile, d.faceWidth),
    ...pictureFrameEdgeBreakClampBreaks(s, d),
  ];
  // A ruled loft can reverse a symmetric run to shorten a diagonal. Split it at its extremum.
  if (s.profile === "channel" || s.profile === "bead") breaks.push(0.5);
  // Without an edge break the inner bead of ogee (0.8..1) and astragal (0.74..1) is symmetric too.
  if (s.edgeBreak === 0 && s.profile === "ogee") breaks.push(0.9);
  if (s.edgeBreak === 0 && s.profile === "astragal") breaks.push(0.875);
  for (const t of breaks) {
    const index = ts.findIndex((v) => Math.abs(v - t) < 1e-8);
    if (index >= 0) stops.add(index + 2);
  }
  section.push(section[0]);
  const runs: [number, number][][] = [];
  let start = 0;
  for (let i = 1; i < section.length; i++) {
    if (i !== section.length - 1 && !stops.has(i)) continue;
    const run = section.slice(start, i + 1);
    const [u, v] = run[0];
    const [x, y] = run[run.length - 1];
    const line = run.every(([a, b]) => Math.abs((a - u) * (y - v) - (b - v) * (x - u)) < 1e-8);
    runs.push(line ? [run[0], run[run.length - 1]] : run);
    start = i;
  }
  return runs;
}

/** Unify coplanar/same-domain faces only when OCCT keeps the resulting solid valid. */
function unified(cad: OcctKernel, own: OwnShape, shape: ShapeHandle) {
  const clean = own(cad.unifySameDomain(shape));
  return cad.isValid(clean) ? clean : shape;
}

/** All sections are in the editor's frame: the top bar is at negative z and the back is at y=0. */
export function pictureFrameSolid(cad: OcctKernel, fields: FrameSolidFields) {
  return withSolidHandles(cad, (own) => buildPictureFrameSolid(cad, own, fields));
}

function buildPictureFrameSolid(cad: OcctKernel, own: OwnShape, fields: FrameSolidFields) {
  const s = normalizePictureFrameSettings(fields.settings);
  const d = pictureFrameDims(s);
  const runs = profileRuns(s);
  const w = d.sightWidth / 2,
    h = d.sightHeight / 2;
  const faces: ShapeHandle[] = [];
  const at = (x: number, z: number, nx: number, nz: number) => runs.map((run) => run.map(([u, y]) => ({ x: x + u * nx, y, z: z + u * nz })));
  const edge = (points: Point[]) => (points.length === 2 ? own(cad.makeLineEdge(points[0], points[1])) : own(cad.interpolatePoints(points)));
  const wire = (points: Point[]) => own(cad.makeWire([edge(points)]));
  function pipe(section: Point[][], path: ShapeHandle) {
    const profile = own(cad.makeWire(section.map(edge)));
    const spine = own(cad.makeWire([path]));
    faces.push(own(cad.pipe(profile, spine)));
  }
  function rail(a: Point[][], b: Point[][]) {
    a.forEach((run, i) => {
      if (run.length === 2) {
        const points = [run[0], run[1], b[i][1], b[i][0]];
        const edges = points.map((p, j) => own(cad.makeLineEdge(p, points[(j + 1) % 4])));
        faces.push(own(cad.makeFace(own(cad.makeWire(edges)))));
      } else {
        faces.push(own(cad.loft([wire(run), wire(b[i])], false, true)));
      }
    });
  }
  function round(x: number, z: number, from: Point[][], angle: number) {
    const axis = { point: { x, y: 0, z }, direction: up };
    faces.push(own(cad.revolve(own(cad.makeWire(from.map(edge))), axis, angle)));
  }
  const bl = at(-w, h, -1, 1),
    br = at(w, h, 1, 1),
    tr = at(w, -h, 1, -1),
    tl = at(-w, -h, -1, -1);
  if (s.outline === "rect") {
    rail(bl, br);
    rail(br, tr);
    rail(tr, tl);
    rail(tl, bl);
  } else if (s.outline === "rounded") {
    const r = pictureFrameCornerRadius(s, d);
    const a = w - r,
      b = h - r;
    for (const sign of [-1, 1]) {
      const start = at(-sign * a, sign * h, 0, sign);
      const end = at(sign * a, sign * h, 0, sign);
      rail(start, end);
      round(sign * a, sign * b, end, Math.PI / 2);
      const side = at(sign * w, -sign * b, sign, 0);
      rail(at(sign * w, sign * b, sign, 0), side);
      round(sign * a, -sign * b, side, Math.PI / 2);
    }
  } else if (s.outline === "arch") {
    const r = Math.min(w, h * 1.2);
    const right = at(w, r - h, 1, 0),
      left = at(-w, r - h, -1, 0);
    rail(bl, br);
    rail(br, right);
    rail(left, bl);
    if (r === w) round(0, r - h, right, Math.PI);
    else {
      const arc = own(cad.makeEllipseArc({ x: 0, y: 0, z: r - h }, up, w, r, 0, Math.PI, { x: 1, y: 0, z: 0 }));
      pipe(right, arc);
    }
  } else {
    const major = w >= h ? at(w, 0, 1, 0) : at(0, h, 0, 1);
    const path = own(cad.makeEllipseArc(
      { x: 0, y: 0, z: 0 },
      up,
      Math.max(w, h),
      Math.min(w, h),
      0,
      2 * Math.PI,
      w >= h ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 },
    ));
    pipe(major, path);
  }
  const sewn = own(cad.sew(faces, 1e-5));
  const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
  if (shells.length !== 1) throw new Error("The picture frame is not a valid solid");
  let body = own(cad.makeSolid(shells[0]));
  if (cad.getVolume(body) < 0) body = own(cad.reverseShape(body));
  body = unified(cad, own, body);
  const pair = pictureFramePair(s);
  if (pair.kind !== "one") {
    let left = own(cad.translate(body, -pair.shift, 0, 0));
    if (pair.kind === "joined") {
      // Cut through the shared bar's middle; the right half is the left one's mirror image and meets it there.
      const beyond = { x: pair.outerWidth, y: d.height + 1, z: d.outerHeight };
      left = own(cad.cut(left, own(cad.makeBoxFromCorners({ x: 0, y: -1, z: -beyond.z }, beyond))));
    }
    let right = own(cad.mirror(left, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }));
    if (pair.hinge) {
      left = withKnuckles(cad, own, left, pair.hinge, "left");
      right = withKnuckles(cad, own, right, pair.hinge, "right");
    }
    body = pair.kind === "joined" ? unified(cad, own, own(cad.fuse(left, right))) : own(cad.makeCompound([left, right]));
  }
  // The head and the shank enter from below. Behind the lip the head can travel the full length.
  const { head, shank } = PICTURE_FRAME_KEYHOLE;
  for (const hole of pictureFrameHangerLayout(s).keyholes) {
    const { x, y, travel, lip, chamber } = hole;
    const slot = (diameter: number, from: number, to: number) => {
      const r = diameter / 2;
      const p = (dx: number, along: number) => ({ x: x + dx, y: from, z: -y - along });
      const rim = own(cad.makeWire([
        own(cad.makeArcEdge(p(-r, 0), p(0, -r), p(r, 0))),
        own(cad.makeLineEdge(p(r, 0), p(r, travel))),
        own(cad.makeArcEdge(p(r, travel), p(0, travel + r), p(-r, travel))),
        own(cad.makeLineEdge(p(-r, travel), p(-r, 0))),
      ]));
      return own(cad.extrude(own(cad.makeFace(rim)), 0, to - from, 0));
    };
    const bore = own(cad.makeCircleEdge({ x, y: -1, z: -y }, up, head / 2));
    const opening = own(cad.makeFace(own(cad.makeWire([bore]))));
    const cutter = own(cad.extrude(opening, 0, lip + 1.01, 0));
    body = own(cad.cut(body, cutter));
    body = own(cad.cut(body, slot(shank, -1, lip + 0.01)));
    body = unified(cad, own, own(cad.cut(body, slot(head, lip, lip + chamber))));
  }
  const turn = pictureFrameTurnLayout(s);
  if (turn.buttons.length) body = turnButtons(cad, own, body, turn.buttons, turn.heights);
  const top = Math.max(...runs.flat().map((p) => p[1]), pair.hinge ? pair.hinge.axis + pair.hinge.radius : 0);
  const sx = fields.width / pair.outerWidth,
    sy = fields.height / top,
    sz = fields.depth / d.outerHeight;
  return Math.max(Math.abs(sx - 1), Math.abs(sy - 1), Math.abs(sz - 1)) < 1e-6
    ? body
    : own(cad.generalTransform(body, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0]));
}

/** One frame of two with its knuckles of the hinge between them (Discussion #2883, framePair.ts), bored for the pin. */
function withKnuckles(cad: OcctKernel, own: OwnShape, frame: ShapeHandle, hinge: PictureFrameHinge, side: "left" | "right") {
  const sign = side === "right" ? 1 : -1;
  const { points, arc } = pictureFrameKnuckleOutline(hinge);
  const mine = hinge.knuckles.filter((knuckle) => knuckle.side === side);
  const knuckles = mine.map(({ from, to }) => {
    const p = ([x, y]: [number, number]) => ({ x: sign * x, y, z: -from });
    const edges = [own(cad.makeArcEdge(p(points[arc[0]]), p(points[arc[1] / 2]), p(points[arc[1]])))];
    for (let i = arc[1]; i < points.length; i += 1) edges.push(own(cad.makeLineEdge(p(points[i]), p(points[(i + 1) % points.length]))));
    return own(cad.extrude(own(cad.makeFace(own(cad.makeWire(edges)))), 0, 0, from - to));
  });
  const bores = mine.map(({ from, to }) => {
    const rim = own(cad.makeCircleEdge({ x: 0, y: hinge.axis, z: 1 - from }, { x: 0, y: 0, z: 1 }, side === "right" ? hinge.loose : hinge.tight));
    return own(cad.extrude(own(cad.makeFace(own(cad.makeWire([rim])))), 0, 0, from - to - 2));
  });
  const joined = own(cad.fuse(frame, own(cad.makeCompound(knuckles))));
  return unified(cad, own, own(cad.cut(joined, own(cad.makeCompound(bores)))));
}

/**
 * The turn buttons that hold the backing (Discussion #2883, frameHolders.ts): their pockets, pin holes, head chambers and
 * detent grooves cut into the frame, and the buttons as solids of their own beside it, the frame and they as a compound.
 * In the editor's frame: the generator's (x, y, z) is (x, z, -y).
 */
function turnButtons(cad: OcctKernel, own: OwnShape, frame: ShapeHandle, buttons: PictureFrameTurnButton[], h: ReturnType<typeof pictureFrameTurnLayout>["heights"]) {
  const k = PICTURE_FRAME_TURN;
  const at = (x: number, y: number, z: number) => ({ x, y: z, z: -y });
  const prism = (outline: [number, number][], z0: number, z1: number) => {
    const points = outline.map(([x, y]) => at(x, y, z0));
    const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
    return own(cad.extrude(own(cad.makeFace(wire)), 0, z1 - z0, 0));
  };
  // The bar: a stadium along (tx, ty) with true round ends.
  const bar = (button: PictureFrameTurnButton) => {
    const [tx, ty] = pictureFrameTurnAlong(button);
    const r = k.width / 2;
    const straight = button.half - r;
    const p = (along: number, across: number) => at(button.x + tx * along - ty * across, button.y + ty * along + tx * across, 0);
    const rim = own(cad.makeWire([
      own(cad.makeLineEdge(p(-straight, -r), p(straight, -r))),
      own(cad.makeArcEdge(p(straight, -r), p(straight + r, 0), p(straight, r))),
      own(cad.makeLineEdge(p(straight, r), p(-straight, r))),
      own(cad.makeArcEdge(p(-straight, r), p(-straight - r, 0), p(-straight, -r))),
    ]));
    return own(cad.extrude(own(cad.makeFace(rim)), 0, h.barTop, 0));
  };
  // Pocket, neck and head chamber revolved as one solid per button and fused with its 4 grooves, then cut in one pass.
  const cutters: ShapeHandle[] = [];
  const parts: ShapeHandle[] = [];
  const r1 = k.pin + (h.headTop - h.headStart);
  for (const button of buttons) {
    const { x, y } = button;
    const pocket = button.half + k.pocketPlay;
    const cavityPoints = [
      at(x, y, -1),
      at(x + pocket, y, -1),
      at(x + pocket, y, h.ceiling),
      at(x + h.hole, y, h.ceiling),
      at(x + h.hole, y, h.neckTop),
      at(x + h.chamberRadius, y, h.chamberTop),
      at(x, y, h.chamberTop),
    ];
    const cavityWire = own(cad.makeWire(cavityPoints.map((point, index) => own(cad.makeLineEdge(point, cavityPoints[(index + 1) % cavityPoints.length])))));
    const cavity = own(cad.revolve(own(cad.makeFace(cavityWire)), { point: at(x, y, 0), direction: up }, 2 * Math.PI));
    const grooves = pictureFrameTurnStops(button).map(([dx, dy]) =>
      prism(pictureFrameTurnBox(x + dx * h.detent, y + dy * h.detent, dx, dy, k.bumpLength + 2 * k.play, k.bumpWidth + 2 * k.play), h.ceiling - 0.01, h.grooveTop),
    );
    cutters.push(own(cad.fuse(cavity, own(cad.makeCompound(grooves)))));
    const [tx, ty] = pictureFrameTurnAlong(button);
    const partBase = bar(button);
    // The pin's shaft and head in one turn: up from inside the bar, out at 45 degrees, flat on top.
    const points = [at(x, y, h.barTop - 0.01), at(x + k.pin, y, h.barTop - 0.01), at(x + k.pin, y, h.headStart), at(x + r1, y, h.headTop), at(x, y, h.headTop)];
    const wire = own(cad.makeWire(points.map((point, index) => own(cad.makeLineEdge(point, points[(index + 1) % points.length])))));
    const pin = own(cad.revolve(own(cad.makeFace(wire)), { point: at(x, y, 0), direction: up }, 2 * Math.PI));
    const bump = prism(pictureFrameTurnBox(x + tx * h.detent, y + ty * h.detent, tx, ty, k.bumpLength, k.bumpWidth), h.barTop - 0.01, h.bumpTop);
    parts.push(unified(cad, own, own(cad.fuse(partBase, own(cad.makeCompound([pin, bump]))))));
  }
  const body = own(cad.cut(frame, cutters.length === 1 ? cutters[0] : own(cad.makeCompound(cutters))));
  return own(cad.makeCompound([unified(cad, own, body), ...parts]));
}
