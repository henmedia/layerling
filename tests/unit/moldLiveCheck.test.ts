import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import {
  MOLD_DEFAULTS, MOLD_SHEET_SETTINGS, moldForSolid, moldSheetFor, normalizeMoldOptions,
  type MoldFigures, type MoldOptions, type MoldRatingMemo,
} from "@/lib/moldTool";

/*
 * The mold panel's live check does less on every change (Discussion #2232): the ratings of a master's directions are
 * kept from one check to the next, and the settings of the mixing sheet are worked out without a check. None of it may
 * change what a check says. The master the worker keeps is in tests/e2e/moldKeptMaster.e2e.ts.
 */

type Solid = { delete?: () => void };
const kernelPromise = (async () => {
  const manifold = await Module();
  manifold.setup();
  return manifold;
})();
type Kernel = Awaited<typeof kernelPromise>;
type Keep = <S extends Solid>(value: S) => S;

async function withKernel<T>(run: (kernel: Kernel, keep: Keep) => T) {
  const kernel = await kernelPromise;
  const created: Solid[] = [];
  const keep = <S extends Solid>(value: S) => (created.push(value), value);
  try {
    return run(kernel, keep);
  } finally {
    created.forEach((value) => value.delete?.());
  }
}

/** A block 30 x 20 x 10 with a dome on it, handed over in the scene's frame (y up) as in the mold tool's other tests. */
function figure(kernel: Kernel, keep: Keep) {
  const { Manifold } = kernel;
  const base = keep(Manifold.cube([30, 20, 10], true).translate([0, 0, 5]));
  const ball = keep(keep(keep(Manifold.sphere(9, 48)).trimByPlane([0, 0, 1], 0)).translate([0, 0, 10]));
  return keep(keep(base.add(ball)).rotate([-90, 0, 0]));
}

function check(kernel: Kernel, body: Solid, options: Partial<MoldOptions>, keep: Keep, memo?: MoldRatingMemo) {
  const result = moldForSolid(kernel, body as never, normalizeMoldOptions({ ...MOLD_DEFAULTS, ...options, output: "assembled" }), false, memo);
  if ("error" in result) throw new Error(`${result.error} ${result.message ?? ""}`);
  result.parts.forEach((part) => keep(part.solid));
  return result;
}

describe("the ratings kept between two checks of a mold", () => {
  it("rates each direction once and says the same as a check without them", async () => {
    await withKernel((kernel, keep) => {
      const body = figure(kernel, keep);
      const memo: MoldRatingMemo = new Map();
      const first = check(kernel, body, { kind: "twoPart" }, keep, memo);
      expect(Array.from(memo.keys()).filter((key) => key.startsWith("faces|"))).toHaveLength(3);
      const kept = new Map(memo);

      // A wall, the keys and the sprue change the mold, not how the master comes out of it: no direction is rated again.
      const changed: Partial<MoldOptions> = { kind: "twoPart", wall: 9, keySize: 5, sprueDiameter: 9, vents: false };
      const second = check(kernel, body, changed, keep, memo);
      expect(memo.size).toBe(kept.size);
      kept.forEach((rating, key) => expect(memo.get(key)).toBe(rating));
      const fresh = check(kernel, body, changed, keep);
      expect(second.analysis).toEqual(fresh.analysis);
      expect(second.warnings).toEqual(fresh.warnings);
      expect(second.mix).toEqual(fresh.mix);
      expect(first.analysis?.ratings).toEqual(fresh.analysis?.ratings);
    });
  });

  it("rates anew what a rating depends on: the parting asked for and the draft limit", async () => {
    await withKernel((kernel, keep) => {
      const body = figure(kernel, keep);
      const memo: MoldRatingMemo = new Map();
      check(kernel, body, { kind: "twoPart" }, keep, memo);
      const set: Partial<MoldOptions> = { kind: "twoPart", autoParting: false, parting: 20, draftLimit: 5 };
      const second = check(kernel, body, set, keep, memo);
      expect(memo.size).toBe(6);
      const fresh = check(kernel, body, set, keep);
      expect(second.analysis).toEqual(fresh.analysis);
      expect(second.parting).toBe(20);
    });
  });

  it("keeps the two cases' ratings too, and lets the least lately used go", async () => {
    await withKernel((kernel, keep) => {
      const body = figure(kernel, keep);
      const memo: MoldRatingMemo = new Map();
      const halves = check(kernel, body, { kind: "halves" }, keep, memo);
      expect(memo.size).toBe(3);
      expect(halves.analysis).toEqual(check(kernel, body, { kind: "halves" }, keep).analysis);
      // A free direction dragged round is a new rating at every rest; the three fixed ones are asked for each time and stay.
      for (let turn = 0; turn < 12; turn += 1) check(kernel, body, { kind: "twoPart", direction: "free", openTilt: 30, openTurn: turn * 10 }, keep, memo);
      expect(memo.size).toBe(8);
      for (const axis of ["z", "x", "y"]) expect(Array.from(memo.keys()).some((key) => key.startsWith(`faces|${axis}|`))).toBe(true);
    });
  });
});

describe("the mixing sheet without a check", () => {
  it("names the settings that change nothing of the mold", () => {
    expect([...MOLD_SHEET_SETTINGS].sort()).toEqual(["allowance", "density", "mixA", "mixB", "price"]);
  });

  it("gives the sheet and the weight a check with the new settings would give", async () => {
    await withKernel((kernel, keep) => {
      const body = figure(kernel, keep);
      for (const kind of ["twoPart", "box", "halves", "tray"] as const) {
        const before = check(kernel, body, { kind }, keep);
        const figures: MoldFigures = { volume: before.volume, mix: before.mix ?? null, warnings: before.warnings };
        const now = normalizeMoldOptions({ ...MOLD_DEFAULTS, kind, density: 1.6, allowance: 25, mixA: 100, mixB: 70, price: 32 });
        const after = check(kernel, body, now, keep);
        const sheet = moldSheetFor(before.analysis ?? null, figures, now);
        expect(sheet.figures?.mix?.material).toBe(after.mix?.material);
        for (const field of ["volume", "totalG", "aG", "bG", "cost", "allowance"] as const) expect(sheet.figures?.mix?.[field], `${kind} ${field}`).toBeCloseTo(after.mix?.[field] as number, 6);
        expect(sheet.figures?.warnings).toBe(figures.warnings);
        if (after.analysis) expect(sheet.analysis?.weightG).toBeCloseTo(after.analysis.weightG, 6);
        else expect(sheet.analysis).toBeNull();
        // The mold itself is the same: the settings of the sheet need no check.
        expect(after.volume).toBeCloseTo(before.volume, 9);
        expect(after.analysis?.ratings).toEqual(before.analysis?.ratings);
      }
      expect(moldSheetFor(null, null, normalizeMoldOptions(MOLD_DEFAULTS))).toEqual({ figures: null, analysis: null });
    });
  });
});
