import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";

vi.mock("@/lib/messages.th", () => {
  throw new Error("ChunkLoadError: Loading chunk messages.th failed");
});

describe("missing language chunk or worker after update wakes reload notice (audit gp10-03)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dispatches PROGRAM_FILE_MISSING_EVENT when setLanguage fails to load a language chunk", async () => {
    const dispatched: Array<{ type: string; detail?: unknown }> = [];
    vi.stubGlobal("window", {
      localStorage: { getItem: () => null, setItem: () => undefined },
      dispatchEvent: (event: Event) => {
        dispatched.push({ type: event.type, detail: (event as CustomEvent).detail });
        return true;
      },
    });
    vi.stubGlobal("document", { documentElement: { lang: "en" } });

    const { setLanguage } = await import("@/lib/i18n");
    await setLanguage("th", false);

    expect(dispatched.some((event) => event.type === PROGRAM_FILE_MISSING_EVENT)).toBe(true);
  });

  it("notifies PROGRAM_FILE_MISSING_EVENT when sketchCad or cadModifier worker fails to start", () => {
    const sketchCad = readFileSync(path.resolve(__dirname, "../../apps/web/src/lib/editorSketchCad.ts"), "utf8");
    const editor = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    const sketchFailIdx = sketchCad.indexOf("const failWorker = () =>");
    expect(sketchFailIdx).toBeGreaterThan(-1);
    expect(sketchCad.slice(sketchFailIdx, sketchFailIdx + 500)).toContain("PROGRAM_FILE_MISSING_EVENT");

    const editorFailIdx = editor.indexOf("const reportWorkerFailure = (worker: Worker | null) =>");
    expect(editorFailIdx).toBeGreaterThan(-1);
    expect(editor.slice(editorFailIdx, editorFailIdx + 500)).toContain("PROGRAM_FILE_MISSING_EVENT");
  });
});
