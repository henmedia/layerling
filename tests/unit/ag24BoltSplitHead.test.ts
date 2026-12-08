import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { thread } from "../e2e/helpers/threadHarness";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { splitBoltForShape } from "@/lib/boltSplit";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 24, point 1: the screw is split upright with its axis along y, but Manifold's slice cuts at a
 * height in z. Where a screw's head is was looked for in two z planes, so a screw standing away from z = 0 could find
 * its head at the wrong end and plan the head's pin in the thread.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => { loaded.setup(); rememberManifoldRuntime(loaded); return loaded; });
  await kernel.runtime;
});

const screw = (extra: Partial<WorkplaneShape> = {}) => thread({ threadRole: "screw", threadDiameter: 10, threadPitch: 1.5, threadHead: "cylinder", height: 40, ...extra } as Partial<WorkplaneShape>);

describe("splitting a screw that does not stand at z = 0", () => {
  it("finds the head where it is and plans the same pins wherever the screw stands", async () => {
    const at = async (extra: Partial<WorkplaneShape>) => {
      const result = await splitBoltForShape(screw(extra), { pins: true, pinPlay: 0.15 });
      if (!result.parts) throw new Error(result.error);
      return { pins: result.pins, placed: result.placed, headPinLength: result.headPinLength, pinLength: result.pinLength };
    };
    const home = await at({});
    expect(home.placed.head).toBe(1);
    for (const extra of [{ z: 30 }, { z: 36 }, { z: -30 }, { x: 25, z: 40 }, { elevation: 12, z: 20 }] as Partial<WorkplaneShape>[]) {
      expect(await at(extra), JSON.stringify(extra)).toEqual(home);
    }
  });

  it("finds the head on top of a screw mirrored upside down, also away from z = 0", async () => {
    const at = async (extra: Partial<WorkplaneShape>) => {
      const result = await splitBoltForShape(screw({ mirrorY: true, ...extra }), { pins: true, pinPlay: 0.15 });
      if (!result.parts) throw new Error(result.error);
      return { pins: result.pins, placed: result.placed, headPinLength: result.headPinLength, pinLength: result.pinLength };
    };
    const upright = await splitBoltForShape(screw(), { pins: true, pinPlay: 0.15 });
    if (!upright.parts) throw new Error(upright.error);
    const home = await at({});
    expect(home).toEqual({ pins: upright.pins, placed: upright.placed, headPinLength: upright.headPinLength, pinLength: upright.pinLength });
    for (const extra of [{ z: 30 }, { z: -30 }, { x: 25, z: 40 }] as Partial<WorkplaneShape>[]) {
      expect(await at(extra), JSON.stringify(extra)).toEqual(home);
    }
  });
});
