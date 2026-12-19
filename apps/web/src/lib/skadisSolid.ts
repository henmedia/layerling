import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { SkadisCadHook } from "@/lib/skadisGeometry";

/** A wall hook, standing on y = 0. A tab meets the plate with an actual quarter cylinder. */
export function skadisHookSolid(cad: OcctKernel, fields: SkadisCadHook) {
  return withSolidHandles(cad, (own) => buildSkadisHookSolid(cad, own, fields));
}

function buildSkadisHookSolid(cad: OcctKernel, own: OwnShape, { arm, hooks, fillets, radius, arms }: SkadisCadHook) {
  const { width, height, plateBack, front, style, reach, thickness: t, inner, tip } = arm;
  const end = front + reach;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
    own(cad.makeBoxFromCorners({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }));
  const pieces = [box(-width / 2, width / 2, 0, height, plateBack, front)];
  for (const { x0, x1, y0, y1, z0, z1 } of hooks) pieces.push(box(x0, x1, y0, y1, z0, z1));

  // The material between a square inside corner and its arc. The arm is on the other side of the plate.
  function root(x0: number, x1: number, y: number, z: number, r: number, side: number) {
    if (r <= 1e-6) return;
    const a = { x: x0, y, z: z + side * r };
    const b = { x: x0, y: y + r, z };
    const corner = { x: x0, y, z };
    const mid = r * (1 - Math.SQRT1_2);
    const arc = own(cad.makeArcEdge(a, { x: x0, y: y + mid, z: z + side * mid }, b));
    const boundary = own(cad.makeWire([arc, own(cad.makeLineEdge(b, corner)), own(cad.makeLineEdge(corner, a))]));
    const face = own(cad.makeFace(boundary));
    pieces.push(own(cad.extrude(face, x1 - x0, 0, 0)));
  }
  for (const { x0, x1, y, z, r } of fillets) root(x0, x1, y, z, r, -1);

  if (style === "pins") {
    const { knobLength, pinY, knob } = arm;
    for (const x of arm.pinXs) {
      pieces.push(own(cad.translate(own(cad.makeCylinder(t / 2, reach - knobLength)), x, pinY, front)));
      pieces.push(own(cad.translate(own(cad.makeCylinder(knob / 2, knobLength)), x, pinY, end - knobLength)));
    }
  }
  for (const [x0, x1] of arms) {
    if (style === "j") {
      const outer = inner + t,
        bend = end - outer;
      const at = (z: number, y: number) => ({ x: x0, y, z });
      const arc = (r: number, reverse: boolean) => {
        const a = at(bend, outer - r),
          b = at(bend + r, outer);
        return own(cad.makeArcEdge(reverse ? b : a, at(bend + r * Math.SQRT1_2, outer - r * Math.SQRT1_2), reverse ? a : b));
      };
      const edges: ShapeHandle[] = [];
      const line = (z: number, y: number, z1: number, y1: number) => {
        if (Math.hypot(z - z1, y - y1) > 1e-7) edges.push(own(cad.makeLineEdge(at(z, y), at(z1, y1))));
      };
      line(front, 0, bend, 0);
      edges.push(arc(outer, false));
      line(end, outer, end, outer + tip);
      line(end, outer + tip, end - t, outer + tip);
      line(end - t, outer + tip, end - t, outer);
      edges.push(arc(inner, true));
      line(bend, t, front, t);
      line(front, t, front, 0);
      const face = own(cad.makeFace(own(cad.makeWire(edges))));
      pieces.push(own(cad.extrude(face, x1 - x0, 0, 0)));
      root(x0, x1, t, front, Math.min(radius, bend - front, height - t), 1);
    } else {
      pieces.push(box(x0, x1, 0, t, front, end));
      const raised = style !== "fork" && tip > 1e-6;
      const r = Math.min(radius, height - t, raised ? (reach - t) / 2 : reach);
      root(x0, x1, t, front, r, 1);
      if (raised) {
        pieces.push(box(x0, x1, t, t + tip, end - t, end));
        root(x0, x1, t, end - t, Math.min(r, tip), -1);
      }
    }
  }
  const joined = own(cad.unifySameDomain(own(cad.fuseAll(pieces))));
  const solids = cad.isSolid(joined) ? [joined] : cad.getSubShapes(joined, "solid").map(own);
  if (solids.length !== 1) throw new Error("The wall hook is not a valid solid");
  return solids[0];
}
