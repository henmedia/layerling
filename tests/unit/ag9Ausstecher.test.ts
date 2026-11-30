import { createHash } from "node:crypto";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { cookieCutterBridges, unitedFootprint } from "@/lib/cookieCutter";
import type { SketchProfile } from "@/types/layerling";

/*
 * The cookie cutter's quick paths and what it leaves alive in the kernel. The bridges look only at the nearest sides of an
 * outline and only at the sides near a bar, instead of sorting and testing every side; they have to stay exactly the ones
 * the plain search gave, also where several sides are equally near. And the footprint of several bodies frees every
 * section it made when a later one, or the union, fails.
 */

type Ring = Array<[number, number]>;

function sketch(rings: Ring[]): SketchProfile {
  const profile: SketchProfile = { points: [], segments: [] };
  rings.forEach((ring, ringIndex) => {
    ring.forEach(([x, z], index) => {
      profile.points.push({ id: `r${ringIndex}-${index}`, x, z, mode: "corner" });
      profile.segments.push({ id: `t${ringIndex}-${index}`, startId: `r${ringIndex}-${index}`, endId: `r${ringIndex}-${(index + 1) % ring.length}`, kind: "line" });
    });
  });
  return profile;
}

const box = (cx: number, cz: number, half: number): Ring => [[cx - half, cz - half], [cx + half, cz - half], [cx + half, cz + half], [cx - half, cz + half]];

/** A ring with stepped corners on whole and quarter millimetres, `steps` short sides to a corner: no sines, so the same on every machine. */
function stepped(cx: number, cz: number, half: number, steps: number, cut: number): Ring {
  const ring: Ring = [];
  const corner = (sx: number, sz: number, firstAlongX: boolean) => {
    for (let step = 0; step <= steps; step += 1) {
      const along = (cut * step) / steps;
      const across = cut - along;
      const lift = (step % 2) * 0.25;
      ring.push(firstAlongX ? [cx + sx * (half - across), cz + sz * (half - along + lift)] : [cx + sx * (half - along + lift), cz + sz * (half - across)]);
    }
  };
  corner(1, -1, true);
  corner(1, 1, false);
  corner(-1, 1, true);
  corner(-1, -1, false);
  return ring;
}

const digest = (profile: SketchProfile | null) => createHash("sha1").update(JSON.stringify(profile)).digest("hex").slice(0, 16);
const bars = (profile: SketchProfile | null) => (profile ? profile.points.length / 4 : 0);

describe("cookie cutter bridges: the quick search gives the plain search's bars", () => {
  it("takes the same of several equally near sides: a square hole in the middle of a square, and beside it", () => {
    // Every corner of the hole is as far from two sides of the outline, every side as far from the one across.
    const middle = cookieCutterBridges(sketch([box(0, 0, 20), box(0, 0, 6)]), 1.2, 2, 4);
    expect(bars(middle)).toBe(EXPECTED.middle.bars);
    expect(digest(middle)).toBe(EXPECTED.middle.digest);
    const beside = cookieCutterBridges(sketch([box(0, 0, 20), box(-8, 0, 3), box(0, 0, 3), box(8, 0, 3)]), 1.2, 2, 2);
    expect(bars(beside)).toBe(EXPECTED.beside.bars);
    expect(digest(beside)).toBe(EXPECTED.beside.digest);
  });

  it("gives the same bars for long outlines, where the sides are sorted into a grid", () => {
    // 164 sides round six holes of 84 each, and a piece inside one of them.
    const rings = [stepped(0, 0, 60, 40, 30)];
    for (let hole = 0; hole < 6; hole += 1) rings.push(stepped((hole % 3 - 1) * 30, (Math.floor(hole / 3) - 0.5) * 40, 9, 20, 5));
    rings.push(box(-30, -20, 2));
    const long = cookieCutterBridges(sketch(rings), 1.2, 2, 2);
    expect(bars(long)).toBe(EXPECTED.long.bars);
    expect(digest(long)).toBe(EXPECTED.long.digest);
  });

  it("gives the same bars far from the origin and for an outline over a metre wide, where the boxes are not asked", () => {
    const far = cookieCutterBridges(sketch([stepped(4000, 2000, 60, 40, 30), stepped(3990, 2000, 9, 20, 5), stepped(4020, 2010, 9, 20, 5)]), 1.2, 2, 2);
    expect(bars(far)).toBe(EXPECTED.far.bars);
    expect(digest(far)).toBe(EXPECTED.far.digest);
    const wide = cookieCutterBridges(sketch([stepped(0, 0, 700, 40, 300), stepped(-200, 0, 90, 20, 50), stepped(250, 100, 90, 20, 50)]), 1.2, 4, 2);
    expect(bars(wide)).toBe(EXPECTED.wide.bars);
    expect(digest(wide)).toBe(EXPECTED.wide.digest);
  });
});

/** What the file gave before the quick paths (ag9, checked against the old file over thousands of random outlines as well). */
const EXPECTED: Record<string, { bars: number; digest: string }> = {
  middle: { bars: 4, digest: "d1ee86523263d1d1" },
  beside: { bars: 6, digest: "1712a802530f2442" },
  long: { bars: 13, digest: "9d64eda5ee1538d8" },
  far: { bars: 4, digest: "29d6c75093c622f8" },
  wide: { bars: 3, digest: "ef09c73a9a82cb6d" },
};

type Section = { delete(): void };

/** The kernel with every CrossSection counted until it is deleted, and one that fails on demand: the n-th made, or the union. */
async function countingKernel(fail: { section?: number; union?: boolean }) {
  const kernel = await manifoldModule();
  kernel.setup();
  const live = new Set<object>();
  const state = { made: 0, deletedTwice: 0 };
  const counted = <T extends Section>(section: T): T => {
    const free = section.delete.bind(section);
    live.add(section);
    section.delete = () => {
      if (!live.delete(section)) {
        state.deletedTwice += 1;
        return;
      }
      free();
    };
    return section;
  };
  const CrossSection = new Proxy(kernel.CrossSection, {
    construct(target, args) {
      state.made += 1;
      if (state.made === fail.section) throw new Error("forced failure");
      return counted(Reflect.construct(target, args) as Section) as object;
    },
    get(target, name, receiver) {
      if (name !== "union") return Reflect.get(target, name, receiver);
      return (sections: unknown) => {
        if (fail.union) throw new Error("forced failure");
        return counted((target.union as (list: unknown) => Section)(sections));
      };
    },
  });
  const runtime = Object.create(kernel, { CrossSection: { value: CrossSection } }) as ManifoldToplevel;
  return { runtime, live, state };
}

describe("what the footprint of several bodies leaves alive in the kernel", () => {
  const loop = (cx: number) => ({ closed: true, points: box(cx, 0, 5).map(([u, v]) => ({ u, v })) });
  const bodies = [[loop(0)], [loop(8)], [loop(30)]];

  it("nothing after a footprint", async () => {
    const { runtime, live, state } = await countingKernel({});
    expect(unitedFootprint(runtime, bodies)).toHaveLength(2);
    expect(state.made).toBe(3);
    expect(live.size).toBe(0);
    expect(state.deletedTwice).toBe(0);
  });

  it("nothing when the third body's section fails: the two made before it are freed", async () => {
    const { runtime, live, state } = await countingKernel({ section: 3 });
    expect(() => unitedFootprint(runtime, bodies)).toThrow("forced failure");
    expect(state.made).toBe(3);
    expect(live.size).toBe(0);
    expect(state.deletedTwice).toBe(0);
  });

  it("nothing when the union fails: every section is freed", async () => {
    const { runtime, live, state } = await countingKernel({ union: true });
    expect(() => unitedFootprint(runtime, bodies)).toThrow("forced failure");
    expect(live.size).toBe(0);
    expect(state.deletedTwice).toBe(0);
  });
});
