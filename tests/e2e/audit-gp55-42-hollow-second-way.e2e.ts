import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { shellSolid } from "@/lib/cadShell";
import { HOLLOW_TIME_UP_MESSAGE } from "@/lib/shellLimits";

/**
 * Audit gp55-42: the first way took 7 to 10 s for some bodies with curved faces and the second one hollowed them. On a
 * busy computer the first went just past the 10 s for all ways together, and the second was not tried any more.
 */
describe("audit gp55-42: the second way to hollow a body after a slow first one", () => {
  let kernel: OcctKernel;
  beforeAll(async () => {
    kernel = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });
  afterEach(() => vi.restoreAllMocks());

  /** Two round bars through each other, rounded where they meet: the first way fails, the second hollows it. */
  const hollowed = (firstTakes: number) => {
    const upright = kernel.transform(kernel.makeCylinder(10, 50), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
    const across = kernel.translate(kernel.makeCylinder(8, 60), 0, 25, -30);
    const [joined] = kernel.getSubShapes(kernel.fuse(upright, across), "solid");
    const body = kernel.fillet(joined, kernel.getSubShapes(joined, "edge").slice(1, 3), 1);
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    let first = true;
    const clocked = new Proxy(kernel, {
      get(target, key) {
        const value = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          if (key === "shell" && first) {
            first = false;
            now += firstTakes;
          }
          return value.apply(target, args);
        };
      },
    });
    try {
      return { share: kernel.getVolume(shellSolid(clocked, body, 1, "top")) / kernel.getVolume(body) };
    } catch (error) {
      return { message: (error as Error).message };
    }
  };

  it("is tried when the first went a little over the time", () => {
    const quick = hollowed(0);
    expect(quick.share).toBeGreaterThan(0.05);
    expect(quick.share).toBeLessThan(0.5);
    expect(hollowed(11_500).share).toBeCloseTo(quick.share!, 6);
  });

  it("is not tried after a much longer first one: it can take three times as long again", () => {
    expect(hollowed(12_500)).toEqual({ message: HOLLOW_TIME_UP_MESSAGE });
  });
});
