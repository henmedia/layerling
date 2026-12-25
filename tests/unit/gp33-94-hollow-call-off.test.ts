import { describe, expect, it } from "vitest";
import { createHollowWatch, HollowCalledOff } from "@/lib/hollowCallOff";
import { createLatestJobRunner, shellPreviewGroup } from "@/lib/shellPreview";

/** A task that ends when the test says so. */
function task<T>() {
  let resolve!: (value: T) => void;
  const signals: AbortSignal[] = [];
  const promise = new Promise<T>((done) => { resolve = done; });
  return { work: (signal: AbortSignal) => { signals.push(signal); return promise; }, resolve, signals };
}

describe("a hollowing nobody waits for any more (gp33-94)", () => {
  const watchOf = () => {
    const closing: boolean[] = [];
    return { closing, watch: createHollowWatch((abort, left) => { closing.push(left); abort.abort(); }) };
  };

  it("is stopped when its body changes or the design is left, and fails instead of never answering", async () => {
    const { watch, closing } = watchOf();
    const first = task<string>(), second = task<string>();
    let standing = true;
    const changed = watch.run(first.work, () => standing);
    const other = watch.run(second.work, () => true);
    watch.designChanged();
    expect(first.signals[0].aborted).toBe(false);
    standing = false;
    watch.designChanged();
    expect(first.signals[0].aborted).toBe(true);
    expect(second.signals[0].aborted).toBe(false);
    await expect(changed).rejects.toThrow("changed while it was being hollowed");
    // Late results change nothing.
    first.resolve("walls");
    watch.left();
    expect(second.signals[0].aborted).toBe(true);
    await expect(other).rejects.toThrow("changed while it was being hollowed");
    expect(closing).toEqual([false, true]);
  });

  it("is not begun when the kernel's refusal comes after the panel was closed", async () => {
    const { watch } = watchOf();
    const wanted = new AbortController();
    const late = task<string>();
    wanted.abort();
    await expect(watch.run(late.work, () => true, wanted.signal)).rejects.toBeInstanceOf(HollowCalledOff);
    await expect(watch.run(late.work, () => false)).rejects.toThrow("changed while");
    expect(late.signals).toHaveLength(0);
  });

  it("gives its result while it is wanted, and is forgotten then", async () => {
    const { watch, closing } = watchOf();
    const wanted = new AbortController();
    const one = task<string>();
    const asked = watch.run(one.work, () => true, wanted.signal);
    one.resolve("walls");
    await expect(asked).resolves.toBe("walls");
    wanted.abort();
    watch.left();
    expect(closing).toEqual([]);
  });

  const jobs = () => {
    const { watch } = watchOf();
    const runner = createLatestJobRunner<string>();
    const on = (one: ReturnType<typeof task<string>>) => (signal: AbortSignal) => watch.run(one.work, () => true, signal);
    return { runner, on };
  };

  it("makes way at once for a new value, and is begun again when asked for again", async () => {
    const { runner, on } = jobs();
    const two = task<string>(), three = task<string>(), again = task<string>();
    const first = runner.request("2", on(two));
    const next = runner.request("3", on(three));
    await expect(first).rejects.toBeInstanceOf(HollowCalledOff);
    expect(two.signals[0].aborted).toBe(true);
    await new Promise((done) => setTimeout(done));
    expect(three.signals).toHaveLength(1);
    const back = runner.request("2", on(again));
    await expect(next).rejects.toBeInstanceOf(HollowCalledOff);
    await new Promise((done) => setTimeout(done));
    expect(again.signals).toHaveLength(1);
    again.resolve("walls of 2");
    await expect(back).resolves.toBe("walls of 2");
  });

  it("stops when the panel closes, unless what it shows is kept", async () => {
    const { runner, on } = jobs();
    const closed = task<string>(), kept = task<string>();
    const first = runner.request("2", on(closed));
    runner.reset();
    await expect(first).rejects.toBeInstanceOf(HollowCalledOff);
    await new Promise((done) => setTimeout(done));
    void runner.request("3", on(kept), { group: "body" });
    // Other cells in the same hollowed body: it goes on, but is not the result for them.
    expect(runner.hold("4", "body")).toBeNull();
    const held = runner.hold("3", "body");
    runner.reset();
    expect(kept.signals[0].aborted).toBe(false);
    kept.resolve("walls");
    await expect(held).resolves.toBe("walls");
  });

  it("is not stopped for other cells of an open wall, which are cut into the same hollowed body", () => {
    const settings = { thickness: 2, openings: "top", edges: "round" };
    expect(shellPreviewGroup("body", { ...settings, openWall: { cell: 9 } })).toBe(shellPreviewGroup("body", { ...settings, openWall: { cell: 12 } }));
    const { runner, on } = jobs();
    const one = task<string>();
    void runner.request("9", on(one), { group: "body" });
    void runner.request("12", on(task<string>()), { group: "body" });
    expect(one.signals[0].aborted).toBe(false);
  });

  it("takes what the kernel made of the older settings all the same, when they are asked for again", async () => {
    const runner = createLatestJobRunner<string>();
    const kernel = task<string>();
    let begun = 0;
    const make = () => { begun += 1; return kernel.work(new AbortController().signal); };
    void runner.request("2", make);
    void runner.request("3", () => Promise.resolve("walls of 3"));
    const back = runner.request("2", make);
    kernel.resolve("walls of 2");
    await expect(back).resolves.toBe("walls of 2");
    expect(begun).toBe(1);
  });
});
