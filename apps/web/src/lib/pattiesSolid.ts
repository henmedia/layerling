import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import {
  PATTIES_MIN_HEIGHT,
  pattiesBaseThickness,
  pattiesPlanOfShape,
  pattiesSettingsOfShape,
  type PattiesShapeFields,
} from "@/lib/pattiesGeometry";
import { pattiesLoopArea, pattiesTiltShift, type PattiesLoop } from "@/lib/pattiesPattern";

export type PattiesSolidFields = PattiesShapeFields & { width: number; height: number; depth: number };

/** Maximum figure openings and post-arc-smoothing edges sent to OCCT: keeps every default preset exact while bounding slow high-count plates. */
export const PATTIES_MAX_FIGURES = 250;
export const PATTIES_MAX_EDGES = 2200;

/** Count the edges a loop sends to OCCT after `arcEnd` collapses smooth circular runs into arcs. */
function loopEdgeCount(loop: PattiesLoop, smooth: boolean) {
  let edges = 0;
  for (let i = 0; i < loop.length; ) {
    i = smooth ? arcEnd(loop, i) : i + 1;
    edges += 1;
  }
  return edges;
}

/** Bound the number of openings and post-smoothing edges sent to OCCT. A plate can otherwise have 2500 figures. */
export function pattiesCanBuild(fields: PattiesSolidFields) {
  const settings = pattiesSettingsOfShape(fields);
  const height = Math.max(PATTIES_MIN_HEIGHT, fields.height);
  const plan = pattiesPlanOfShape(fields, fields.width, fields.depth, height);
  if (plan.outline.length < 3 || plan.figures.length > PATTIES_MAX_FIGURES) return false;
  let edges = loopEdgeCount(plan.outline, settings.outline === "round");
  if (edges > PATTIES_MAX_EDGES) return false;
  const smoothFigure = settings.pattern !== "motif";
  for (const loop of plan.figures) {
    if (loop.length < 3 || pattiesLoopArea(loop) <= 0) continue;
    edges += loopEdgeCount(loop, smoothFigure);
    if (edges > PATTIES_MAX_EDGES) return false;
  }
  return true;
}

/** Find a run of evenly spaced points on one circle. Leave sharp corners and short runs alone. */
function arcEnd(loop: PattiesLoop, start: number) {
  const n = loop.length;
  if (n - start < 4) return start + 1;
  const a = loop[start],
    b = loop[start + 1],
    c = loop[start + 2];
  const dx = b.x - a.x,
    dy = b.y - a.y,
    ex = c.x - b.x,
    ey = c.y - b.y;
  const length = dx * dx + dy * dy;
  if (length < 1e-14) return start + 1;
  const cos = (dx * ex + dy * ey) / length,
    sin = (dx * ey - dy * ex) / length;
  if (cos < 0.92 || Math.abs(sin) < 1e-5 || Math.abs(cos * cos + sin * sin - 1) > 1e-7) return start + 1;
  // Sagitta of a chord on that circle. Keep the original segments on coarser or deliberately polygonal outlines.
  if ((Math.sqrt(length) * Math.tan(Math.abs(Math.atan2(sin, cos)) / 4)) / 2 > 0.03001) return start + 1;
  let end = start + 2;
  for (; end < n; end++) {
    const prev = loop[end - 1],
      here = loop[end],
      next = loop[(end + 1) % n];
    const x = here.x - prev.x,
      y = here.y - prev.y;
    if (Math.hypot(next.x - here.x - x * cos + y * sin, next.y - here.y - y * cos - x * sin) > 1e-7) break;
  }
  return end - start >= 4 ? end : start + 1;
}

/** Straight holes go into one planar face. A relief has one common face and only its floors and walls differ. */
export function pattiesSolid(cad: OcctKernel, fields: PattiesSolidFields) {
  return withSolidHandles(cad, (own) => buildPattiesSolid(cad, own, fields));
}

function buildPattiesSolid(cad: OcctKernel, own: OwnShape, fields: PattiesSolidFields) {
  const settings = pattiesSettingsOfShape(fields);
  const height = Math.max(PATTIES_MIN_HEIGHT, fields.height);
  const plan = pattiesPlanOfShape(fields, fields.width, fields.depth, height);
  const figures = plan.figures.filter((loop) => loop.length >= 3 && pattiesLoopArea(loop) > 0);
  const mode = figures.length ? settings.mode : "stencil";
  const shift = pattiesTiltShift({ mode, tilt: settings.tilt }, height);
  const step = pattiesBaseThickness(settings, height);
  const ring = (loop: PattiesLoop, y: number, dz = 0) => {
    const p = (i: number) => ({ x: loop[i % loop.length].x, y, z: -loop[i % loop.length].y + dz });
    const edges: ShapeHandle[] = [];
    for (let i = 0; i < loop.length; ) {
      const smooth = loop === plan.outline ? settings.outline === "round" : settings.pattern !== "motif";
      const end = smooth ? arcEnd(loop, i) : i + 1;
      if (end - i === loop.length) {
        const a = p(0);
        const mid = loop.reduce((m, q) => ({ x: m.x + q.x / loop.length, z: m.z - q.y / loop.length }), { x: 0, z: dz });
        edges.push(own(cad.makeCircleEdge({ ...mid, y }, { x: 0, y: 1, z: 0 }, Math.hypot(mid.x - a.x, mid.z - a.z))));
      } else if (end > i + 1) edges.push(own(cad.makeArcEdge(p(i), p((i + end) >> 1), p(end))));
      else edges.push(own(cad.makeLineEdge(p(i), p(end))));
      i = end;
    }
    return own(cad.makeWire(edges));
  };
  if (mode === "pieces") {
    const pieces = figures.map((loop) => own(cad.extrude(own(cad.makeFace(ring(loop, 0, shift / 2))), 0, height, -shift)));
    return pieces.length === 1 ? pieces[0] : own(cad.makeCompound(pieces));
  }
  const holes = (wire: ShapeHandle, loops: ShapeHandle[]) => {
    const face = own(cad.makeFace(wire));
    return loops.length ? own(cad.addHolesInFace(face, loops)) : face;
  };
  if (mode === "stencil" && !shift) {
    const pierced = holes(
      ring(plan.outline, 0),
      figures.map((loop) => ring(loop, 0)),
    );
    return own(cad.extrude(pierced, 0, height, 0));
  }
  const bottom = ring(plan.outline, 0);
  const level = mode === "raised" ? step : height;
  const around = figures.map((loop) => ring(loop, level, -shift / 2));
  const other = mode === "stencil" ? 0 : mode === "raised" ? height : step;
  const caps = figures.map((loop) => ring(loop, other, shift / 2));
  const faces = [
    own(cad.extrude(bottom, 0, level, 0)),
    holes(ring(plan.outline, level), around),
    ...around.map((loop) => own(cad.extrude(loop, 0, other - level, shift))),
    ...(mode === "stencil" ? [holes(bottom, caps)] : [own(cad.makeFace(bottom)), ...caps.map((w) => own(cad.makeFace(w)))]),
  ];
  const sewn = own(cad.sew(faces, 1e-6));
  const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
  if (shells.length !== 1) throw new Error("The pattern plate is not a valid solid");
  const body = own(cad.makeSolid(shells[0]));
  return cad.getVolume(body) < 0 ? own(cad.reverseShape(body)) : body;
}

/** Many small pockets cost the offset kernel seconds even to refuse. Keep the low-complexity plates. */
export function pattiesCanHollow(fields: PattiesSolidFields) {
  const settings = pattiesSettingsOfShape(fields);
  const plan = pattiesPlanOfShape(fields, fields.width, fields.depth, fields.height);
  return (
    !settings.tilt &&
    settings.mode === "stencil" &&
    plan.figures.length <= 16 &&
    plan.figures.reduce((n, loop) => n + loop.length, plan.outline.length) <= 460
  );
}
