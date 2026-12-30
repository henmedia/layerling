import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CAD_MODIFIER_REQUEST_TIMEOUT_MS,
  CAD_MODIFIER_SHELL_MAX_TIMEOUT_MS,
  CAD_MODIFIER_SHELL_MIN_TIMEOUT_MS,
  cadModifierPrepareTimeoutMs,
  cadModifierShellTimeoutMs,
} from "@/lib/cadModifierRuntime";
import { waitWhile } from "@/lib/waitWhile";

// Discussion #2591: the word "Pottery" from a DXF (7 script letters and 14 holes, all exact BREP bodies) grouped into one
// body timed out before it was hollowed, and the AI bridge hollowed a resized sketch body before it was built again.
const source = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8");

describe("hollowing a large body (Discussion #2591)", () => {
  it("gives 21 exact parts more than the 30 s of a request without parts to prepare", () => {
    expect(cadModifierPrepareTimeoutMs(0, 21)).toBeGreaterThan(CAD_MODIFIER_REQUEST_TIMEOUT_MS * 3);
  });

  it("counts a part sent as its BREP as an exact part, in both preparations", () => {
    const counts = source.match(/const profilePartCount = partInputs\.filter\(\(part\) => [^\n]*\)\.length;/g) ?? [];
    expect(counts).toHaveLength(2);
    counts.forEach((line) => expect(line).toContain("part.brep"));
  });

  it("lets the hollowing grow with the preparation's limit, between one and ten minutes", () => {
    expect(cadModifierShellTimeoutMs(0)).toBe(CAD_MODIFIER_SHELL_MIN_TIMEOUT_MS);
    expect(cadModifierShellTimeoutMs(Number.NaN)).toBe(CAD_MODIFIER_SHELL_MIN_TIMEOUT_MS);
    expect(cadModifierShellTimeoutMs(CAD_MODIFIER_REQUEST_TIMEOUT_MS)).toBe(150_000);
    // The word took 112 s to hollow on a fast PC; its limit leaves room for a slower one.
    expect(cadModifierShellTimeoutMs(cadModifierPrepareTimeoutMs(0, 21))).toBeGreaterThan(2 * 112_000);
    expect(cadModifierShellTimeoutMs(10_000_000)).toBe(CAD_MODIFIER_SHELL_MAX_TIMEOUT_MS);
    expect(source).toContain("const timeoutMs = cadModifierShellTimeoutMs(prepareTimeoutMs);");
    // Only a name tag with a cable channel gets less, where the kernel alone does not come to an end.
    expect(source).toContain("[], (await offset?.limitMs) ?? (fromOutlines || (outward && isCutCableTag(shape)) ? CAD_MODIFIER_CABLE_OFFSET_TIMEOUT_MS : timeoutMs), extras.hardCancel);");
  });

  it("lets the AI bridge wait for a resized sketch body to be built again before the next command", () => {
    const wait = source.indexOf('if (await waitForSketchRebuildsRef.current?.(() => stopped) === "stopped") return;');
    const run = source.indexOf("const data = await executeMcpCommandRef.current?.(command);");
    expect(wait).toBeGreaterThan(0);
    expect(run).toBeGreaterThan(wait);
    expect(source).toContain("waitForSketchRebuildsRef.current = waitForSketchRebuilds;");
  });
});

describe("waiting while something is pending (Discussion #2591)", () => {
  // A clock that moves only when the wait sleeps, so nothing here takes real time.
  const clock = () => {
    let time = 0;
    return { now: () => time, sleep: async (ms: number) => { time += ms; } };
  };

  it("does not wait at all when nothing is pending", async () => {
    const { now, sleep } = clock();
    const naps: number[] = [];
    expect(await waitWhile(() => false, { maxMs: 20_000, now, sleep: async (ms) => { naps.push(ms); await sleep(ms); } })).toBe("done");
    expect(naps).toEqual([]);
  });

  it("waits until the rebuild is done, step by step", async () => {
    const { now, sleep } = clock();
    let checks = 0;
    expect(await waitWhile(() => ++checks <= 3, { maxMs: 20_000, stepMs: 100, now, sleep })).toBe("done");
    expect(now()).toBe(300);
  });

  it("gives up after its limit when the rebuild never comes", async () => {
    const { now, sleep } = clock();
    expect(await waitWhile(() => true, { maxMs: 20_000, stepMs: 100, now, sleep })).toBe("timedOut");
    expect(now()).toBe(20_000);
  });

  it("stops at once when the editor closes meanwhile, before anything runs", async () => {
    const { now, sleep } = clock();
    let closed = false;
    const outcome = waitWhile(() => true, { maxMs: 20_000, stepMs: 100, now, stopped: () => closed, sleep: async (ms) => { await sleep(ms); if (now() >= 500) closed = true; } });
    expect(await outcome).toBe("stopped");
    expect(now()).toBe(500);
    expect(await waitWhile(() => true, { maxMs: 20_000, now, stopped: () => true, sleep })).toBe("stopped");
  });
});
