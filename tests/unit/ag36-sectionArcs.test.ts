import { describe, expect, it } from "vitest";
import { circlesOfLoop } from "@/lib/sectionMeasure";
import type { SectionLoop } from "@/lib/sectionSvg";

/**
 * An open outline: a true arc of radius 10 over `sweep` degrees in 5 degree steps, led into by `lead` corners on a
 * curve whose radius grows by `grow` per step away from the arc (tangent at the joint), then a straight run.
 */
function ledArc(lead: number, grow: number, sweep = 150): SectionLoop {
  const points: Array<{ u: number; v: number }> = [];
  const step = (5 * Math.PI) / 180;
  // Walk back from the arc's start (angle 0 on a circle round the origin), along a curve that opens up.
  const back: Array<{ u: number; v: number }> = [];
  let u = 10;
  let v = 0;
  let heading = Math.PI / 2; // tangent of the circle at angle 0, going counter-clockwise
  for (let k = 1; k <= lead; k += 1) {
    const radius = 10 + grow * k * k;
    const length = radius * step;
    heading -= step;
    u -= Math.cos(heading + step / 2) * length;
    v -= Math.sin(heading + step / 2) * length;
    back.push({ u, v });
  }
  // A straight run leading in.
  const last = back[back.length - 1] ?? { u: 10, v: 0 };
  for (let k = 1; k <= 6; k += 1) back.push({ u: last.u - Math.cos(heading) * 3 * k, v: last.v - Math.sin(heading) * 3 * k });
  points.push(...back.reverse());
  for (let angle = 0; angle <= sweep + 1e-9; angle += 5) {
    const a = (angle * Math.PI) / 180;
    points.push({ u: 10 * Math.cos(a), v: 10 * Math.sin(a) });
  }
  return { points, closed: false };
}

describe("arcs of a section outline led into by a curve (Antigravity round 36)", () => {
  // Before the fix the cases (5, 0.2) and (6, 0.05) lost the arc: the seed ran over it and failed at its start.
  it.each([
    [1, 0.05],
    [3, 0.1],
    [5, 0.2],
    [6, 0.05],
    [6, 0.5],
  ])("finds the arc after %i lead corners growing by %f", (lead, grow) => {
    const arcs = circlesOfLoop(ledArc(lead, grow));
    const hit = arcs.find((arc) => Math.hypot(arc.center.u, arc.center.v) < 0.1 && Math.abs(arc.radius - 10) < 0.1);
    expect(hit).toBeDefined();
  });
});
