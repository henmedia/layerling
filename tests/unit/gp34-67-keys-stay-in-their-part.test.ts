// @vitest-environment jsdom
import { act, createElement, useState, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { ShellWallsPlan, type ShellWallsPick } from "@/components/workplane/ShellWallsPlan";
import type { ShellDividerWall } from "@/lib/shellGridLimits";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * A key a part of the editor answers itself must not reach the editor's own listener on the window as well: there
 * Delete takes the selected body away and an arrow key moves it.
 */
let host: HTMLDivElement;
let root: Root;
let reached: string[] = [];
const note = (event: KeyboardEvent) => { reached.push(event.key); };

beforeEach(() => {
  reached = [];
  window.addEventListener("keydown", note);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  window.removeEventListener("keydown", note);
  act(() => root.unmount());
  host.remove();
});

const show = (element: ReactElement) => act(() => root.render(element));
/** A key as the browser sends it: to whatever has the focus. */
const press = (key: string) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => { (document.activeElement ?? document.body).dispatchEvent(event); });
  return event;
};

const room = {
  width: 60,
  depth: 40,
  outline: [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }],
  compartments: [{ minX: 0, maxX: 60, minZ: 0, maxZ: 40, outline: [{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 40 }, { x: 0, z: 40 }], label: { x: 30, z: 20 } }],
} as unknown as Parameters<typeof ShellWallsPlan>[0]["room"];

const changed = vi.fn();
function Plan({ start, locked = false }: { start: ShellDividerWall[]; locked?: boolean }) {
  const [walls, setWalls] = useState(start);
  const [pick, setPick] = useState<ShellWallsPick>(null);
  return createElement(ShellWallsPlan, {
    room, walls, thickness: 2, pick, onPick: setPick, label: "plan", wallsDisabled: locked,
    wallLabel: (_wall: ShellDividerWall, index: number) => `wall ${index}`,
    compartmentLabel: (_compartment: unknown, index: number) => `compartment ${index}`,
    onWallChange: (index: number, wall: ShellDividerWall) => { changed(index); setWalls((now) => now.map((entry, at) => (at === index ? wall : entry))); },
    onWallRemove: (index: number) => { setPick(null); setWalls((now) => now.filter((_entry, at) => at !== index)); },
  } as Parameters<typeof ShellWallsPlan>[0]);
}
const wallAt = (at: number): ShellDividerWall => ({ dir: "z", at, from: 0, to: 40 });
const drawnWalls = () => Array.from(host.querySelectorAll<SVGElement>('[data-testid="shell-walls-wall"]'));

describe("a divider wall of Hollow with the focus", () => {
  it("is moved and taken away by the keys without the body in the scene", () => {
    changed.mockClear();
    show(createElement(Plan, { start: [wallAt(20), wallAt(40)] }));
    act(() => drawnWalls()[0].focus());
    press("ArrowRight");
    expect(changed).toHaveBeenCalledTimes(1);
    press("Delete");
    expect(drawnWalls()).toHaveLength(1);
    expect(reached).toEqual([]);
  });

  it("does not leave the next Delete or arrow to the body once the last wall is gone", () => {
    show(createElement(Plan, { start: [wallAt(20)] }));
    act(() => drawnWalls()[0].focus());
    press("Backspace");
    expect(drawnWalls()).toHaveLength(0);
    press("Backspace");
    press("Delete");
    press("ArrowLeft");
    expect(reached).toEqual([]);
  });

  it("keeps the keys of a compartment and of walls that cannot be changed too, and lets every other key go on", () => {
    show(createElement(Plan, { start: [wallAt(20)], locked: true }));
    act(() => host.querySelector<SVGElement>('[data-testid="shell-walls-compartment"]')!.focus());
    press("Delete");
    act(() => drawnWalls()[0].focus());
    press("Delete");
    // Kept from the window, the page's own answer to Alt with an arrow (a page back) has to be stopped here.
    expect(press("ArrowLeft").defaultPrevented).toBe(true);
    expect(drawnWalls()).toHaveLength(1);
    expect(reached).toEqual([]);
    press("Escape");
    press("t");
    expect(reached).toEqual(["Escape", "t"]);
  });
});

describe("the lists of the themes and the languages in the editor's title row", () => {
  it.each([["theme", ThemeSwitch], ["language", LanguageSwitch]] as const)("the %s list keeps the arrows, Home and End it is walked through with", (_name, Switch) => {
    show(createElement(Switch));
    const button = host.querySelector<HTMLButtonElement>("button")!;
    act(() => { button.focus(); button.click(); });
    const entries = Array.from(host.querySelectorAll<HTMLElement>("[role^=menuitem]"));
    expect(entries.length).toBeGreaterThan(1);
    press("Home");
    expect(document.activeElement).toBe(entries[0]);
    press("ArrowDown");
    expect(document.activeElement).toBe(entries[1]);
    press("End");
    press("ArrowUp");
    expect(reached).toEqual([]);
    // Closed, the button is one like any other in the title row: the arrows are the editor's again.
    act(() => { button.focus(); button.click(); });
    press("ArrowDown");
    expect(reached).toEqual(["ArrowDown"]);
  });
});
