import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Audit gp38-21: twin of editorMeshCore.ts (5cde8f286e). When an OCCT worker or brepKernel.ts loaded occt-wasm.js
 * before a server update and then OcctKernel.init failed to load or link occt-wasm.wasm, the cached JS factory was
 * kept and never refetched with ?retry=N until the page was reloaded.
 */

const ROOT = process.cwd();

function sliceBetween(source: string, startAnchor: string, endAnchor: string) {
  const start = source.indexOf(startAnchor);
  expect(start, `missing anchor ${startAnchor}`).toBeGreaterThan(-1);
  const end = source.indexOf(endAnchor, start + startAnchor.length);
  expect(end, `missing end anchor ${endAnchor}`).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("OCCT loaders drop cached JS factories on wasm load errors (audit gp38-21)", () => {
  it("cadModifier.worker.ts resets occtModuleFactory and bumps occtModuleAttempt on program load error", () => {
    const src = readFileSync(path.join(ROOT, "apps/web/src/workers/cadModifier.worker.ts"), "utf8");
    expect(src).toContain("isProgramLoadError");
    const block = sliceBetween(src, "function kernel()", "function releaseSession");
    const catchIdx = block.indexOf(".catch((error)");
    expect(catchIdx).toBeGreaterThan(-1);
    const catchBlock = block.slice(catchIdx);
    expect(catchBlock).toContain("isProgramLoadError(error)");
    expect(catchBlock).toContain("occtModuleFactory = null");
    expect(catchBlock).toContain("occtModuleAttempt += 1");
  });

  it("sketchCad.worker.ts resets occtModuleFactory and bumps occtModuleAttempt on program load error", () => {
    const src = readFileSync(path.join(ROOT, "apps/web/src/workers/sketchCad.worker.ts"), "utf8");
    expect(src).toContain("isProgramLoadError");
    const block = sliceBetween(src, "function kernel()", "function post(");
    const catchIdx = block.indexOf(".catch((error)");
    expect(catchIdx).toBeGreaterThan(-1);
    const catchBlock = block.slice(catchIdx);
    expect(catchBlock).toContain("isProgramLoadError(error)");
    expect(catchBlock).toContain("occtModuleFactory = null");
    expect(catchBlock).toContain("occtModuleAttempt += 1");
  });

  it("brepKernel.ts resets cached occtIndexModule and occtModuleFactory and bumps retry attempts on program load error", () => {
    const src = readFileSync(path.join(ROOT, "apps/web/src/lib/brepKernel.ts"), "utf8");
    expect(src).toContain("isProgramLoadError");
    const block = sliceBetween(src, "export async function loadBrepWithOcct()", "return brepReady;");
    const catchIdx = block.lastIndexOf(".catch((error)");
    expect(catchIdx).toBeGreaterThan(-1);
    const catchBlock = block.slice(catchIdx);
    expect(catchBlock).toContain("isProgramLoadError(error)");
    expect(catchBlock).toContain("occtIndexModule = null");
    expect(catchBlock).toContain("occtIndexAttempt += 1");
    expect(catchBlock).toContain("occtModuleFactory = null");
    expect(catchBlock).toContain("occtModuleAttempt += 1");
  });
});
