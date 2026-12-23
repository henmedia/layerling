import { readFileSync } from "node:fs";
import * as lucide from "lucide-react";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

/*
 * Discussion #3005: with lucide-react 1.94 the old names FlipHorizontal2 and FlipVertical2 stood for each other's
 * picture, so "Left-right" showed the sign for top and bottom. What the picture draws is measured here, not its name.
 */

/** Which way the dashed axis in the middle of the icon runs. */
function drawnAxis(name: string) {
  const svg = renderToStaticMarkup(createElement((lucide as unknown as Record<string, ComponentType>)[name]));
  const upright = /d="M12 \d+v2"/.test(svg);
  const level = /d="M\d+ 12h-?2"|d="M\d+ 12H\d+"/.test(svg);
  return upright === level ? "unclear" : upright ? "upright" : "level";
}

const source = (file: string) => readFileSync(`apps/web/src/components/${file}`, "utf8");

/** The icon that stands in the button right after `marker`. */
function iconAfter(text: string, marker: string) {
  const at = text.indexOf(marker);
  expect(at, marker).toBeGreaterThan(0);
  return /<([A-Z][A-Za-z0-9]+)/.exec(text.slice(at))![1];
}

describe("the mirror buttons show the axis they mirror at (Discussion #3005)", () => {
  it("in the sketch", () => {
    const sketch = source("SketchWorkspace.tsx");
    expect(drawnAxis(iconAfter(sketch, 'onMirror("vertical")'))).toBe("upright");
    expect(drawnAxis(iconAfter(sketch, 'onMirror("horizontal")'))).toBe("level");
    expect(drawnAxis(iconAfter(sketch, 't("sketch.mirrorHint")'))).toBe("upright");
  });

  it("for the walls of a hollow box", () => {
    const walls = source("workplane/ShellWallsEditor.tsx");
    expect(drawnAxis(iconAfter(walls, 'shellMirroredWalls(walls, room, "x")'))).toBe("upright");
    expect(drawnAxis(iconAfter(walls, 'shellMirroredWalls(walls, room, "z")'))).toBe("level");
  });
});
