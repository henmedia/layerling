import { describe, expect, it, vi } from "vitest";
import {
  fetchVersionInfo,
  highlightsAfter,
  isNewBuild,
  looksLikeMissingProgramFile,
  parseVersionInfo,
  type VersionInfo,
} from "@/lib/newVersionWatch";
import { precachePaths, versionFileSource } from "../../scripts/generate-service-worker.mjs";

const title = (en: string) => ({ de: `${en} (de)`, en });
const info = (build: string, version = "1.67.0"): VersionInfo => ({
  version,
  build,
  highlights: [
    { version: "1.67.0", title: title("Newest") },
    { version: "1.66.0", title: title("Save into your own file") },
    { version: "1.65.0", title: title("Older") },
  ],
});

describe("an open page noticing an update (#update-notice)", () => {
  it("reads what the export writes and ignores what is not that", () => {
    expect(parseVersionInfo(JSON.parse(versionFileSource("1.67.0", "abc", [{ version: "1.67.0", items: [{ title: title("A"), body: title("b") }] }])))).toEqual({
      version: "1.67.0",
      build: "abc",
      highlights: [{ version: "1.67.0", title: title("A") }],
    });
    expect(parseVersionInfo(null)).toBeNull();
    expect(parseVersionInfo("1.67.0")).toBeNull();
    expect(parseVersionInfo({ version: "1.67.0" })).toBeNull();
    // A title needs its English text; a language that has no text of its own is left out, and the page reads English there.
    expect(parseVersionInfo({ version: "1.67.0", build: "x", highlights: [{ version: "1.0.0", title: { de: "", en: "x" } }, { version: "1.0.1", title: { de: "y" } }, 5] })?.highlights).toEqual([{ version: "1.0.0", title: { en: "x" } }]);
  });

  it("asks past every cache, with a fresh address each time", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ version: "1.67.0", build: "b1" })));
    expect(await fetchVersionInfo(fetchFn as unknown as typeof fetch, 1234)).toEqual({ version: "1.67.0", build: "b1", highlights: [] });
    expect(fetchFn).toHaveBeenCalledWith("/version.json?t=1234", { cache: "no-store" });
  });

  it("answers null without a file, an answer or valid JSON", async () => {
    expect(await fetchVersionInfo((async () => new Response("", { status: 404 })) as unknown as typeof fetch)).toBeNull();
    expect(await fetchVersionInfo((async () => { throw new Error("offline"); }) as unknown as typeof fetch)).toBeNull();
    expect(await fetchVersionInfo((async () => new Response("<html>")) as unknown as typeof fetch)).toBeNull();
  });

  it("calls a different build new, the same one not", () => {
    expect(isNewBuild(info("a"), info("a"))).toBe(false);
    expect(isNewBuild(info("a"), info("b"))).toBe(true);
    // A deploy that changes nothing keeps the build, so nothing is offered.
    expect(isNewBuild(info("a", "1.66.0"), info("a", "1.66.0"))).toBe(false);
  });

  it("lists what came after the running version, newest first", () => {
    expect(highlightsAfter("1.65.0", info("b")).map((entry) => entry.title.en)).toEqual(["Newest", "Save into your own file"]);
    expect(highlightsAfter("1.67.0", info("b"))).toEqual([]);
    // A copy without a version number is told nothing.
    expect(highlightsAfter("", info("b"))).toEqual([]);
  });

  it("takes a missing program file or worker for a sign of an update", () => {
    expect(looksLikeMissingProgramFile("ChunkLoadError: Loading chunk 402 failed.")).toBe(true);
    expect(looksLikeMissingProgramFile("OpenCascade sketch worker failed to start")).toBe(true);
    expect(looksLikeMissingProgramFile("Failed to fetch dynamically imported module: /_next/static/x.js")).toBe(true);
    // Turbopack, Firefox and Safari each have words of their own for it (gp33-54, review).
    expect(looksLikeMissingProgramFile("Error: Failed to load chunk /_next/static/chunks/0a1b.js from module 4711")).toBe(true);
    expect(looksLikeMissingProgramFile("TypeError: error loading dynamically imported module: https://layerling.com/_next/static/x.js")).toBe(true);
    expect(looksLikeMissingProgramFile("TypeError: Importing a module script failed.")).toBe(true);
    expect(looksLikeMissingProgramFile("Failed to load module script: the server responded with a MIME type of text/html")).toBe(true);
    expect(looksLikeMissingProgramFile("Cannot read properties of undefined")).toBe(false);
    // A request that failed is no missing file of the program.
    for (const text of ["TypeError: Failed to fetch", "TypeError: Load failed", "NetworkError when attempting to fetch resource.", "Failed to load the font", "Could not load module data"]) {
      expect(looksLikeMissingProgramFile(text), text).toBe(false);
    }
  });

  it("keeps version.json out of the offline copy, so the page always asks the server", () => {
    expect(precachePaths(["index.html", "version.json", "sw.js"])).toEqual(["/"]);
  });
});
