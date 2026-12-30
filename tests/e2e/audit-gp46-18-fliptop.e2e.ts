import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { lidForSolid, normalizeLidOptions, flipTopPlan, flipTopThickness } from "@/lib/lidTool";

type Kernel = Awaited<ReturnType<typeof Module>>;
type Solid = ReturnType<Kernel["Manifold"]["cube"]>;

function openPot(kernel: Kernel, created: Solid[], radius: number, height: number, wall: number) {
  const keep = (s: Solid) => { created.push(s); return s; };
  const outer = keep(keep(kernel.Manifold.cylinder(height, radius, radius, 192)).rotate([-90, 0, 0]));
  const cavity = keep(keep(keep(kernel.Manifold.cylinder(height, radius - wall, radius - wall, 192)).rotate([-90, 0, 0])).translate([0, wall, 0]));
  return keep(outer.subtract(cavity));
}

function cutHingeStrip(kernel: Kernel, created: Solid[], lid: Solid, plan: { back: number; hingeLength: number; hingeWidth: number }, gap: number) {
  // Turn the cap upright onto the pot frame (180° about X) and centre on (0, *, 0), matching lidFlipTop.e2e.ts.
  const upright = lid.rotate([180, 0, 0]);
  const box = upright.boundingBox();
  const cx = (box.min[0] + box.max[0]) / 2;
  const cz = (box.min[2] + box.max[2]) / 2;
  const centred = upright.translate([-cx, -box.min[1], -cz]);
  created.push(upright, centred);
  const topY = centred.boundingBox().max[1];
  const half = plan.hingeWidth / 2;
  const strip = kernel.Manifold.cube([2 * half + gap, 1.4, 0.2])
    .translate([-half - gap / 2, topY - 0.5, -(plan.back + plan.hingeLength / 2) - 0.1]);
  created.push(strip);
  const separated = centred.subtract(strip);
  created.push(separated);
  const parts = separated.decompose().filter((p) => p.volume() > 0.01).sort((a, b) => b.volume() - a.volume());
  parts.forEach((p) => created.push(p));
  return parts;
}

function circleOutline(radius: number) {
  return [Array.from({ length: 128 }, (_, i) => {
    const a = (i / 128) * Math.PI * 2;
    return [radius * Math.cos(a), radius * Math.sin(a)] as [number, number];
  })];
}

describe("Audit gp46-18: flip-top hinge strip clearance and large-gap seat", () => {
  it("keeps the living-hinge strip inside the slot on small openings so the flap prints free of the plate", async () => {
    const kernel = await Module();
    kernel.setup();
    for (const [opening, gap] of [[4, 0.1], [4, 0.2], [4.5, 0.2]] as const) {
      const created: Solid[] = [];
      try {
        const pot = openPot(kernel, created, 20, 40, 2);
        const options = normalizeLidOptions({
          type: "screw",
          thickness: Math.max(2, flipTopThickness({ gap })),
          gap,
          wall: 1.6,
          threadPitch: 3,
          threadTurns: 2,
          flipTop: true,
          flipTopOpening: opening,
        });
        const res = lidForSolid(kernel, pot, options);
        if ("error" in res) throw new Error(JSON.stringify(res.error));
        created.push(res.lid, res.body);

        // One solid as printed (joined solely by the living-hinge strip).
        const printed = res.lid.decompose().filter((p) => p.volume() > 0.01);
        printed.forEach((p) => created.push(p));
        expect(printed, `printed opening=${opening} gap=${gap}`).toHaveLength(1);

        // Cutting across the middle of the 3 mm living-hinge strip must cleanly separate cap and flap.
        const plan = flipTopPlan(options, [0, 0], circleOutline(18));
        if ("error" in plan) throw new Error(plan.error.code);
        const parts = cutHingeStrip(kernel, created, res.lid, plan, gap);
        expect(parts, `separated opening=${opening} gap=${gap}`).toHaveLength(2);
      } finally {
        created.forEach((s) => { try { s.delete(); } catch {} });
      }
    }
  });

  it("keeps the flap wider than the opening at large gaps so it rests on the seat instead of falling through", async () => {
    const kernel = await Module();
    kernel.setup();
    const cases: Array<{ label: string; type: "screw" | "bayonet"; radius: number; gap: number; opening: number; pitch?: number }> = [
      { label: "screw gap=0.6 opening=10", type: "screw", radius: 30, gap: 0.6, opening: 10, pitch: 4 },
      { label: "bayonet gap=0.6 opening=16", type: "bayonet", radius: 40, gap: 0.6, opening: 16 },
      { label: "bayonet gap=0.8 opening=16", type: "bayonet", radius: 40, gap: 0.8, opening: 16 },
      { label: "bayonet gap=1.0 opening=4", type: "bayonet", radius: 40, gap: 1.0, opening: 4 },
      { label: "bayonet gap=1.0 opening=16", type: "bayonet", radius: 40, gap: 1.0, opening: 16 },
    ];
    for (const c of cases) {
      const created: Solid[] = [];
      try {
        const pot = openPot(kernel, created, c.radius, 50, 2.5);
        const options = normalizeLidOptions({
          type: c.type,
          thickness: flipTopThickness({ gap: c.gap }),
          gap: c.gap,
          wall: 2,
          threadPitch: c.pitch ?? 3,
          threadTurns: 2,
          flipTop: true,
          flipTopOpening: c.opening,
        });
        const res = lidForSolid(kernel, pot, options);
        if ("error" in res) throw new Error(`${c.label}: ${JSON.stringify(res.error)}`);
        created.push(res.lid, res.body);
        expect(res.flipTop, c.label).toBeDefined();
        expect(res.flipTop!.flap, `${c.label} flap diameter > opening`).toBeGreaterThan(c.opening + 0.1);

        const plan = flipTopPlan(options, [0, 0], circleOutline(c.radius - 2.5));
        if ("error" in plan) throw new Error(plan.error.code);
        const parts = cutHingeStrip(kernel, created, res.lid, plan, c.gap);
        expect(parts, `${c.label} separates into cap and flap`).toHaveLength(2);
        const [cap, flap] = parts;

        // At rest cap and flap have zero intersection; pushed downward, the flap hits the 45° seat stop.
        const restInter = cap.intersect(flap);
        created.push(restInter);
        expect(restInter.volume(), `${c.label} rest clearance`).toBeLessThan(1e-6);
        let maxSeatOverlap = 0;
        for (let dy = 0.2; dy <= options.thickness + 0.5; dy += 0.2) {
          const pushed = flap.translate([0, -dy, 0]);
          const inter = cap.intersect(pushed);
          maxSeatOverlap = Math.max(maxSeatOverlap, inter.volume());
          inter.delete();
          pushed.delete();
        }
        expect(maxSeatOverlap, `${c.label} seat stop volume`).toBeGreaterThan(0.05);
      } finally {
        created.forEach((s) => { try { s.delete(); } catch {} });
      }
    }
  });

  it("keeps ordinary flip-tops (gap <= 0.25, opening >= 6) completely unchanged", () => {
    const opening = circleOutline(28);
    const def = normalizeLidOptions({ type: "screw", thickness: 2, gap: 0.2, flipTop: true, flipTopOpening: 8 });
    const plan = flipTopPlan(def, [0, 0], opening);
    if ("error" in plan) throw new Error(plan.error.code);
    expect(flipTopThickness({ gap: 0.2 })).toBe(1.8);
    expect(plan.radius).toBeCloseTo(4.4, 12);
    expect(plan.back).toBeCloseTo(2.5, 12);
  });
});
