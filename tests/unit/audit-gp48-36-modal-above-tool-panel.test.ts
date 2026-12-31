import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globalsCss = readFileSync("apps/web/src/app/globals.css", "utf8");

function zIndexOf(selector: string): number {
  const idx = globalsCss.indexOf(`${selector} {`);
  expect(idx, `${selector} not found`).toBeGreaterThan(-1);
  const block = globalsCss.slice(idx, globalsCss.indexOf("}", idx));
  const match = block.match(/z-index:\s*(\d+)/);
  expect(match, `z-index missing in ${selector}`).not.toBeNull();
  return Number(match![1]);
}

describe("Audit gp48-36: modal dialogs stack above floating tool panels", () => {
  it("keeps .workspace-modal and its stacking-context ancestors above .edge-modifier-panel and below .workspace-color-popover", () => {
    const modalZ = zIndexOf(".workspace-modal");
    const ancestorZ = zIndexOf(".editor-body:has(.workspace-modal),\n.workplane-stage:has(> .workspace-modal)");
    const toolPanelZ = zIndexOf(".edge-modifier-panel");
    const colorPopoverZ = zIndexOf(".workspace-color-popover");
    expect(modalZ).toBeGreaterThan(toolPanelZ);
    expect(ancestorZ).toBeGreaterThan(toolPanelZ);
    expect(modalZ).toBeLessThan(colorPopoverZ);
    expect(ancestorZ).toBeLessThan(colorPopoverZ);
  });

  it("keeps what the program reports readable in front of an open dialog", () => {
    expect(zIndexOf("body:has(.workspace-modal) .editor-status")).toBeGreaterThan(zIndexOf(".workspace-modal"));
  });
});
