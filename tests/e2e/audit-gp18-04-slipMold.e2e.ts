import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { slipMold, slipReportForMcp, type SlipOptions } from "@/lib/slipMold";

describe("audit gp18-04: slipMold regressions", () => {
  it("keeps split and shallow base rings non-empty when vertical tongue room is <= 0", async () => {
    const k = await Module();
    k.setup();

    // Case A: wide dish with baseSeam=0, plaster=4, small plate -> baseRing splits across with topFree=false,
    // so tongueFrom = bottom+2, tongueTo = top-2 => tongueTo - tongueFrom === 0.
    {
      const dish = k.Manifold.cylinder(30, 65, 70, 48);
      const created: { delete?: () => void }[] = [];
      const opts: SlipOptions = {
        sides: 2, base: true, baseSeam: 0, turn: 0, clayShrinkage: 0, plasterExpansion: 0,
        plaster: 4, spare: 10, keys: false, keySize: 4, keyFit: 0.2, make: "cases",
        caseWall: 3, plate: [120, 120, 0], play: 0.25, straps: false, spout: false,
      };
      const res = slipMold(k, created, dish, opts);
      const baseRings = res.parts.filter((p) => p.name === "baseRing");
      expect(baseRings.length).toBeGreaterThanOrEqual(4);
      for (const ring of baseRings) {
        expect(ring.solid.isEmpty(), `${ring.name}${ring.number}-p${ring.piece}`).toBe(false);
        expect(ring.solid.volume(), `${ring.name}${ring.number}-p${ring.piece}`).toBeGreaterThan(0);
      }
      created.forEach((c) => c.delete?.());
      dish.delete();
    }

    // Case B: flat vessel (h=2..3 mm) with spare=0, plaster=3, base=true -> z1 - z0 <= 2 in ringCase,
    // so endZ - startZ <= 0 on baseRing1.
    for (const h of [1, 2, 3]) {
      const tile = k.Manifold.cylinder(h, 30, 30, 48);
      const created: { delete?: () => void }[] = [];
      const opts: SlipOptions = {
        sides: 2, base: true, baseSeam: 0, turn: 0, clayShrinkage: 0, plasterExpansion: 0,
        plaster: 3, spare: 0, keys: false, keySize: 4, keyFit: 0.2, make: "cases",
        caseWall: 2, plate: [256, 256, 0], play: 0.25, straps: false, spout: false,
      };
      const res = slipMold(k, created, tile, opts);
      for (const part of res.parts) {
        expect(part.solid.isEmpty(), `h=${h} ${part.name}${part.number}`).toBe(false);
        expect(part.solid.volume(), `h=${h} ${part.name}${part.number}`).toBeGreaterThan(0);
      }
      created.forEach((c) => c.delete?.());
      tile.delete();
    }
  });

  it("caps optimal baseSeam at seamCap so applying optimal always yields report.ok === true", async () => {
    const k = await Module();
    k.setup();
    // tall = 10, footH = 2.4 -> foot = 2.5; spare = 0 (spout = true) -> high = 10, seamCap = 6.
    // Vertical band at z = 6.1..7.2 locks a 1-side drop-out once seamZ is clamped to 6.
    const out = new k.CrossSection([[
      [0, 2.4], [22, 2.4], [24, 0], [30, 0], [30, 6.1], [30, 7.2], [38, 10], [0, 10],
    ]] as any).revolve(48);
    const inn = new k.CrossSection([[
      [0, 4.5], [20, 4.5], [34, 11], [0, 11],
    ]] as any).revolve(48);
    const vessel = out.subtract(inn);
    out.delete();
    inn.delete();

    const created: { delete?: () => void }[] = [];
    const opts: SlipOptions = {
      sides: 2, base: false, baseSeam: 0, turn: 0, clayShrinkage: 0, plasterExpansion: 0,
      plaster: 15, spare: 0, keys: false, keySize: 8, keyFit: 0.3, make: "plaster",
      spout: true, straps: false,
    };
    const res = slipMold(k, created, vessel, opts);
    expect(res.report.optimal).not.toBeNull();
    const applied = slipMold(k, created, vessel, { ...opts, ...res.report.optimal! });
    expect(applied.report.ok).toBe(true);
    expect(applied.report.flags.some((f) => f.kind === "locks")).toBe(false);
    created.forEach((c) => c.delete?.());
    vessel.delete();
  });

  it("reports finite 0 for piece.from and piece.to when stuckMm2 is 0 (including MCP JSON)", async () => {
    const k = await Module();
    k.setup();
    const cup = new k.CrossSection([[[0, 0], [25, 0], [35, 60], [0, 60]]] as any).revolve(48);
    const created: { delete?: () => void }[] = [];
    const res = slipMold(k, created, cup, {
      sides: 2, base: false, baseSeam: 0, turn: 0, clayShrinkage: 10, plasterExpansion: 0.21,
      plaster: 20, spare: 20, keys: false, keySize: 10, keyFit: 0.3, make: "plaster",
      straps: false, spout: false,
    });
    expect(res.report.ok).toBe(true);
    const mcp = JSON.parse(JSON.stringify(slipReportForMcp(res.report)));
    for (const piece of res.report.pieces) {
      expect(piece.stuckMm2).toBe(0);
      expect(piece.from).toBe(0);
      expect(piece.to).toBe(0);
    }
    for (const piece of mcp.pieces) {
      expect(piece.from).toBe(0);
      expect(piece.to).toBe(0);
    }
    created.forEach((c) => c.delete?.());
    cup.delete();
  });
});
