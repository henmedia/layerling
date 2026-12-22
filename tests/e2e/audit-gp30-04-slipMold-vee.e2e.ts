import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { slipMold } from "@/lib/slipMold";

let k: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  k = await manifoldModule();
  k.setup();
});

function makeVessel(r = 35, h = 80) {
  const outside = new k.CrossSection([[[0, 0], [r, 0], [r * 1.15, h], [0, h]]] as any).revolve(64);
  const inside = new k.CrossSection([[[0, 5], [r - 4, 5], [r * 1.15 - 4, h + 1], [0, h + 1]]] as any).revolve(64);
  const solid = outside.subtract(inside);
  outside.delete();
  inside.delete();
  return solid;
}

function measureBreaches(wall: number, play: number) {
  const vessel = makeVessel(35, 80);
  const createdC: any[] = [];
  const createdP: any[] = [];
  try {
    const baseOpts = {
      sides: 2, base: true, baseSeam: 8, turn: 0,
      clayShrinkage: 0, plasterExpansion: 0, plaster: 20, spare: 15,
      keys: true, keySize: 10, keyFit: 0.3,
      caseWall: wall, clips: "printed" as const, fitTest: true,
      plate: [256, 256, 256] as [number, number, number], play, straps: false, spout: false, thickBase: true,
    };
    const outCases = slipMold(k, createdC, vessel, { ...baseOpts, make: "cases" });
    const outPlaster = slipMold(k, createdP, vessel, { ...baseOpts, make: "plaster" });
    const pUnion = k.Manifold.union(outPlaster.parts.map((p) => p.solid));
    const pBox = pUnion.boundingBox();
    const outerR = (pBox.max[0] - pBox.min[0]) / 2;

    const baseRings = outCases.parts.filter((p) => p.name === "baseRing");
    const brUnion = k.Manifold.union(baseRings.map((p) => p.solid));
    const brBox = brUnion.boundingBox();
    const shellOut = k.Manifold.cylinder(brBox.max[2] - brBox.min[2] - 0.02, outerR + 0.05, outerR + 0.05, 128).translate([0, 0, brBox.min[2] + 0.01]);
    const shellIn = k.Manifold.cylinder(brBox.max[2] - brBox.min[2], outerR + 0.001, outerR + 0.001, 128).translate([0, 0, brBox.min[2]]);
    const probe = shellOut.subtract(shellIn);
    const ringBreach = probe.subtract(brUnion).volume();

    const arcs = outCases.parts.filter((p) => p.name === "arc");
    const arcUnion = k.Manifold.union(arcs.map((p) => p.solid));
    const aBox = arcUnion.boundingBox();
    const aOut = k.Manifold.cylinder(aBox.max[2] - aBox.min[2] - 0.02, outerR + 0.05, outerR + 0.05, 128).translate([0, 0, aBox.min[2] + 0.01]);
    const aIn = k.Manifold.cylinder(aBox.max[2] - aBox.min[2], outerR + 0.001, outerR + 0.001, 128).translate([0, 0, aBox.min[2]]);
    const aProbe = aOut.subtract(aIn);
    const arcBreach = aProbe.subtract(arcUnion).volume();

    const frame1 = outCases.parts.find((p) => p.name === "frame" && p.number === 1)!;
    const zBot = aBox.min[2];
    const seamProbe = k.Manifold.cube([outerR - wall - 4, 0.05, 1.5]).translate([wall + 2, -0.05, zBot + 0.01]);
    const frameBreach = seamProbe.subtract(frame1.solid).volume();

    // Check back of frame seam wall (outer side y = -wall) at vertical arc-into-frame groove (x = outerR + wall/2, y in [-wall, -wall+0.05])
    const backProbe = k.Manifold.cube([0.8, 0.05, aBox.max[2] - zBot - 6]).translate([outerR + wall / 2 - 0.4, -wall + 0.001, zBot + 3]);
    const backBreach = backProbe.subtract(frame1.solid).volume();

    // Check tongue-vs-groove clearance: basePlate vs baseRing and arc vs frame must not overlap
    const basePlate = outCases.parts.find((p) => p.name === "basePlate")!;
    const plateRingOverlap = basePlate.solid.intersect(brUnion).volume();
    const arc1 = outCases.parts.find((p) => p.name === "arc" && p.number === 1)!;
    const arcFrameOverlap = arc1.solid.intersect(frame1.solid).volume();

    const singleBodies = outCases.parts
      .filter((p) => p.name !== "clips" && p.name !== "fitTest")
      .every((p) => {
        const d = p.solid.decompose();
        const count = d.filter((x: any) => x.volume() > 1e-4).length;
        d.forEach((x: any) => x.delete());
        return count === 1;
      });

    [pUnion, brUnion, shellOut, shellIn, probe, arcUnion, aOut, aIn, aProbe, seamProbe, backProbe].forEach((x) => x.delete());
    return { ringBreach, arcBreach, frameBreach, backBreach, plateRingOverlap, arcFrameOverlap, singleBodies };
  } finally {
    createdC.forEach((x) => x.delete?.());
    createdP.forEach((x) => x.delete?.());
    vessel.delete();
  }
}

describe("Audit gp30-04: slipMold V-groove does not punch through thin walls at high play", () => {
  it.each([
    [2.0, 0.6],
    [2.0, 1.0],
    [2.5, 1.0],
    [2.8, 1.0],
  ])("keeps inner and back walls sealed at wall=%s mm, play=%s mm", (wall, play) => {
    const res = measureBreaches(wall, play);
    expect(res.ringBreach).toBeLessThan(1e-4);
    expect(res.arcBreach).toBeLessThan(1e-4);
    expect(res.frameBreach).toBeLessThan(1e-4);
    expect(res.backBreach).toBeLessThan(1e-4);
    expect(res.plateRingOverlap).toBeLessThan(0.05);
    expect(res.arcFrameOverlap).toBeLessThan(0.05);
    expect(res.singleBodies).toBe(true);
  });

  it("leaves sound molds (wall=2.0/play=0.5, wall=4.0/play=0.25) sealed and intact (control)", () => {
    for (const [wall, play] of [[2.0, 0.5], [4.0, 0.25]]) {
      const res = measureBreaches(wall, play);
      expect(res.ringBreach).toBeLessThan(1e-4);
      expect(res.arcBreach).toBeLessThan(1e-4);
      expect(res.frameBreach).toBeLessThan(1e-4);
      expect(res.backBreach).toBeLessThan(1e-4);
      expect(res.plateRingOverlap).toBeLessThan(0.05);
      expect(res.arcFrameOverlap).toBeLessThan(0.05);
      expect(res.singleBodies).toBe(true);
    }
  });
});
