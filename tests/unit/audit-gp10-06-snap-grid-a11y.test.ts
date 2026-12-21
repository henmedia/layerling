import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const INSPECTOR_TSX = path.resolve(process.cwd(), "apps/web/src/components/workplane/ShapeInspector.tsx");
const SNAP_MENU_TSX = path.resolve(process.cwd(), "apps/web/src/components/workplane/SnapGridMenu.tsx");

describe("Audit gp10-06: SnapGridControl and SnapGridMenu ARIA state and Escape handling", () => {
  it("gives SnapGridControl trigger type=button, aria-label, aria-expanded, aria-haspopup, and Escape close", () => {
    const source = fs.readFileSync(INSPECTOR_TSX, "utf8");
    const start = source.indexOf("export function SnapGridControl(");
    expect(start).toBeGreaterThan(-1);
    const snippet = source.slice(start, start + 3400);
    expect(snippet).toContain('type="button"');
    expect(snippet).toContain('className="snap-select"');
    expect(snippet).toContain('aria-label={`${t("inspector.snapGrid")}: ${label(snap)}`}');
    expect(snippet).toContain("aria-expanded={snapOpen}");
    expect(snippet).toContain('aria-haspopup="dialog"');
    expect(snippet).toContain('event.key !== "Escape"');
    expect(snippet).toContain("markEscapeHandled(event)");
    expect(snippet).toContain("onSnapOpenChange(false)");
    expect(snippet).toContain("selectRef.current?.focus()");
  });

  it("exposes aria-pressed on SnapGridMenuItems options and role=dialog on SnapGridPointerMenu", () => {
    const source = fs.readFileSync(SNAP_MENU_TSX, "utf8");
    expect(source).toContain('aria-pressed={size === snap}');
    const pointerStart = source.indexOf("className=\"snap-menu snap-menu-at-pointer\"");
    expect(pointerStart).toBeGreaterThan(-1);
    const pointerSnippet = source.slice(pointerStart - 40, pointerStart + 200);
    expect(pointerSnippet).toContain('role="dialog"');
  });
});
