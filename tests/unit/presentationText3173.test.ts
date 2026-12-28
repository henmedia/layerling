// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { belowButtons } from "@/components/workplane/PresentationTextTool";
import { ViewModeExit } from "@/components/workplane/ViewModeExit";
import { DEFAULT_WORKSPACE_SETTINGS } from "@/lib/workplaneSettings";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import {
  DEFAULT_PRESENTATION_TEXT,
  normalizePresentationText,
  presentationTextOf,
  PRESENTATION_TEXT_MAX_LENGTH,
  readPresentationText,
  storedPresentationText,
  subscribeToPresentationText,
  writePresentationText,
  type PresentationText,
} from "@/lib/presentationText";
import { layPresentationText, presentationTextLayout } from "@/lib/presentationTextDrawing";
import { takeBackDesignStorage, writeDesignStorageValues } from "@/lib/designStorageCleanup";
import { designSidesOf, joinedSides, sidesContents, sidesUnsent } from "@/lib/serverDesignParts";
import type { TurnSaving } from "@/lib/useTurnRecording";

/* Discussion #3173: a text beside the model in the presentation, kept with the design. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
  window.localStorage.clear();
});
const text = (patch: Partial<PresentationText> = {}): PresentationText => ({ ...DEFAULT_PRESENTATION_TEXT, text: "Drawers\nFor: Client", ...patch });

describe("the text of the presentation", () => {
  it("keeps what is being typed, and cuts whole letters", () => {
    expect(presentationTextOf("Box \r\nV1 \n")).toBe("Box \nV1 \n");
    expect(presentationTextOf("a\u0000b\tc")).toBe("ab c");
    expect(Array.from(presentationTextOf("😀".repeat(700)))).toHaveLength(PRESENTATION_TEXT_MAX_LENGTH);
    expect(presentationTextOf("x\n".repeat(50)).split("\n")).toHaveLength(20);
  });

  it("is nothing only where everything is as in a new design", () => {
    expect(normalizePresentationText({ ...DEFAULT_PRESENTATION_TEXT })).toBeNull();
    expect(normalizePresentationText({ color: "#FFF" })).toEqual({ ...DEFAULT_PRESENTATION_TEXT, color: "#ffffff" });
    expect(normalizePresentationText({ text: "a", box: "", color: "red", corner: "middle" })).toEqual({ ...DEFAULT_PRESENTATION_TEXT, text: "a", box: "" });
  });

  it("is kept per design, as one object while it stays the same, and told to its readers", () => {
    const told = vi.fn();
    cleanups.push(subscribeToPresentationText(told));
    writePresentationText("p1", text());
    expect(told).toHaveBeenCalledTimes(1);
    expect(readPresentationText("p1")).toEqual(text());
    expect(readPresentationText("p1")).toBe(readPresentationText("p1"));
    expect(readPresentationText("p2")).toBe(DEFAULT_PRESENTATION_TEXT);
    const first = readPresentationText("p1");
    writePresentationText("p2", text({ text: "other" }));
    expect(readPresentationText("p2").text).toBe("other");
    expect(readPresentationText("p1")).toBe(first);
    writePresentationText("p1", null);
    expect(window.localStorage.getItem("layerling.presentationText.p1")).toBeNull();
  });

  it("lasts on the page where the storage refuses it, but does not count as stored", () => {
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    writePresentationText("p3", text());
    expect(readPresentationText("p3").text).toBe(text().text);
    expect(storedPresentationText("p3").text).toBe("");
    full.mockRestore();
    writePresentationText("p3", null);
    expect(readPresentationText("p3").text).toBe("");
  });

  it("shows what stands there again once a write beside the design was taken back, and after another tab wrote", () => {
    const key = "layerling.presentationText.p4";
    writePresentationText("p4", text({ text: "Old" }));
    const old = window.localStorage.getItem(key);
    const told = vi.fn();
    cleanups.push(subscribeToPresentationText(told));
    writePresentationText("p4", text({ text: "New" }));
    writeDesignStorageValues(new Map([[key, old]]), { written: new Map([[key, window.localStorage.getItem(key)]]) });
    expect(told).toHaveBeenCalledTimes(2);
    expect(readPresentationText("p4").text).toBe("Old");
    const refuse = () => {
      const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
      writePresentationText("p4", text({ text: "Refused" }));
      full.mockRestore();
      expect(readPresentationText("p4").text).toBe("Refused");
    };
    refuse();
    writeDesignStorageValues(new Map([[key, old]]), { written: new Map([[key, old]]) });
    expect(readPresentationText("p4").text).toBe("Old");
    // What was typed after the write that is taken back stays.
    refuse();
    writeDesignStorageValues(new Map([[key, "older"]]), { written: new Map([[key, "another"]]) });
    expect(readPresentationText("p4").text).toBe("Refused");
    writePresentationText(null, text({ text: "No id" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(readPresentationText("p4").text).toBe("Old");
    expect(readPresentationText(null).text).toBe("No id");
    writePresentationText(null, null);
    refuse();
    window.dispatchEvent(new StorageEvent("storage", { key }));
    expect(readPresentationText("p4").text).toBe("Old");
    refuse();
    takeBackDesignStorage("p4");
    expect(readPresentationText("p4")).toBe(DEFAULT_PRESENTATION_TEXT);
  });

  it("goes along in the .lyl", async () => {
    const pack = (presentationText?: PresentationText | null) => exportLylProject({
      projectId: "p1", projectName: "Cup", createdAt: 1, modifiedAt: 2, shapes: [], history: [], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKSPACE_SETTINGS, snapGrid: 1, placementElevation: 0, presentationText,
    });
    expect((await importLylProject(await pack(text({ corner: "topRight" })))).presentationText).toEqual(text({ corner: "topRight" }));
    expect((await importLylProject(await pack(null))).presentationText).toBeUndefined();
    writePresentationText("p1", text());
    expect((await importLylProject(await pack())).presentationText).toEqual(text());
  });
});

describe("the text and the server file", () => {
  const sides = (presentationText: PresentationText | null) => designSidesOf({ presentationText });
  it("takes what one side alone changed, and the one of here where both did", () => {
    const known = { sides: sidesContents(sides(text())) };
    expect(joinedSides(known, sides(text()), sides(text({ text: "there" })), "theirs").presentation?.text).toBe("there");
    expect(joinedSides(known, sides(text({ text: "here" })), sides(text()), "theirs").presentation?.text).toBe("here");
    expect(joinedSides(known, sides(text({ text: "here" })), sides(text({ text: "there" })), "theirs").presentation?.text).toBe("here");
    expect(joinedSides(known, sides(null), sides(text()), "theirs").presentation).toBeNull();
  });

  it("knows that a file known from before there was a text held none", () => {
    const old = sidesContents(sides(null));
    old.delete("presentation");
    expect(sidesUnsent({ sides: old }, sides(null))).toBe(false);
    expect(sidesUnsent({ sides: old }, sides(text()))).toBe(true);
    expect(joinedSides({ sides: old }, sides(text()), sides(null), "theirs").presentation).toEqual(text());
    expect(joinedSides({ sides: old }, sides(null), sides(text()), "theirs").presentation).toEqual(text());
  });
});

describe("how it is set", () => {
  // Every letter is half as wide as the text is high.
  const context = { font: "", measureText(line: string) { return { width: Array.from(line).length * parseFloat(this.font) * 0.5 } as TextMetrics; } };
  const set = (shown: PresentationText, width: number, height: number) => presentationTextLayout(context as never, shown, width, height, "x");

  it("stands in its corner, inside the picture, and is nothing without a text", () => {
    for (const [width, height] of [[1920, 1000], [640, 334], [375, 812]]) {
      for (const corner of ["topLeft", "topRight", "bottomLeft", "bottomRight"] as const) {
        const layout = set(text({ corner }), width, height)!;
        expect(layout.x).toBeGreaterThan(0);
        expect(layout.y).toBeGreaterThan(0);
        expect(layout.x + layout.width).toBeLessThan(width);
        expect(layout.y + layout.height).toBeLessThan(height);
        expect(layout.x < width - layout.x - layout.width).toBe(corner.endsWith("Left"));
        expect(layout.y < height - layout.y - layout.height).toBe(corner.startsWith("top"));
      }
    }
    expect(set(text({ text: " \n" }), 640, 334)).toBeNull();
    expect(set(text({ on: false }), 640, 334)).toBeNull();
  });

  it("stays readable in a small GIF, and breaks long lines and words", () => {
    expect(parseFloat(set(text(), 640, 334)!.font)).toBe(13);
    expect(parseFloat(set(text(), 1920, 1000)!.font)).toBeGreaterThan(20);
    const words = set(text({ text: "one two three four five six seven eight nine ten eleven twelve thirteen" }), 375, 812)!;
    expect(words.lines.length).toBeGreaterThan(1);
    expect(words.lines.map((line) => line.text).join(" ")).toBe("one two three four five six seven eight nine ten eleven twelve thirteen");
    const long = set(text({ text: "X".repeat(300) }), 640, 334)!;
    expect(long.lines.map((line) => line.text).join("")).toBe("X".repeat(300));
    expect(long.x + long.width).toBeLessThan(640);
    // Spaces at the end of a line that just fits make no empty line.
    const room = long.lines[0].text.length;
    expect(set(text({ text: `${"a".repeat(room)}  \nSecond` }), 640, 334)!.lines.map((line) => line.text)).toEqual(["a".repeat(room), "Second"]);
    expect(set(text({ text: "one\n\ntwo" }), 640, 334)!.lines.map((line) => line.text)).toEqual(["one", "", "two"]);
    const full = set(text({ text: "line\n".repeat(20) }), 640, 334)!;
    expect(full.height).toBeLessThanOrEqual(334);
  });

  it("runs from the right where its letters do", () => {
    expect(set(text({ text: "12 שלום\nHello\nمرحبا" }), 640, 334)!.lines.map((line) => line.rtl)).toEqual([true, false, true]);
  });

  it("lies over the pixels of the picture itself, which the GIF is made of", () => {
    const picture = { width: 3, height: 2, data: new Uint8ClampedArray(24).fill(100) };
    layPresentationText(picture, { x: 1, y: 1, image: { width: 3, height: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 200, 200, 200, 128, 9, 9, 9, 255]) } as ImageData });
    expect([...picture.data.slice(12, 16)]).toEqual([100, 100, 100, 100]);
    expect([...picture.data.slice(16, 20)]).toEqual([255, 0, 0, 100]);
    expect([...picture.data.slice(20, 24)]).toEqual([150, 150, 150, 100]);
    expect([...picture.data.slice(0, 12)]).toEqual(new Array(12).fill(100));
  });
});

describe("the text on the screen", () => {
  it("stands below the buttons where they are above it, and nowhere else", () => {
    const rows = [{ left: 65, right: 365, bottom: 42 }, { left: 80, right: 365, bottom: 80 }];
    expect(belowButtons({ x: 14, y: 14, width: 200 }, rows)).toBe(90);
    expect(belowButtons({ x: 14, y: 14, width: 40 }, rows)).toBe(14);
    expect(belowButtons({ x: 14, y: 300, width: 200 }, rows)).toBe(300);
    expect(belowButtons({ x: 14, y: 14, width: 200 }, [])).toBe(14);
  });
});

describe("the button \"Text\"", () => {
  function show(sketch = false) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const saving = { state: { phase: "idle" }, menuOpen: false, setMenuOpen: vi.fn(), videoKind: "mp4", save: vi.fn(), cancel: vi.fn(), escape: vi.fn() } as unknown as TurnSaving;
    function Holder() {
      const [background, setBackground] = useState(false);
      const [open, setOpen] = useState(false);
      return createElement(ViewModeExit, {
        mode: "presentation", onLeave: () => undefined, turntable: false, onTurntable: sketch ? undefined : () => undefined, saving,
        backgroundOpen: background, onBackgroundOpenChange: setBackground, textOpen: open, onTextOpenChange: setOpen, projectId: "p1",
      });
    }
    act(() => root.render(createElement(Holder)));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });
    const buttons = () => [...host.querySelectorAll<HTMLButtonElement>(".view-mode-background > button")];
    return { host, buttons, dialogs: () => [...host.querySelectorAll<HTMLElement>("[role=dialog]")] };
  }
  const type = (field: HTMLTextAreaElement, value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

  it("takes a text as it is typed, and shows it again when it was off", () => {
    writePresentationText("p1", text({ text: "", on: false }));
    const { buttons, dialogs } = show();
    act(() => buttons()[1].click());
    const field = dialogs()[0].querySelector("textarea")!;
    expect(document.activeElement).toBe(field);
    type(field, "Box \n");
    expect(field.value).toBe("Box \n");
    expect(readPresentationText("p1")).toEqual(text({ text: "Box \n" }));
    act(() => dialogs()[0].querySelector<HTMLInputElement>("[role=switch]")!.click());
    expect(readPresentationText("p1")).toEqual(text({ text: "Box \n", on: false }));
  });

  it("colours the letters and the box for themselves, and takes the box away", () => {
    const { buttons, dialogs } = show();
    act(() => buttons()[1].click());
    const press = (selector: string, index = 0) => act(() => dialogs()[0].querySelectorAll<HTMLButtonElement>(selector)[index].click());
    press(".workspace-color-presets button", 0);
    press(".view-mode-text-row button", 5);
    press(".workspace-color-presets button", 4);
    press(".view-mode-text-row button", 1);
    expect(readPresentationText("p1")).toEqual({ on: true, text: "", color: "#ffffff", box: "#000000", corner: "topRight" });
    press(".view-mode-background-editor");
    expect(readPresentationText("p1").box).toBe("");
    press(".view-mode-background-editor");
    expect(readPresentationText("p1").box).toBe(DEFAULT_PRESENTATION_TEXT.box);
  });

  it("is one window at a time, closes by Esc in its field, and is not in a sketch", () => {
    const { buttons, dialogs } = show();
    act(() => buttons()[0].click());
    act(() => buttons()[1].click());
    expect(dialogs()).toHaveLength(1);
    act(() => { dialogs()[0].querySelector("textarea")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(dialogs()).toHaveLength(0);
    expect(document.activeElement).toBe(buttons()[1]);
    expect(show(true).buttons()).toHaveLength(0);
  });
});
