// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.scrollTo ??= () => {};

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("Audit gp56-01: ShapeInspector TextBlockCard default text", () => {
  it("passes the same default 'TEXT' to TextBlockCard as to the Text field when shape.text is omitted", () => {
    const shape = {
      id: "t-legacy",
      name: "Text",
      kind: "text",
      color: "#cf101b",
      x: 0,
      z: 0,
      elevation: 0,
      rotation: 0,
      width: 40,
      depth: 10,
      height: 4,
      size: 40,
    } as WorkplaneShape;
    act(() => {
      root.render(createElement(ShapeInspector, {
        shape,
        workspace: DEFAULT_WORKPLANE_WORKSPACE,
        onUpdate: vi.fn(),
        onDelete: vi.fn(),
        onTextBlock: vi.fn(),
      }));
    });
    const cardButton = Array.from(host.querySelectorAll<HTMLButtonElement>(".property-card-header"))
      .find((btn) => btn.textContent?.includes(t("textBlock.title")));
    expect(cardButton).toBeDefined();
    act(() => cardButton!.click());
    const area = host.querySelector<HTMLTextAreaElement>(`#text-block-${shape.id} textarea`);
    expect(area?.value).toBe("TEXT\n");
    const source = readFileSync("apps/web/src/components/workplane/ShapeInspector.tsx", "utf8");
    expect(source).toContain('text={shape.text ?? "TEXT"}');
  });
});
