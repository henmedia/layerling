import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { profileArcPoint, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { PanelScaleArc, Point2D } from "@/lib/panelScale";

/*
 * Exact OCCT B-Rep solid for the panel scale (panelScale.ts, Discussion #2731).
 *
 * Pure serializable input (no Three.js or font dependency, safe inside the CAD worker):
 * - Ticks are exact extruded planar prisms (6 planar faces each).
 * - Optional connecting arc is an exact circular annular sector or ring (true cylindrical faces),
 *   fused with the ticks and unified so overlapping zones become one clean solid.
 * - Numbers arrive as the font's exact Bezier/line profile loops and are extruded via profileExtrusionSolid
 *   so every curved digit keeps true B-spline/Bezier side faces and planar caps.
 */

export type PanelScaleSolidFields = {
  height: number;
  ticks: Array<{ corners: Point2D[] }>;
  arc?: PanelScaleArc;
  glyphs: CadModifierProfileLoop[][];
  stretch?: [number, number, number];
};

function polygonLoop(points: Point2D[]): CadModifierProfileLoop {
  const [first, ...rest] = points;
  const segments: CadModifierProfileSegment[] = [...rest, first].map((p) => ({ kind: "line", x: p.x, z: p.z }));
  return { x: first.x, z: first.z, segments };
}

function circleLoop(cx: number, cz: number, r: number): CadModifierProfileLoop {
  const start = { x: cx + r, z: cz };
  return {
    ...start,
    segments: [{ kind: "arc", ...start, cx, cz, rx: r, rz: r, start: 0, end: Math.PI * 2 }],
  };
}

/** Splits an arc segment into pieces <= PI so every OCCT three-point arc is unambiguous. */
function arcSegments(
  cx: number,
  cz: number,
  r: number,
  start: number,
  end: number,
): CadModifierProfileSegment[] {
  const sweep = end - start;
  const pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI * 0.9)));
  const out: CadModifierProfileSegment[] = [];
  for (let i = 0; i < pieces; i += 1) {
    const a0 = start + (sweep * i) / pieces;
    const a1 = start + (sweep * (i + 1)) / pieces;
    const pt = profileArcPoint({ cx, cz, rx: r, rz: r }, a1);
    out.push({ kind: "arc", ...pt, cx, cz, rx: r, rz: r, start: a0, end: a1 });
  }
  return out;
}

function arcProfileLoops(arc: PanelScaleArc): CadModifierProfileLoop[] {
  if (arc.fullCircle) {
    return [circleLoop(arc.cx, arc.cz, arc.outerRadius), circleLoop(arc.cx, arc.cz, arc.innerRadius)];
  }
  const startOuter = profileArcPoint({ cx: arc.cx, cz: arc.cz, rx: arc.outerRadius, rz: arc.outerRadius }, arc.startAngle);
  const endInner = profileArcPoint({ cx: arc.cx, cz: arc.cz, rx: arc.innerRadius, rz: arc.innerRadius }, arc.endAngle);
  const startInner = profileArcPoint({ cx: arc.cx, cz: arc.cz, rx: arc.innerRadius, rz: arc.innerRadius }, arc.startAngle);
  const segments: CadModifierProfileSegment[] = [
    ...arcSegments(arc.cx, arc.cz, arc.outerRadius, arc.startAngle, arc.endAngle),
    { kind: "line", ...endInner },
    ...arcSegments(arc.cx, arc.cz, arc.innerRadius, arc.endAngle, arc.startAngle),
    { kind: "line", ...startOuter },
  ];
  // Sanity: end of inner return arc reaches startInner before closing to startOuter.
  void startInner;
  return [{ ...startOuter, segments }];
}

function buildPanelScaleSolid(cad: OcctKernel, own: OwnShape, fields: PanelScaleSolidFields): ShapeHandle {
  const { height, ticks, arc, glyphs } = fields;
  if (!Number.isFinite(height) || height <= 0) throw new Error("The panel scale has no height");

  const tickSolids: ShapeHandle[] = ticks.map((tick) =>
    own(profileExtrusionSolid(cad, { kind: "extrusion", loops: [polygonLoop(tick.corners)], height })),
  );

  const solids: ShapeHandle[] = [];
  if (arc) {
    const arcBody = own(profileExtrusionSolid(cad, { kind: "extrusion", loops: arcProfileLoops(arc), height }));
    const fused = tickSolids.length > 0 ? own(cad.fuseAll([arcBody, ...tickSolids])) : arcBody;
    const unified = own(cad.unifySameDomain(fused));
    const markSolids = cad.isSolid(unified) ? [unified] : cad.getSubShapes(unified, "solid").map(own);
    if (markSolids.length === 0) throw new Error("The panel scale arc could not be joined");
    solids.push(...markSolids);
  } else {
    solids.push(...tickSolids);
  }

  for (const loops of glyphs) {
    if (loops.length === 0) continue;
    solids.push(own(profileExtrusionSolid(cad, { kind: "extrusion", loops, height })));
  }

  if (solids.length === 0) throw new Error("The panel scale has no solids");
  const body = solids.length === 1 ? solids[0] : own(cad.makeCompound(solids));
  if (!fields.stretch) return body;
  const [sx, sy, sz] = fields.stretch;
  const stretched = applyCadTransform(cad, body, [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0]);
  return stretched === body ? body : own(stretched);
}

/** Exact B-Rep solid (or compound of solids) for a panel scale in its centered Y-up frame. */
export function panelScaleSolid(cad: OcctKernel, fields: PanelScaleSolidFields): ShapeHandle {
  return withSolidHandles(cad, (own) => buildPanelScaleSolid(cad, own, fields));
}
