// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

const repoRoot = resolve(__dirname, "../..");

function readMessage(language: string, key: string): string {
  const file = join(repoRoot, "apps", "web", "src", "lib", `messages.${language}.ts`);
  const text = readFileSync(file, "utf8");
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`"${escapedKey}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(text);
  if (!match) throw new Error(`Missing key ${key} in messages.${language}.ts`);
  return match[1];
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function mountConeInspector(overrides: Partial<WorkplaneShape>): HTMLDivElement {
  const coneAsset = toolbarShapeAssets.find((entry) => entry.kind === "cone")!;
  const shape: WorkplaneShape = {
    ...makeShapeFromAsset(coneAsset, { x: 0, z: 0, elevation: 0 }),
    id: "cone-test",
    width: 20,
    depth: 20,
    size: 20,
    height: 20,
    ...overrides,
  };
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape,
    snap: 1,
    snapOpen: false,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate: vi.fn(),
    onSnapChange: vi.fn(),
    onSnapOpenChange: vi.fn(),
    onUnitsChange: vi.fn(),
    showStuds: false,
    onObjectSnapChange: vi.fn(),
    onSnapHighlightChange: vi.fn(),
  })));
  return host;
}

function topRadiusHintElement(container: HTMLElement): HTMLParagraphElement | null {
  const row = container.querySelector<HTMLLabelElement>('label[data-property="topRadius"]');
  expect(row).not.toBeNull();
  const next = row!.nextElementSibling;
  if (next && next.matches("p.property-hint")) return next as HTMLParagraphElement;
  return null;
}

describe("Audit gp27-01: tip-down cone Top Radius hint", () => {
  it("shows the tip-down hint instead of the bottom-circle hint on a tip-down cone (baseRadius === 0)", () => {
    const container = mountConeInspector({ baseRadius: 0, topRadius: 10, width: 20, depth: 20, size: 20 });
    const hint = topRadiusHintElement(container);
    expect(hint).not.toBeNull();
    expect(hint!.textContent).not.toBe(t("prop.coneTopRadiusHint"));
    expect(hint!.textContent).toBe(readMessage("en", "prop.coneTopRadiusTipDownHint"));
  });

  it("also shows the tip-down hint when a tip-down cone has topRadius 0", () => {
    const container = mountConeInspector({ baseRadius: 0, topRadius: 0, width: 20, depth: 20, size: 20 });
    const hint = topRadiusHintElement(container);
    expect(hint).not.toBeNull();
    expect(hint!.textContent).toBe(readMessage("en", "prop.coneTopRadiusTipDownHint"));
  });

  it("keeps prop.coneTopRadiusHint for cones with a base radius when topRadius > baseRadius", () => {
    const container = mountConeInspector({ baseRadius: 5, topRadius: 10, width: 10, depth: 10, size: 10 });
    const hint = topRadiusHintElement(container);
    expect(hint).not.toBeNull();
    expect(hint!.textContent).toBe(t("prop.coneTopRadiusHint"));
  });

  it("shows only the general Top Radius explanation for upright cones where topRadius <= baseRadius", () => {
    const container1 = mountConeInspector({ baseRadius: 10, topRadius: 0, width: 20, depth: 20, size: 20 });
    expect(topRadiusHintElement(container1)?.textContent).toBe(t("prop.topRadiusHint"));

    act(() => root?.unmount());
    host?.remove();
    root = null;
    host = null;

    const container2 = mountConeInspector({ baseRadius: 10, topRadius: 5, width: 20, depth: 20, size: 20 });
    expect(topRadiusHintElement(container2)?.textContent).toBe(t("prop.topRadiusHint"));
  });

  it("provides a translated prop.coneTopRadiusTipDownHint in all 27 languages", () => {
    const english = readMessage("en", "prop.coneTopRadiusTipDownHint");
    expect(english.length).toBeGreaterThan(10);
    for (const language of LANGUAGES) {
      const tipDownHint = readMessage(language, "prop.coneTopRadiusTipDownHint");
      const baseHint = readMessage(language, "prop.coneTopRadiusHint");
      expect(tipDownHint.trim().length, `${language}: empty tip-down hint`).toBeGreaterThan(0);
      expect(tipDownHint, `${language}: tip-down hint must differ from base hint`).not.toBe(baseHint);
      if (language !== "en") {
        expect(tipDownHint, `${language}: tip-down hint must be translated`).not.toBe(english);
      }
    }
  });
});
