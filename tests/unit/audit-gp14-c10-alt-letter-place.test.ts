import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isFocusModeKey } from "@/lib/focusMode";
import * as keyPressed from "@/lib/keyPressed";
import { surfaceTextureClipboardKey } from "@/lib/surfaceTextureMemory";

// Alt+C/V/X (texture), Alt+D (drop together), Alt+W (workplane back) took the key's place as well as the letter, for
// Option on a Mac. On Dvorak or Colemak the key in C's place types another letter, which then ran the C command.
const alt = (key: string, code: string) => ({ key, code, altKey: true, ctrlKey: false, metaKey: false, shiftKey: false });
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../apps/web/src/${path}`, import.meta.url)), "utf8");

describe("a letter's key that types another letter", () => {
  it("is that other letter for the texture keys", () => {
    // Dvorak: J sits in C's place, K in V's, Q in X's.
    expect(surfaceTextureClipboardKey(alt("j", "KeyC"))).toBeNull();
    expect(surfaceTextureClipboardKey(alt("k", "KeyV"))).toBeNull();
    expect(surfaceTextureClipboardKey(alt("q", "KeyX"))).toBeNull();
    // Dvorak's C, in I's place, is C.
    expect(surfaceTextureClipboardKey(alt("c", "KeyI"))).toBe("copy");
    // Option on a Mac: a sign or a letter of no a-z, or a dead key, still counts by the place.
    expect(surfaceTextureClipboardKey(alt("ç", "KeyC"))).toBe("copy");
    expect(surfaceTextureClipboardKey(alt("Dead", "KeyC"))).toBe("copy");
    expect(surfaceTextureClipboardKey(alt("√", "KeyV"))).toBe("paste");
  });

  it("is told by one helper in keyPressed.ts", () => {
    const isLetterPressed = (keyPressed as Record<string, unknown>).isLetterPressed as ((event: { key?: string; code?: string }, letter: string) => boolean) | undefined;
    expect(isLetterPressed).toBeTypeOf("function");
    if (!isLetterPressed) return;
    expect(isLetterPressed({ key: "d", code: "KeyD" }, "d")).toBe(true);
    expect(isLetterPressed({ key: "D", code: "KeyD" }, "d")).toBe(true);
    expect(isLetterPressed({ key: "∂", code: "KeyD" }, "d")).toBe(true);
    expect(isLetterPressed({ key: "e", code: "KeyD" }, "d")).toBe(false);
    expect(isLetterPressed({ key: ",", code: "KeyW" }, "w")).toBe(true);
    expect(isLetterPressed({ key: "z", code: "KeyW" }, "w")).toBe(false);
    // A keyboard of another script goes by the place, as pressedKey does.
    expect(isLetterPressed({ key: "в", code: "KeyD" }, "d")).toBe(true);
  });

  it("is that other letter for focus mode, Alt+D and Alt+W", () => {
    // Dvorak: U sits in F's place.
    expect(isFocusModeKey({ key: "U", code: "KeyF", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(false);
    expect(isFocusModeKey({ key: "F", code: "KeyY", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(read("components/LayerlingEditor.tsx")).toContain('(key === "d" || (event.altKey && isLetterPressed(event, "d")))');
    expect(read("components/WorkplaneViewport.tsx")).toContain('event.altKey && !event.ctrlKey && !event.metaKey && isLetterPressed(event, "w")');
  });
});
