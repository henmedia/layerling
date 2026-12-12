import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { VIEW_BAR_BUTTONS, VIEW_BAR_COMMANDS } from "@/lib/viewBarHidden";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const viewport = read("apps/web/src/components/WorkplaneViewport.tsx");
const toolbar = read("apps/web/src/components/workplane/SecondaryToolbar.tsx");
const meshCore = read("apps/web/src/lib/editorMeshCore.ts");

describe("Antigravity round 39, point 29: view bar buttons in the command search", () => {
  it("has a command for each view bar button that only the bar ran, with the bar's own label", () => {
    const known = new Map<string, string>(VIEW_BAR_BUTTONS.map((button) => [button.id, button.label]));
    expect(VIEW_BAR_COMMANDS.map((command) => command.id).sort()).toEqual(
      ["cornerRuler", "faceSketch", "outlineSketch", "protractor", "scrollbars", "secondView", "section", "tape", "workplaneVisible"],
    );
    for (const command of VIEW_BAR_COMMANDS) expect(known.get(command.id)).toBe(command.label);
  });

  it("sends them from the palette and runs them in the view", () => {
    expect(toolbar).toContain("VIEW_BAR_COMMANDS.map(");
    expect(toolbar).toContain("new CustomEvent(VIEW_BAR_COMMAND_EVENT, { detail: { id } })");
    expect(viewport).toContain("window.addEventListener(VIEW_BAR_COMMAND_EVENT, run)");
    for (const command of VIEW_BAR_COMMANDS) expect(viewport).toMatch(new RegExp(`\\n    ${command.id}: `));
  });
});

describe("Antigravity round 39, point 24.1: a wrapped body tipped over", () => {
  it("takes the shortcut box round the cylinder only while it stands upright", () => {
    expect(meshCore).toContain("shape.cylinderWrap && shape.importedMesh && !ofVertices && !shape.rotationX && !shape.rotationZ");
  });
});
