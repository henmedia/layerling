import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLatestRunner } from "@/lib/latestRunner";

/** What a cut face is made for, as the viewport asks for it: compared part by part, the frame by its identity. */
type Wish = { offset: number; frame: object; shapes: object };
const same = (a: Wish, b: Wish) => a.offset === b.offset && a.frame === b.frame && a.shapes === b.shapes;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const FRONT = { name: "front" };
const RIGHT = { name: "right" };
const DESIGN = {};
const front: Wish = { offset: 0, frame: FRONT, shapes: DESIGN };
const right: Wish = { offset: 0, frame: RIGHT, shapes: DESIGN };

function scene(cut: (wish: Wish) => Promise<void> = () => wait(100)) {
  const rounds: Wish[] = [];
  /** The face that stands in the scene. */
  const shown: { face: Wish | null } = { face: null };
  const runner = createLatestRunner<Wish>(async (wish) => {
    rounds.push(wish);
    try {
      await cut(wish);
    } catch (error) {
      shown.face = null;
      throw error;
    }
    if (runner.wanted()?.shapes === wish.shapes) shown.face = wish;
  }, same);
  /** When the picture was drawn, and the face in it; `at` null: it still waits. */
  const picture = (wish: Wish) => {
    const start = Date.now();
    const drawn: { at: number | null; face: Wish | null } = { at: null, face: null };
    const draw = () => { drawn.at = Date.now() - start; drawn.face = shown.face; };
    const face = runner.settle(wish);
    if (face) void face.then(draw); else draw();
    return drawn;
  };
  return { runner, rounds, shown, picture };
}

describe("Audit gp33-03, round 2: a captured picture waits for its cut face, and for nothing else", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("waits for the face of the plane just turned, then draws at once while nothing changes", async () => {
    const { picture, rounds } = scene();
    const first = picture(front);
    await vi.advanceTimersByTimeAsync(50);
    expect(first.at).toBeNull();
    await vi.advanceTimersByTimeAsync(60);
    expect(first).toEqual({ at: 100, face: front });
    expect(picture(front)).toEqual({ at: 0, face: front });
    expect(picture({ ...front })).toEqual({ at: 0, face: front });
    await vi.advanceTimersByTimeAsync(500);
    expect(rounds).toHaveLength(1);
  });

  it("waits as well when the plane was turned a moment before and its face is still being cut", async () => {
    const { runner, picture, rounds } = scene();
    runner.request(front);
    await vi.advanceTimersByTimeAsync(200);
    // The view turned the cut in a frame of its own; the picture comes 30 ms later.
    runner.request(right);
    await vi.advanceTimersByTimeAsync(30);
    const drawn = picture(right);
    expect(drawn.at).toBeNull();
    await vi.advanceTimersByTimeAsync(80);
    expect(drawn).toEqual({ at: 70, face: right });
    expect(rounds).toEqual([front, right]);
  });

  it("waits through the round of the old plane for the one of the new", async () => {
    const { runner, picture } = scene();
    runner.request(front);
    await vi.advanceTimersByTimeAsync(40);
    const drawn = picture(right);
    await vi.advanceTimersByTimeAsync(170);
    expect(drawn.face).toEqual(right);
    expect(drawn.at).toBeGreaterThanOrEqual(160);
    expect(drawn.at).toBeLessThan(170);
  });

  it("stops waiting when the cut is switched off, and when another one is wanted", async () => {
    const { runner, picture } = scene();
    const off = picture(front);
    await vi.advanceTimersByTimeAsync(20);
    runner.clear();
    await vi.advanceTimersByTimeAsync(0);
    expect(off.at).toBe(20);
    const replaced = picture(front);
    await vi.advanceTimersByTimeAsync(10);
    const newer = picture(right);
    await vi.advanceTimersByTimeAsync(0);
    expect(replaced.at).toBe(10);
    expect(newer.at).toBeNull();
    await vi.advanceTimersByTimeAsync(300);
    expect(newer.face).toEqual(right);
  });

  it("waits again after the cut was switched off and on, also while the round from before still runs", async () => {
    const { runner, picture, shown } = scene();
    runner.request(front);
    await vi.advanceTimersByTimeAsync(150);
    runner.clear();
    shown.face = null;
    const on = picture(front);
    expect(on.at).toBeNull();
    await vi.advanceTimersByTimeAsync(150);
    expect(on.face).toEqual(front);
    runner.request(right);
    await vi.advanceTimersByTimeAsync(20);
    runner.clear();
    await vi.advanceTimersByTimeAsync(200);
    expect(picture(right).at).toBeNull();
  });

  it("waits when the design was changed and brought back, which took the face away", async () => {
    const { runner, picture, shown } = scene();
    runner.request(front);
    await vi.advanceTimersByTimeAsync(150);
    // The viewport takes the face away with every change of the design.
    shown.face = null;
    runner.request({ ...front, shapes: {} });
    await vi.advanceTimersByTimeAsync(10);
    runner.request(front);
    const drawn = picture(front);
    expect(drawn.at).toBeNull();
    await vi.advanceTimersByTimeAsync(400);
    expect(drawn.face).toEqual(front);
  });

  it("draws after an error, without the face of the plane before, and does not wait for it again", async () => {
    const { runner, picture } = scene(async (wish) => { await wait(30); if (wish.frame === RIGHT) throw new Error("no cut"); });
    runner.request(front);
    await vi.advanceTimersByTimeAsync(50);
    const drawn = picture(right);
    await vi.advanceTimersByTimeAsync(40);
    expect(drawn).toEqual({ at: 30, face: null });
    expect(picture(right)).toEqual({ at: 0, face: null });
  });
});
