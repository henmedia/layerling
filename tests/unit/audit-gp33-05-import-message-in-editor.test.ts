// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WorkplaneShape } from "@/types/editor";

/* Files opened on the start page: what was left out is said in the editor too, which hides the start page (gp33-08, F3). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Opened = { projectId: string; text: string; wrong: boolean } | null | undefined;
const editor: Array<{ projectId: string; openedMessage: Opened; onHome: () => void }> = [];
const answer = vi.hoisted(() => ({ failures: [] as unknown[], notes: [] as string[] }));

vi.mock("@/components/LayerlingEditor", () => ({
  LayerlingEditor: (props: { projectId: string; openedMessage: Opened; onHome: () => void }) => {
    editor.push(props);
    return null;
  },
}));

vi.mock("@/lib/modelImport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/modelImport")>()),
  importModelFiles: vi.fn(async (files: readonly File[]) => ({
    files,
    shapes: [{ id: "a", kind: "box", name: "A", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20, rotation: 0, color: "#cc8844" } as unknown as WorkplaneShape],
    assets: [],
    importedFileNames: [files[0].name],
    failures: answer.failures,
    notes: answer.notes,
  })),
}));

// Saved without the browser's database, which there is none of here.
vi.mock("@/lib/historyTrim", async (importOriginal) => ({ ...(await importOriginal<object>()), saveWithLessHistoryIfNeeded: async () => ({}) }));
// What else loads with the editor is not needed here: fonts and the 2D kernel.
vi.mock("@/lib/textFonts", async (importOriginal) => ({ ...(await importOriginal<object>()), loadTextFonts: async () => undefined }));
vi.mock("@/lib/customFontStore", async (importOriginal) => ({ ...(await importOriginal<object>()), loadStoredCustomFonts: async () => undefined }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({ ...(await importOriginal<object>()), getManifoldRuntime: async () => undefined }));

import Home from "@/app/page";
import "@/lib/modelImport";

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(async () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  answer.failures = [];
  answer.notes = [];
  editor.length = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(createElement(Home));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
});

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  window.localStorage.clear();
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
});

async function open(...names: string[]) {
  const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
  Object.defineProperty(input, "files", { value: names.map((name) => new File(["solid"], name)), configurable: true });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
  for (let turn = 0; turn < 300 && !editor.length; turn += 1) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 25)); });
  expect(editor.length, host!.querySelector("[role=status]")?.textContent ?? "no message").toBeGreaterThan(0);
  return editor[editor.length - 1];
}

describe("What an import on the start page left out", () => {
  it("goes to the editor it opens, for that design, and is gone after going home", async () => {
    answer.failures = [{ fileName: "wrong.docx", reason: "This type of file cannot be imported." }];
    const props = await open("part.stl", "wrong.docx");
    expect(props.openedMessage).toMatchObject({ projectId: props.projectId, wrong: true });
    expect(props.openedMessage!.text).toContain("wrong.docx");
    await act(async () => props.onHome());
    expect(editor[editor.length - 1].openedMessage).toBeNull();
  }, 15000);

  it("a note alone goes there as well, but not as something that went wrong", async () => {
    answer.notes = ["The file was very large."];
    const props = await open("part.stl");
    expect(props.openedMessage).toMatchObject({ wrong: false });
    expect(props.openedMessage!.text).toContain("The file was very large.");
  }, 15000);

  it("an import without anything to say hands nothing over", async () => {
    expect((await open("part.stl")).openedMessage ?? null).toBeNull();
  }, 15000);
});
