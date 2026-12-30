import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/languages";
import { libraryShapeAssets, shapeAssetMenuLabel } from "@/lib/shapeCatalog";
import {
  SHAPE_LIBRARY_SECTIONS,
  SHAPE_LIBRARY_SECTION_LABELS,
  shapeLibraryIcon,
  shapeLibraryLabelKey,
} from "@/lib/shapeLibraryData";
import {
  PRINT_SHEET_IMAGE_TIMEOUT_MS,
  PRINT_SHEET_SCRIPT,
  loadMessages,
  readChapters,
  renderBlocks,
  renderPrintAll,
  renderShapeSheet,
  searchEntries,
  slugify,
} from "../../scripts/build-guide.mjs";

// Discussion #3194: printable overview of the entire shape library in chapter 3 of the guide.
vi.setConfig({ testTimeout: 30_000 });

const root = join(__dirname, "..", "..");
const publicDir = join(root, "apps", "web", "public");

describe("shape library data parity", () => {
  it("shares the exact icon path and label with every library shape in shapeCatalog", async () => {
    await setLanguage("en", false);
    const messagesEn = await loadMessages("en");
    const expectedIds = SHAPE_LIBRARY_SECTIONS.flatMap((section) => section.shapes);
    expect(libraryShapeAssets.map((asset) => asset.id).sort()).toEqual([...expectedIds].sort());

    for (const asset of libraryShapeAssets) {
      expect(shapeLibraryIcon(asset.id), asset.id).toBe(asset.menuIcon);
      expect(existsSync(join(publicDir, shapeLibraryIcon(asset.id))), asset.id).toBe(true);
      const key = shapeLibraryLabelKey(asset.id);
      expect(key, asset.id).toBeTruthy();
      expect(messagesEn[key!], asset.id).toBe(shapeAssetMenuLabel(asset));
    }
  });
});

describe("renderShapeSheet and {{shape-sheet}}", () => {
  it("renders every entry of SHAPE_LIBRARY_SECTIONS exactly once, in order, with existing picture and translated name", async () => {
    const expectedIds = SHAPE_LIBRARY_SECTIONS.flatMap((section) => section.shapes);

    for (const language of ["en", "de", "ar"] as const) {
      await setLanguage(language, false);
      const messages = await loadMessages(language);
      const html = renderShapeSheet({ messages, knownShapeIds: libraryShapeAssets.map((asset) => asset.id) });
      const dom = new JSDOM(html);
      const sections = [...dom.window.document.querySelectorAll(".shape-sheet-section")];
      expect(sections.map((el) => el.querySelector(".shape-sheet-heading")?.textContent)).toEqual(
        SHAPE_LIBRARY_SECTIONS.map((section) => messages[SHAPE_LIBRARY_SECTION_LABELS[section.id]]),
      );

      const tiles = [...dom.window.document.querySelectorAll(".shape-sheet-tile")];
      expect(tiles).toHaveLength(expectedIds.length);
      const actualSrcs = tiles.map((tile) => tile.querySelector("img")?.getAttribute("src"));
      expect(actualSrcs).toEqual(expectedIds.map((id) => `/${shapeLibraryIcon(id)}`));
      for (const tile of tiles) {
        const img = tile.querySelector("img")!;
        expect(img.getAttribute("alt")).toBe("");
        expect(img.getAttribute("width")).toBe("48");
        expect(img.getAttribute("height")).toBe("48");
        expect(img.getAttribute("loading")).toBe("lazy");
        expect(existsSync(join(publicDir, img.getAttribute("src")!.slice(1)))).toBe(true);
        expect(tile.querySelector(".shape-sheet-notes")).not.toBeNull();
      }
      const actualNames = tiles.map((tile) => tile.querySelector(".shape-sheet-name")?.textContent);
      expect(actualNames).toEqual(
        expectedIds.map((id) => {
          const asset = libraryShapeAssets.find((entry) => entry.id === id)!;
          return shapeAssetMenuLabel(asset);
        }),
      );
    }
    await setLanguage("en", false);
  });

  it("fails with a clear message when a shape has no picture, no name, no label key, no section or is duplicated", async () => {
    const messages = await loadMessages("en");
    expect(() => renderShapeSheet({ messages, iconExists: () => false })).toThrow(/has no picture/);
    expect(() => renderShapeSheet({ messages: { ...messages, "shape.box": "" } })).toThrow(/has no name/);
    expect(() => renderShapeSheet({ messages, labelKey: () => undefined })).toThrow(/has no label key/);
    expect(() => renderShapeSheet({ messages, knownShapeIds: [...libraryShapeAssets.map((a) => a.id), "orphanShape"] })).toThrow(/orphanShape.*has no section/);
    expect(() =>
      renderShapeSheet({
        messages,
        sections: [
          { id: "basic", shapes: ["box", "box"] },
        ],
      }),
    ).toThrow(/appears more than once/);
    expect(() =>
      renderShapeSheet({
        messages,
        sectionLabels: {} as typeof SHAPE_LIBRARY_SECTION_LABELS,
      }),
    ).toThrow(/has no label key/);
  });

  it("wraps {{shape-sheet}} with the shared print button and excludes tiles from the search index", async () => {
    const messages = await loadMessages("en");
    const markdown = [
      "## All shapes at a glance",
      "",
      "Printable overview with space for notes.",
      "",
      "{{shape-sheet}}",
    ].join("\n");
    const { html } = renderBlocks(markdown, { language: "en", messages, headingCount: { value: 0 } });
    expect(html).toContain('class="print-sheet shape-sheet-wrap"');
    expect(html).toContain('class="print-sheet-button"');
    expect(html).toContain(messages["shortcuts.print"]);

    const entries = searchEntries({ title: "Placing and adjusting shapes", summary: "Summary", html, path: "/guide/shapes.html" });
    const sectionEntry = entries.find((entry: { u: string }) => entry.u === "/guide/shapes.html#all-shapes-at-a-glance");
    expect(sectionEntry).toBeDefined();
    expect(sectionEntry.h).toBe("All shapes at a glance");
    expect(sectionEntry.t).toContain("Printable overview with space for notes.");
    expect(sectionEntry.t).not.toContain("Trapezohedron");
    expect(sectionEntry.t).not.toContain("Gridfinity");
  });

  it("keeps the sheet in print-all.html with eager images", async () => {
    const messages = await loadMessages("en");
    const { html } = renderBlocks("## All shapes at a glance\n\n{{shape-sheet}}\n", { language: "en", messages, headingCount: { value: 0 } });
    const page = renderPrintAll({
      language: "en",
      chapters: [{ slug: "shapes", title: "Shapes", summary: "All shapes", fallback: false }],
      printable: [{ chapter: { slug: "shapes", title: "Shapes", summary: "All shapes", fallback: false }, html }],
      footer: "",
      languageLinks: [],
    });
    expect(page).toContain('class="shape-sheet"');
    expect(page).not.toContain('loading="lazy"');
    expect(page).toContain('<h4 class="shape-sheet-heading">');
  });
});

describe("guide chapters across all 28 languages", () => {
  it("has {{shape-sheet}}, the intro link, the FAQ question and the features mention in every language", async () => {
    const guideDir = join(root, "docs", "guide");
    const folders = readdirSync(guideDir)
      .filter((name) => name !== "images" && statSync(join(guideDir, name)).isDirectory())
      .sort();
    expect(folders).toEqual([...LANGUAGES].sort());

    const enFaq = (await readChapters("en")).find((chapter: { number: string }) => chapter.number === "18");
    expect(enFaq.body).toContain("### Can I print the shape library?");
    expect(slugify("Can I print the shape library?")).toBe("can-i-print-the-shape-library");

    for (const language of LANGUAGES) {
      const ch03 = readFileSync(join(guideDir, language, "03-shapes.md"), "utf8");
      const ch18 = readFileSync(join(guideDir, language, "18-faq.md"), "utf8");
      const ch19 = readFileSync(join(guideDir, language, "19-features.md"), "utf8");

      expect(ch03, `${language}/03-shapes.md`).toContain("\n{{shape-sheet}}\n");
      const h2s = ch03.split(/\r?\n/).filter((line) => line.startsWith("## "));
      expect(h2s.length, `${language}/03-shapes.md`).toBeGreaterThanOrEqual(3);
      const sheetSectionHeading = h2s[1].slice(3).trim();
      const expectedAnchor = slugify(sheetSectionHeading) || "all-shapes-at-a-glance";
      expect(ch03, `${language}/03-shapes.md intro link`).toContain(`(#${expectedAnchor})`);
      expect(ch18, `${language}/18-faq.md link`).toContain(`(chapter:shapes#${expectedAnchor})`);
      // 19-features.md line 48 (Shape library bullet) mentions the printable sheet (no person's name anywhere).
      expect(ch03).not.toMatch(/HWKPARISTX/i);
      expect(ch18).not.toMatch(/HWKPARISTX/i);
      expect(ch19).not.toMatch(/HWKPARISTX/i);
    }
  });
});

describe("PRINT_SHEET_SCRIPT", () => {
  function mountPage(bodyHtml: string) {
    const dom = new JSDOM(`<!doctype html><html><body><main>${bodyHtml}</main></body></html>`, {
      runScripts: "outside-only",
      url: "http://localhost/guide/shapes.html",
    });
    const printSpy = vi.fn();
    dom.window.print = printSpy;
    dom.window.eval(PRINT_SHEET_SCRIPT);
    return { dom, printSpy };
  }

  it("waits for lazy images to load and decode before calling window.print(), then cleans up on afterprint", async () => {
    const { dom, printSpy } = mountPage(
      `<h2>All shapes at a glance</h2><div class="print-sheet shape-sheet-wrap"><p class="print-sheet-actions"><button type="button" class="print-sheet-button">Print</button></p><div class="print-sheet-body"><div class="shape-sheet"><img src="/a.png" loading="lazy"><img src="/b.png" loading="lazy"></div></div></div>`,
    );
    const { document, Event } = dom.window;
    // Track decode calls on cloned images
    let resolveDecodeA!: () => void;
    let resolveDecodeB!: () => void;
    const decodeA = new Promise<void>((resolve) => { resolveDecodeA = resolve; });
    const decodeB = new Promise<void>((resolve) => { resolveDecodeB = resolve; });
    const origAppend = document.body.appendChild.bind(document.body);
    let clonedImgs: HTMLImageElement[] = [];
    document.body.appendChild = ((node: Node) => {
      const res = origAppend(node);
      if (node instanceof dom.window.HTMLElement && node.classList.contains("print-sheet-copy")) {
        clonedImgs = [...node.querySelectorAll("img")];
        clonedImgs.forEach((img, index) => {
          Object.defineProperty(img, "complete", { value: false, configurable: true });
          Object.defineProperty(img, "naturalWidth", { value: 0, configurable: true });
          (img as unknown as { decode: () => Promise<void> }).decode = () => (index === 0 ? decodeA : decodeB);
        });
      }
      return res;
    }) as typeof document.body.appendChild;

    const button = document.querySelector<HTMLButtonElement>(".print-sheet-button")!;
    button.click();

    // Must not call print before images load and decode.
    expect(printSpy).not.toHaveBeenCalled();
    expect(button.disabled).toBe(true);
    expect(clonedImgs).toHaveLength(2);
    for (const img of clonedImgs) {
      expect(img.getAttribute("loading")).toBeNull();
    }

    // Load both images, still waiting on decode.
    clonedImgs[0].dispatchEvent(new Event("load"));
    clonedImgs[1].dispatchEvent(new Event("load"));
    await Promise.resolve();
    expect(printSpy).not.toHaveBeenCalled();

    // Finish decoding both images -> window.print() fires!
    resolveDecodeA();
    resolveDecodeB();
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains("printing-sheet")).toBe(true);
    expect(document.querySelector(".print-sheet-copy h2")?.textContent).toBe("All shapes at a glance");

    dom.window.dispatchEvent(new Event("afterprint"));
    expect(document.documentElement.classList.contains("printing-sheet")).toBe(false);
    expect(document.querySelector(".print-sheet-copy")).toBeNull();
    expect(button.disabled).toBe(false);
  });

  it("gives up waiting after PRINT_SHEET_IMAGE_TIMEOUT_MS so a stuck image never blocks printing", async () => {
    vi.useFakeTimers();
    try {
      const { dom, printSpy } = mountPage(
        `<h2>All shapes at a glance</h2><div class="print-sheet shape-sheet-wrap"><p class="print-sheet-actions"><button type="button" class="print-sheet-button">Print</button></p><div class="print-sheet-body"><div class="shape-sheet"><img src="/missing.png" loading="lazy"></div></div></div>`,
      );
      const { document, Event } = dom.window;
      const origAppend = document.body.appendChild.bind(document.body);
      document.body.appendChild = ((node: Node) => {
        const res = origAppend(node);
        if (node instanceof dom.window.HTMLElement && node.classList.contains("print-sheet-copy")) {
          for (const img of node.querySelectorAll("img")) {
            Object.defineProperty(img, "complete", { value: false, configurable: true });
            Object.defineProperty(img, "naturalWidth", { value: 0, configurable: true });
          }
        }
        return res;
      }) as typeof document.body.appendChild;

      document.querySelector<HTMLButtonElement>(".print-sheet-button")!.click();
      expect(printSpy).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(PRINT_SHEET_IMAGE_TIMEOUT_MS - 10);
      expect(printSpy).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(20);
      expect(printSpy).toHaveBeenCalledTimes(1);

      dom.window.dispatchEvent(new Event("afterprint"));
      expect(document.querySelector(".print-sheet-copy")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps {{print-table}} printing synchronously when there are no images", () => {
    const { dom, printSpy } = mountPage(
      `<h3>The view bar</h3><div class="print-sheet"><p class="print-sheet-actions"><button type="button" class="print-sheet-button">Print</button></p><div class="print-sheet-body"><div class="table-scroll"><table><tbody><tr><td>Home</td></tr></tbody></table></div></div></div>`,
    );
    const { document, Event } = dom.window;
    document.querySelector<HTMLButtonElement>(".print-sheet-button")!.click();
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains("printing-sheet")).toBe(true);
    expect(document.querySelector(".print-sheet-copy h2")?.textContent).toBe("The view bar");
    expect(document.querySelector(".print-sheet-copy td")?.textContent).toBe("Home");
    dom.window.dispatchEvent(new Event("afterprint"));
    expect(document.documentElement.classList.contains("printing-sheet")).toBe(false);
    expect(document.querySelector(".print-sheet-copy")).toBeNull();
  });
});
