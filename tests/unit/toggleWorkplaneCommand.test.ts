import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMAND_KEYWORDS, COMMAND_SHORTCUTS } from "../../apps/web/src/lib/commandKeywords";
import { searchCommands } from "../../apps/web/src/lib/commandSearch";

// Discussion #2545: "Hide workplane" is a command of the command search, so a key of one's own can switch the plate on and off.
const read = (path: string) => readFileSync(new URL(`../../apps/web/src/${path}`, import.meta.url), "utf8");

describe("the command Hide workplane", () => {
  it("is found by the words of the view bar's eye and has no key of its own by default", () => {
    expect(COMMAND_KEYWORDS["toggle-workplane"]).toBeDefined();
    expect(COMMAND_SHORTCUTS["toggle-workplane"]).toBeUndefined();
    const commands = [{ id: "toggle-workplane", label: "Hide workplane", group: "View", keywords: COMMAND_KEYWORDS["toggle-workplane"], enabled: true }];
    for (const query of ["hide workplane", "build plate", "underside", "ausblenden"]) {
      expect(searchCommands(commands, query).map((c) => c.id)).toEqual(["toggle-workplane"]);
    }
  });

  it("sends the event that the viewport listens for, and the listener flips the same state as the button", () => {
    const toolbar = read("components/workplane/SecondaryToolbar.tsx");
    const viewport = read("components/WorkplaneViewport.tsx");
    expect(toolbar).toContain('plain("toggle-workplane"');
    expect(toolbar).toContain('new Event("layerling:toggle-workplane")');
    expect(viewport).toContain('addEventListener("layerling:toggle-workplane", toggle)');
    expect(viewport).toContain("setWorkplaneLayerHidden((current) => !current)");
  });
});

describe("the second view and the plate switch of the 3D view (Antigravity round 1 of #2545)", () => {
  it("decides alone about the plates it draws and gives the children their state back", () => {
    const second = read("components/workplane/SecondViewWindow.tsx");
    expect(second).toContain("const plateChildren = state.workplaneLayer.children.map((child) => [child, child.visible] as const);");
    expect(second).toContain("state.workplaneLayer.visible = true;");
    expect(second).toContain("child.visible = !workplaneHiddenRef.current");
    expect(second).toContain("for (const [child, visible] of plateChildren) child.visible = visible;");
  });
});
