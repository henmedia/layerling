// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* Imports of the start page one after the other (Discussion #2971), and one that fails without a word. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const running: Array<{ files: readonly File[]; end: (result: null) => void; fail: (error: Error) => void }> = [];

vi.mock("@/lib/modelImport", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/modelImport")>()),
  importModelFiles: vi.fn((files: readonly File[]) => new Promise<null>((resolve, reject) => {
    running.push({ files, end: resolve, fail: reject });
  })),
}));

import Home from "@/app/page";
// The page loads this only for the first import: here before the tests, so none of them waits for it.
import "@/lib/modelImport";

let root: Root | null = null;
let host: HTMLElement | null = null;
const saved = { matchMedia: window.matchMedia, fetch: globalThis.fetch };

beforeEach(async () => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as unknown as typeof window.matchMedia;
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  window.localStorage.setItem("layerling.designFolders", JSON.stringify([{ id: "f1", name: "Brackets", parentId: null, createdAt: 1700000000000 }]));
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
  running.length = 0;
  window.localStorage.clear();
  window.matchMedia = saved.matchMedia;
  globalThis.fetch = saved.fetch;
});

const settled = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
const stl = (name: string) => new File(["solid"], name);

const taken = (file: File) => vi.waitFor(() => expect(running.some((entry) => entry.files[0] === file)).toBe(true), { timeout: 4000 });

async function choose(file: File) {
  const input = host!.querySelector<HTMLInputElement>("input.hidden-file-input[multiple]")!;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => void input.dispatchEvent(new Event("change", { bubbles: true })));
  await taken(file);
}

async function drop(file: File, target: EventTarget = window) {
  for (const type of ["dragenter", "dragover", "drop"]) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "dataTransfer", { value: { types: ["Files"], files: [file], items: [], dropEffect: "none" } });
    act(() => void target.dispatchEvent(event));
  }
  await settled();
  await settled();
}

describe("imports on the start page (audit gp33-05)", () => {
  it("takes no dropped file while one chosen with the button is read, and takes the next one after it", async () => {
    await choose(stl("chosen.stl"));
    await drop(stl("meanwhile.stl"));
    expect(running.map((entry) => entry.files[0].name)).toEqual(["chosen.stl"]);
    await act(async () => running[0].end(null));
    const after = stl("after.stl");
    await drop(after);
    await taken(after);
    expect(running.map((entry) => entry.files[0].name)).toEqual(["chosen.stl", "after.stl"]);
    await act(async () => running[1].end(null));
    const last = stl("last.stl");
    await drop(last);
    await taken(last);
    expect(running.map((entry) => entry.files[0].name)).toEqual(["chosen.stl", "after.stl", "last.stl"]);
    await act(async () => running[2].end(null));
  }, 20_000);

  it("starts no import chosen with the button while one is read", async () => {
    const dropped = stl("dropped.stl");
    await drop(dropped);
    await taken(dropped);
    const inputs = [...host!.querySelectorAll<HTMLInputElement>("input.hidden-file-input")];
    expect(inputs.length).toBeGreaterThan(1);
    for (const input of inputs) {
      Object.defineProperty(input, "files", { value: [stl("button.stl")], configurable: true });
      act(() => void input.dispatchEvent(new Event("change", { bubbles: true })));
      await settled();
      await settled();
    }
    expect(running.map((entry) => entry.files[0].name)).toEqual(["dropped.stl"]);
    // Nor does the button ask for files then.
    const clicked = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
    const button = [...host!.querySelectorAll("button")].find((each) => /import geometry/i.test(each.textContent ?? ""))!;
    await act(async () => button.click());
    expect(clicked).not.toHaveBeenCalled();
    await act(async () => running[0].end(null));
    await act(async () => button.click());
    expect(clicked).toHaveBeenCalledTimes(1);
    clicked.mockRestore();
  });

  it("opens a file dropped on a folder card", async () => {
    const card = [...host!.querySelectorAll<HTMLElement>("*")].filter((each) => each.textContent?.includes("Brackets")).pop()!;
    const file = stl("on-folder.stl");
    await drop(file, card);
    await taken(file);
    expect(running).toHaveLength(1);
    await act(async () => running[0].end(null));
  });

  it("says so when the files cannot be read at all, such as a folder named colours.mtl", async () => {
    const unhandled = vi.fn((event: { preventDefault?: () => void }) => event.preventDefault?.());
    process.on("unhandledRejection", unhandled);
    try {
      const part = stl("part.obj");
      await drop(part);
      await taken(part);
      await act(async () => running[0].fail(new DOMException("A requested file or directory could not be found", "NotFoundError") as unknown as Error));
      await settled();
      expect(unhandled).not.toHaveBeenCalled();
      expect(host!.textContent).toMatch(/could not/i);
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});
