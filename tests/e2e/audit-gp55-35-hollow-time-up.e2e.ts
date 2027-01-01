import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OcctKernel } from "occt-wasm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { shellSolid } from "@/lib/cadShell";
import { HOLLOW_TIME_UP_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";

/**
 * Audit gp55-35: on a slow computer the first try used up the 10 s of a body with curved faces, the other ways were not
 * tried any more, and the thin wall tried last still came out: Hollow then said that the wall was too thick.
 */
describe("audit gp55-35: hollowing that ran out of time", () => {
  let kernel: OcctKernel;
  beforeAll(async () => {
    kernel = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });
  afterEach(() => vi.restoreAllMocks());

  /** A plate with a round boss, rounded where they meet: a torus face, and neither a prism nor turned. */
  const refusal = (slowFirstTry: boolean) => {
    const plate = kernel.makeBox(40, 10, 30);
    const boss = kernel.translate(kernel.transform(kernel.makeCylinder(6, 20), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), 15, 5, 15);
    const [joined] = kernel.getSubShapes(kernel.fuse(plate, boss), "solid");
    const rim = kernel.getSubShapes(joined, "edge").filter((edge) => {
      const box = kernel.getBoundingBox(edge, false);
      return Math.abs(box.ymin - 10) < 0.01 && Math.abs(box.ymax - 10) < 0.01 && box.xmax - box.xmin < 13 && box.zmax - box.zmin < 13;
    });
    const body = kernel.fillet(joined, rim, 2);
    expect(kernel.getSubShapes(body, "face").map((face) => kernel.surfaceType(face))).toContain("torus");
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    let tries = 0;
    const clocked = new Proxy(kernel, {
      get(target, key) {
        const value = Reflect.get(target, key, target);
        if (typeof value !== "function") return value;
        return (...args: unknown[]) => {
          if (key === "shell") {
            tries += 1;
            if (slowFirstTry && tries === 1) now += 20_000;
          }
          return value.apply(target, args);
        };
      },
    });
    try {
      shellSolid(clocked, body, 7, "bottom");
    } catch (error) {
      return { message: (error as Error).message, tries };
    }
    return { message: "hollowed", tries };
  };

  it("says that time ran out, not that the wall is too thick", () => {
    expect(refusal(true).message).toBe(HOLLOW_TIME_UP_MESSAGE);
  });

  it("still calls a wall too thick when every way was tried in time", () => {
    expect(refusal(false).message).toBe(TOO_THICK_MESSAGE);
  });});
