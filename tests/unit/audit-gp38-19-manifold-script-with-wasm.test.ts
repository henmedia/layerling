import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";

/*
 * Audit gp38-19: manifold.js loaded, its manifold.wasm did not (an update on the server in between). The script was kept,
 * so every further try asked the old script for a wasm that never fits it, until the page was loaded again.
 */
const folder = mkdtempSync(join(tmpdir(), "manifold-pair-"));
const heard = globalThis as unknown as { manifoldScriptLoads?: number; manifoldFails?: string };

describe("the geometry engine's script and wasm are fetched together again", () => {
  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
    delete heard.manifoldScriptLoads;
    delete heard.manifoldFails;
  });

  it("loads the script anew after the wasm did not load, and keeps it after any other fault", async () => {
    writeFileSync(join(folder, "package.json"), '{"type":"module"}');
    // The first line runs once for each address the script is loaded from, not for each try.
    writeFileSync(join(folder, "manifold.js"), "globalThis.manifoldScriptLoads += 1;\nexport default async () => { throw new Error(globalThis.manifoldFails); };\n");
    setManifoldAssetBase(`${pathToFileURL(folder).href}/`);
    heard.manifoldScriptLoads = 0;
    heard.manifoldFails = "Aborted(both async and sync fetching of the wasm failed)";
    await expect(getManifoldRuntime()).rejects.toThrow("wasm failed");
    expect(heard.manifoldScriptLoads).toBe(1);
    await expect(getManifoldRuntime()).rejects.toThrow("wasm failed");
    expect(heard.manifoldScriptLoads).toBe(2);
    heard.manifoldFails = "Cannot enlarge memory arrays";
    await expect(getManifoldRuntime()).rejects.toThrow("memory");
    expect(heard.manifoldScriptLoads).toBe(3);
    await expect(getManifoldRuntime()).rejects.toThrow("memory");
    expect(heard.manifoldScriptLoads).toBe(3);
  });
});
