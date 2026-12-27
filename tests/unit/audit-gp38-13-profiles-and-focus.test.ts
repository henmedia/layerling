// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { browserFillsScreen, focusBarReachesPanels, focusModeShown, isFocusModeKey } from "@/lib/focusMode";
import {
  MAX_WORKSPACE_PROFILES,
  MAX_WORKSPACE_PROFILE_NAME,
  mergedWorkspaceProfiles,
  normalizeWorkspaceProfileName,
  readWorkspaceProfiles,
  withWorkspaceProfile,
  writeWorkspaceProfiles,
} from "@/lib/workspaceProfiles";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-13: workspaceProfiles idempotency, focusMode, and ViewModeExit", () => {
  it("normalizeWorkspaceProfileName is idempotent and trims trailing spaces after max-length slicing", () => {
    const boundary = `${"a".repeat(MAX_WORKSPACE_PROFILE_NAME - 1)} b`;
    const once = normalizeWorkspaceProfileName(boundary);
    expect(once).toBe("a".repeat(MAX_WORKSPACE_PROFILE_NAME - 1));
    expect(normalizeWorkspaceProfileName(once)).toBe(once);

    const rand = mulberry32(381304);
    const alphabet = ["a", "B", "1", " ", "\t", "\n", "ä", "😀", "-", "_"];
    for (let trial = 0; trial < 200; trial += 1) {
      const len = Math.floor(rand() * 70);
      let raw = "";
      for (let i = 0; i < len; i += 1) raw += alphabet[Math.floor(rand() * alphabet.length)];
      const normalized = normalizeWorkspaceProfileName(raw);
      expect(Array.from(normalized).length).toBeLessThanOrEqual(MAX_WORKSPACE_PROFILE_NAME);
      expect(normalized).toBe(normalized.trim());
      expect(normalizeWorkspaceProfileName(normalized)).toBe(normalized);
    }
  });

  it("withWorkspaceProfile keeps the chosen name identical across writeWorkspaceProfiles and readWorkspaceProfiles", () => {
    const store = new Map<string, string>();
    const storage: Storage = {
      get length() { return store.size; },
      clear: () => store.clear(),
      getItem: (key) => store.get(key) ?? null,
      key: (i) => [...store.keys()][i] ?? null,
      removeItem: (key) => { store.delete(key); },
      setItem: (key, value) => { store.set(key, value); },
    };

    const rawName = `${"PrusaMK4".repeat(4)}1234567 extra`;
    const wanted = normalizeWorkspaceProfileName(rawName);
    const next = withWorkspaceProfile([], rawName, DEFAULT_WORKPLANE_WORKSPACE, 1)!;
    expect(next[0].name).toBe(wanted);
    expect(writeWorkspaceProfiles(next, storage)).toBe(true);
    const reread = readWorkspaceProfiles(storage);
    expect(reread).toHaveLength(1);
    expect(reread[0].name).toBe(wanted);
  });

  it("mergedWorkspaceProfiles preserves own profiles and caps at MAX_WORKSPACE_PROFILES", () => {
    const mk = (name: string) => ({ name, workspace: { ...DEFAULT_WORKPLANE_WORKSPACE }, snap: 1 as const });
    const own = Array.from({ length: 10 }, (_, i) => mk(`Own ${i}`));
    const fromFile = Array.from({ length: 10 }, (_, i) => mk(`File ${i}`));
    const merged = mergedWorkspaceProfiles(own, fromFile);
    expect(merged).toHaveLength(MAX_WORKSPACE_PROFILES);
    expect(merged.slice(0, 10).map((p) => p.name)).toEqual(own.map((p) => p.name));
  });

  it("focusMode helpers handle zoomed windows, invalid screen metrics, and keyboard shortcuts", () => {
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, outerWidth: 1920, screen: { width: 1920, height: 1080 } })).toBe(true);
    // 80% zoomed window (innerWidth 2400, outerWidth 1920, innerHeight 1200) must not trigger fullscreen on a 1080p screen when outer/inner scales height below 1080
    expect(browserFillsScreen({ innerWidth: 2400, innerHeight: 1200, outerWidth: 1920, screen: { width: 1920, height: 1080 } })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, screen: { width: 0, height: 0 } })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, screen: null })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: true }) })).toBe(true);

    expect(focusModeShown(false, true, false)).toBe(true);
    expect(focusModeShown(false, true, true)).toBe(false);
    expect(focusModeShown(true, true, true)).toBe(true);
    expect(focusBarReachesPanels(500, 1000, 1)).toBe(true);
    expect(focusBarReachesPanels(500, 1600, 1)).toBe(false);

    expect(isFocusModeKey({ key: "F", code: "KeyF", ctrlKey: true, metaKey: false, shiftKey: true, altKey: false })).toBe(true);
    expect(isFocusModeKey({ key: "F", code: "KeyF", ctrlKey: true, metaKey: false, shiftKey: true, altKey: true })).toBe(false);
    expect(isFocusModeKey({ key: "f", code: "KeyF", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false })).toBe(false);
  });

  it("FocusModeBar and ViewModeExit maintain accessibility, cleanup, and sketch-mode turntable gating", () => {
    const focusBar = readFileSync(resolve(__dirname, "../../apps/web/src/components/workplane/FocusModeBar.tsx"), "utf8");
    expect(focusBar).toContain("data-help-exempt");
    expect(focusBar).toContain('root.removeAttribute("data-focus-bar")');

    const viewExit = readFileSync(resolve(__dirname, "../../apps/web/src/components/workplane/ViewModeExit.tsx"), "utf8");
    // Turntable and save menu are only available in presentation when onTurntable is supplied (never in flat sketches)
    expect(viewExit).toContain('const canSave = mode === "presentation" && onTurntable && saving;');
    expect(viewExit).toContain('window.removeEventListener("pointermove", wake);');
    expect(viewExit).toContain('window.removeEventListener("pointerdown", wake);');
    expect(viewExit).toContain('window.removeEventListener("pointerdown", onPointerDown, true);');
  });
});
