import { describe, expect, it } from "vitest";
import { LARGEST_SEARCH_MAX_KERNEL_FAULTS, largestHoldingSteps, largestHoldingStepsUpwards, probeSurvivingKernelFaults } from "@/lib/cadLargestAmount";
import { cadModifierPreviewKey } from "@/lib/cadModifierRuntime";

// Discussion #1970: on some bodies one size of a fillet crashes the CAD kernel and the next is refused cleanly.

const crash = () => new Error("RuntimeError: memory access out of bounds");
const isCrash = (error: unknown) => error instanceof Error && error.message.includes("memory access");
const always = () => true;

describe("searching the largest size that fits", () => {
  it("finds the largest size up to the limit", async () => {
    expect(await largestHoldingSteps(100, (steps) => steps <= 37, always)).toBe(37);
    expect(await largestHoldingSteps(100, () => false, always)).toBeNull();
  });

  it("goes on past a size that crashes the kernel, counting it as refused", async () => {
    let recovered = 0;
    const probe = probeSurvivingKernelFaults((steps: number) => {
      if (steps === 25 || steps === 18) throw crash();
      return steps <= 12;
    }, isCrash, async () => {
      recovered += 1;
    });
    expect(await largestHoldingSteps(100, probe.probe, () => !probe.gaveUp)).toBe(12);
    expect(recovered).toBe(2);
    expect(probe.gaveUp).toBe(false);
  });

  it("stops after a few crashes and gives what it found until then", async () => {
    // 50 crashes, 25 holds, then 37 and 31 crash: the third crash ends the search at 25.
    const probe = probeSurvivingKernelFaults((steps: number) => {
      if (steps <= 30) return true;
      throw crash();
    }, isCrash, async () => undefined);
    const found = await largestHoldingSteps(100, probe.probe, () => !probe.gaveUp);
    expect(probe.faults).toBe(LARGEST_SEARCH_MAX_KERNEL_FAULTS);
    expect(found).toBe(25);
  });

  it("gives nothing when every size crashes, without throwing", async () => {
    const probe = probeSurvivingKernelFaults(() => {
      throw crash();
    }, isCrash, async () => undefined);
    expect(await largestHoldingSteps(100, probe.probe, () => !probe.gaveUp)).toBeNull();
  });

  it("lets other errors and a failed recovery through as they came", async () => {
    const other = probeSurvivingKernelFaults(() => {
      throw new Error("Select at least one highlighted edge");
    }, isCrash, async () => undefined);
    await expect(other.probe()).rejects.toThrow("highlighted edge");
    const stuck = probeSurvivingKernelFaults(() => {
      throw crash();
    }, isCrash, async () => {
      throw new Error("no kernel");
    });
    await expect(stuck.probe()).rejects.toThrow("memory access");
  });
});

describe("searching upwards from a size that fits (Discussion #3261)", () => {
  it("finds the largest size above it, never tries one far beyond it, and never gives less", async () => {
    for (const [start, largest, top] of [[1, 37, 5000], [100, 237, 5000], [100, 100, 5000], [99, 100, 100], [100, 100, 100], [7, 5000, 5000]]) {
      const tried: number[] = [];
      const found = await largestHoldingStepsUpwards(start, top, (steps) => {
        tried.push(steps);
        return steps <= largest;
      }, always);
      expect(found).toBe(largest);
      expect(Math.max(...tried)).toBeLessThanOrEqual(Math.min(top, largest * 2));
      expect(Math.min(...tried)).toBe(start);
    }
  });

  it("gives nothing where the size itself does not hold, and what it has when the time runs out", async () => {
    expect(await largestHoldingStepsUpwards(100, 5000, () => false, always)).toBeNull();
    expect(await largestHoldingStepsUpwards(0, 5000, always, always)).toBeNull();
    let tries = 0;
    expect(await largestHoldingStepsUpwards(100, 5000, (steps) => {
      tries += 1;
      return steps <= 1000;
    }, () => tries < 3)).toBe(400);
  });

  it("tries the refused size next to it once more a hair below", async () => {
    const near: number[] = [];
    expect(await largestHoldingStepsUpwards(150, 5000, (steps, nearLimit) => {
      if (nearLimit) near.push(steps);
      return nearLimit || steps < 200;
    }, always)).toBe(200);
    expect(near).toEqual([200]);
  });
});

describe("the preview that crashed", () => {
  it("is the same request only for the same edges and values", () => {
    const session = { kind: "fillet", selectedEdgeIds: [1, 2], amount: 0.1, quality: "standard", chamferAngle: 45, endAmount: null, concave: false };
    expect(cadModifierPreviewKey(session)).toBe(cadModifierPreviewKey({ ...session, endAmount: undefined }));
    expect(cadModifierPreviewKey(session)).not.toBe(cadModifierPreviewKey({ ...session, amount: 0.2 }));
    expect(cadModifierPreviewKey(session)).not.toBe(cadModifierPreviewKey({ ...session, selectedEdgeIds: [1] }));
  });
});
