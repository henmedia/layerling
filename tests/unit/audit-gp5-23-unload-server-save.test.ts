import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { designsSettled } from "@/lib/leaveGuard";

const pageSource = readFileSync(path.resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");

function sectionBetween(startMarker: string, endMarker: string) {
  const start = pageSource.indexOf(startMarker);
  expect(start).toBeGreaterThan(-1);
  const end = pageSource.indexOf(endMarker, start + startMarker.length);
  expect(end).toBeGreaterThan(start);
  return pageSource.slice(start, end);
}

describe("audit gp5-23: unload guard and Save-and-reload wait for in-flight server saves", () => {
  it("checks sharedSavesRef alongside projectShapeSaveQueuesRef in beforeunload and provideDesignSaveState", () => {
    const unloadEffect = sectionBetween("// Closing the window while a save is still being written", "window.addEventListener(\"storage\"");
    const warnStart = unloadEffect.indexOf("const warnWhileSaving");
    const providerStart = unloadEffect.indexOf("provideDesignSaveState(");
    const helperBody = unloadEffect.slice(0, warnStart);
    const warnBody = unloadEffect.slice(warnStart, unloadEffect.indexOf("window.addEventListener(\"beforeunload\""));
    const providerBody = unloadEffect.slice(providerStart);

    expect(helperBody).toContain("projectShapeSaveQueuesRef.current");
    expect(helperBody).toContain("sharedSavesRef.current");
    expect(warnBody).toContain("hasPendingSave()");
    expect(providerBody).toContain("hasPendingSave()");
  });

  it("designsSettled waits until an in-flight server save clears before allowing reload", async () => {
    const localSaves: Record<string, Promise<unknown>> = {};
    const sharedSaves: Record<string, Promise<unknown>> = { p1: Promise.resolve() };
    let polls = 0;
    const ok = await designsSettled(
      () => ({
        saving: Object.keys(localSaves).length > 0 || Object.keys(sharedSaves).length > 0,
        unsaved: false,
      }),
      async () => {
        polls += 1;
        if (polls === 3) delete sharedSaves.p1;
      },
      10,
      1000,
    );
    expect(ok).toBe(true);
    expect(polls).toBe(3);
  });
});
