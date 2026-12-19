import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { slipMold, type SlipOptions } from "@/lib/slipMold";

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
});
