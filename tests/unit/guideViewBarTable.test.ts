import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { loadMessages, ownIconSvg, readChapters, readGuideIcons, renderBlocks, renderInline } from "../../scripts/build-guide.mjs";

// Discussion #2297: the view bar as a table with the program's own icons, printable on its own.
vi.setConfig({ testTimeout: 30_000 });

const root = join(__dirname, "..", "..");

describe("guide icons", () => {
  it("draws a Lucide icon and the program's own icons from their sources", async () => {
    const icons = await readGuideIcons(["{{icon:house}} {{icon:GridEyeIcon}} {{icon:ToolbarNoteIcon}}"]);
    expect(icons.house).toMatch(/^<svg [^>]*viewBox="0 0 24 24"[^>]*>(<path [^>]+\/>)+<\/svg>$/);
    // The eye over the grid, without the strike it draws only when switched off.
    expect(icons.GridEyeIcon).toContain('<circle cx="12" cy="7.5" r="2" />');
    expect(icons.GridEyeIcon).toContain('stroke-width="1.5"');
    expect(icons.GridEyeIcon).not.toContain("M4 2.5 20 12.5");
    // The toolbar set: 48 grid, its faint fill.
    expect(icons.ToolbarNoteIcon).toContain('viewBox="0 0 48 48"');
    expect(icons.ToolbarNoteIcon).toContain('fill="currentColor" opacity="0.14" stroke="none"');
  });

  it("stops the build on an icon that does not exist", async () => {
    await expect(readGuideIcons(["{{icon:no-such-icon}}"])).rejects.toThrow(/no-such-icon/);
    expect(() => ownIconSvg("export function Other() {}", "Missing")).toThrow(/Missing/);
    expect(() => renderInline("{{icon:house}}", { language: "en", icons: {} })).toThrow(/house/);
  });

  it("puts the icon inline without touching its markup", async () => {
    const icons = await readGuideIcons(["{{icon:house}}"]);
    const html = renderInline("{{icon:house}} **Home**", { language: "en", icons });
    expect(html).toContain(`<span class="ui-icon">${icons.house}</span>`);
    expect(html).toContain("<strong>Home</strong>");
  });
});

describe("print-table", () => {
  it("wraps the next table with a print button and names the buttons without quotation marks", async () => {
    const messages = await loadMessages("en");
    const { html } = renderBlocks("{{print-table}}\n\n| | Button |\n|---|---|\n| x | {{ui:camera.home}} |\n", { language: "en", messages, headingCount: { value: 0 } });
    expect(html).toMatch(/^<div class="print-sheet"><p class="print-sheet-actions"><button type="button" class="print-sheet-button">/);
    expect(html).toContain(messages["shortcuts.print"]);
    expect(html).toContain(`<strong class="ui">${messages["camera.home"]}</strong>`);
  });

  it("refuses a print-table without a table after it", () => {
    expect(() => renderBlocks("{{print-table}}\n\nJust text.\n", { language: "en", messages: {}, headingCount: { value: 0 } })).toThrow(/print-table/);
  });
});

describe("the view bar table", () => {
  it("lists in every language each button the view bar has", async () => {
    const bar = readFileSync(join(root, "apps", "web", "src", "components", "WorkplaneViewport.tsx"), "utf8");
    const english = (await readChapters("en")).find((chapter) => chapter.number === "02")!;
    const rows = (body: string) => body.slice(body.indexOf("{{print-table}}")).split("\n").filter((line) => line.startsWith("| {{icon:")).map((line) => /\{\{ui:([\w.]+)\}\}/.exec(line)![1]);
    const keys = rows(english.body);
    expect(keys.length).toBeGreaterThan(20);
    for (const key of keys) expect(bar.includes(`"${key}"`) || bar.includes(`\`${key.replace(/\.all$/, ".")}`) || key === "detail.title" || key === "editor.tool.note" || key === "visibility.notes").toBe(true);
    for (const language of ["de", "fr", "es", "it", "nl", "pl", "cs", "da", "sv", "ru", "sl", "ar", "zh-cn", "zh-tw", "hu", "pt-pt", "uk"]) {
      const chapter = (await readChapters(language)).find((entry) => entry.number === "02")!;
      expect(rows(chapter.body), language).toEqual(keys);
    }
  });
});
