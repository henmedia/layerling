import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { offsetPartsJoined, offsetSolid } from "@/lib/cadShell";

const occtDir = dirname(fileURLToPath(import.meta.resolve("occt-wasm")));

function measureHandles<T>(raw: OcctKernel, run: (cad: OcctKernel) => T) {
  const released = new Set<number>();
  const proxy = new Proxy(raw, {
    get(target, prop, receiver) {
      if (prop === "release") {
        return (h: ShapeHandle) => {
          released.add(h as unknown as number);
          return target.release(h);
        };
      }
      const val = Reflect.get(target, prop, receiver);
      return typeof val === "function" ? val.bind(target) : val;
    },
  });
  const before = raw.checkpoint();
  let result: T | undefined;
  let error: unknown = null;
  try {
    result = run(proxy);
  } catch (e) {
    error = e;
  }
  const after = raw.checkpoint();
  const allocated = after - before;
  let releasedInRun = 0;
  for (const h of released) {
    if (h >= before && h < after) releasedInRun += 1;
  }
  return { result, error, allocated, releasedInRun, live: allocated - releasedInRun };
}

describe("Audit gp19-06: offsetPartsJoined releases intermediate OCCT handles", () => {
  it("leaves only the returned solid live on 2- and 3-part unions, and 0 live on null or error", async () => {
    const raw = await OcctKernel.init({ wasm: join(occtDir, "occt-wasm.wasm") });

    // 2-part union
    raw.releaseAll();
    const a = raw.makeBoxFromCorners({ x: -10, y: 0, z: -10 }, { x: 10, y: 20, z: 10 });
    const b = raw.makeBoxFromCorners({ x: 5, y: 0, z: -5 }, { x: 20, y: 15, z: 5 });
    const whole2 = raw.fuse(a, b);
    const m2 = measureHandles(raw, (cad) =>
      offsetPartsJoined(cad, whole2, [a, b], 1, false, (p) => offsetSolid(cad, p, 1, false, "round"), (x, y) => cad.fuse(x, y)),
    );
    expect(m2.error).toBeNull();
    expect(m2.result).not.toBeNull();
    expect(m2.live).toBe(1);
    expect(raw.getVolume(m2.result!)).toBeGreaterThan(raw.getVolume(whole2));

    // 3-part union
    raw.releaseAll();
    const p1 = raw.makeBoxFromCorners({ x: -10, y: 0, z: -5 }, { x: 0, y: 10, z: 5 });
    const p2 = raw.makeBoxFromCorners({ x: -2, y: 0, z: -5 }, { x: 10, y: 10, z: 5 });
    const p3 = raw.makeBoxFromCorners({ x: 8, y: 0, z: -5 }, { x: 18, y: 10, z: 5 });
    const whole3 = raw.fuseAll([p1, p2, p3]);
    const m3 = measureHandles(raw, (cad) =>
      offsetPartsJoined(cad, whole3, [p1, p2, p3], 1, false, (p) => offsetSolid(cad, p, 1, false, "round"), (x, y) => cad.fuse(x, y)),
    );
    expect(m3.error).toBeNull();
    expect(m3.result).not.toBeNull();
    expect(m3.live).toBe(1);

    // Rejected result (whole larger than grown parts -> returns null, 0 live handles)
    raw.releaseAll();
    const small = raw.makeBoxFromCorners({ x: -2, y: 0, z: -2 }, { x: 2, y: 4, z: 2 });
    const bigWhole = raw.makeBoxFromCorners({ x: -20, y: 0, z: -20 }, { x: 20, y: 40, z: 20 });
    const mNull = measureHandles(raw, (cad) =>
      offsetPartsJoined(cad, bigWhole, [small], 1, false, (p) => offsetSolid(cad, p, 1, false, "round"), (x, y) => cad.fuse(x, y)),
    );
    expect(mNull.error).toBeNull();
    expect(mNull.result).toBeNull();
    expect(mNull.live).toBe(0);

    // Mid-loop error after first part succeeds -> returns null, 0 live handles
    raw.releaseAll();
    const x1 = raw.makeBoxFromCorners({ x: -5, y: 0, z: -5 }, { x: 5, y: 10, z: 5 });
    const x2 = raw.makeBoxFromCorners({ x: 3, y: 0, z: -5 }, { x: 13, y: 10, z: 5 });
    const mErr = measureHandles(raw, (cad) =>
      offsetPartsJoined(
        cad,
        x1,
        [x1, x2],
        1,
        false,
        (p) => {
          if (p === x2) throw new Error("simulated offset failure");
          return offsetSolid(cad, p, 1, false, "round");
        },
        (u, v) => cad.fuse(u, v),
      ),
    );
    expect(mErr.error).toBeNull();
    expect(mErr.result).toBeNull();
    expect(mErr.live).toBe(0);
  });
});
