// The tests of toolCards.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts and set the jsdom environment.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
import {
  GUIDE_LANGUAGES, loadMessages, readChapters, renderBlocks, renderCard, sectionCards, sectionLeads, sectionTableRows, sectionTexts, sentencesOf,
  TOOL_CARD_LENGTH, toolCards, toolCardText, toolPictureName,
} from "../../scripts/build-guide.mjs";
import { toolScenes } from "../../scripts/guide-tool-scenes.mjs";
import { PenHoverTips } from "@/components/PenHoverTips";
import { resolveHelpTarget } from "@/lib/guideHelp";
import { guidePrepare } from "@/lib/guideSearchCore";
import type { HelpResult } from "@/lib/guideHelp";
import { sideTipPosition } from "@/lib/penHoverTip";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibraryData";
import { helpWithToolCard, loadToolCards, toolCardsUrl, toolWithCard } from "@/lib/toolCardIndex";
import { TOOL_CARDS } from "@/lib/toolCards";
import { VIEW_BAR_BUTTONS } from "@/lib/viewBarHidden";

/* The help cards of the editor (Discussion #3140): their table, their words in every language, placement and when they open. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const it = itOfPart([1, 14, 21, 28]);

const root = process.cwd();
const chaptersCache = new Map<string, ReturnType<typeof readChapters>>();
const messagesCache = new Map<string, ReturnType<typeof loadMessages>>();
const cachedChapters = (language: string) => {
  let pending = chaptersCache.get(language);
  if (!pending) {
    pending = readChapters(language);
    chaptersCache.set(language, pending);
  }
  return pending;
};
const cachedMessages = (language: string) => {
  let pending = messagesCache.get(language);
  if (!pending) {
    pending = loadMessages(language);
    messagesCache.set(language, pending);
  }
  return pending;
};

/** 3D ribbon tools that say all with their name. */
const RIBBON_WITHOUT_CARD = new Set([
  "attachments", "cat-view", "center", "copy", "delete", "duplicate", "export", "import", "outliner", "paste", "redo", "shapes-panel",
  "sketch-copy", "sketch-delete", "sketch-duplicate", "sketch-paste", "sketch-undo", "toggle-hidden", "undo", "ungroup",
]);
/** Sketch tools that say all with their name. */
const SKETCH_WITHOUT_CARD = new Set([
  "sketch-cancel", "sketch-copy", "sketch-delete", "sketch-duplicate", "sketch-import-svg-construction", "sketch-paste", "sketch-redo", "sketch-undo",
]);
/** View bar buttons that say all with their name (currently every button has a card from the guide's view bar table). */
const VIEW_WITHOUT_CARD = new Set<string>([]);

function kebab(id: string) {
  return id.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

const UI_FILES_WITH_CARDS = [
  "apps/web/src/components/workplane/SecondaryToolbar.tsx",
  "apps/web/src/components/WorkplaneViewport.tsx",
  "apps/web/src/components/workplane/TransformOverlay.tsx",
  "apps/web/src/components/workplane/DetailLevelControl.tsx",
  "apps/web/src/components/SketchWorkspace.tsx",
  "apps/web/src/components/workplane/SecondViewCameraBar.tsx",
  "apps/web/src/components/workplane/FocusModeBar.tsx",
  "apps/web/src/components/workplane/PlateBar.tsx",
  "apps/web/src/components/ThemeSwitch.tsx",
  "apps/web/src/components/AppFooter.tsx",
];

describe("the table of help cards", () => {
  it("has a card for every tool of the 3D ribbon, or says that its name is enough", () => {
    const source = readFileSync(join(root, "apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    const ids = new Set([...source.matchAll(/\bid: "([\w-]+)",\s*(?:icon|label|section):/g)].map((match) => match[1]));
    expect(ids.size).toBeGreaterThan(45);
    for (const id of ids) expect(id in TOOL_CARDS || RIBBON_WITHOUT_CARD.has(id), `${id} has no card: add it to toolCards.ts`).toBe(true);
    const ribbonCards = Object.keys(TOOL_CARDS).filter((id) => !/^(?:view|sketch|top|shape)-/.test(id));
    for (const id of [...ribbonCards, ...RIBBON_WITHOUT_CARD]) expect(ids.has(id), `${id} is no tool of the ribbon`).toBe(true);
  });

  it("has a card for every entry of the shape library", () => {
    const libraryIds = SHAPE_LIBRARY_SECTIONS.flatMap((section) => section.shapes);
    expect(libraryIds.length).toBeGreaterThanOrEqual(145);
    for (const id of libraryIds) {
      expect(
        `shape-${id}` in TOOL_CARDS,
        `shape "${id}" has no help card: add "shape-${id}" to apps/web/src/lib/toolCards.ts and a row under "All shapes at a glance" in docs/guide/<lang>/03-shapes.md`,
      ).toBe(true);
    }
    const shapeCards = Object.keys(TOOL_CARDS).filter((id) => id.startsWith("shape-")).map((id) => id.slice("shape-".length));
    expect(shapeCards.sort()).toEqual([...libraryIds].sort());
  });

  it("has a card for every VIEW_BAR_BUTTONS id, or says that its name is enough", () => {
    for (const button of VIEW_BAR_BUTTONS) {
      const cardId = `view-${kebab(button.id)}`;
      expect(cardId in TOOL_CARDS || VIEW_WITHOUT_CARD.has(cardId), `${cardId} has no card`).toBe(true);
    }
  });

  it("has a card for every sketch tool, or says that its name is enough", () => {
    const source = readFileSync(join(root, "apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    const sketchIds = new Set(
      [...source.matchAll(/plain\("(sketch-[\w-]+)"/g)]
        .map((match) => match[1])
        .filter((id) => !id.startsWith("sketch-shape-")),
    );
    expect(sketchIds.size).toBeGreaterThan(20);
    for (const id of sketchIds) {
      expect(id in TOOL_CARDS || SKETCH_WITHOUT_CARD.has(id), `${id} has no card`).toBe(true);
    }
  });

  it("wires every card id onto a real button in the interface", () => {
    const allUi = UI_FILES_WITH_CARDS.map((rel) => readFileSync(join(root, rel), "utf8")).join("\n");
    const ribbonIds = new Set([...allUi.matchAll(/\bid: "([\w-]+)",\s*(?:icon|label|section):/g)].map((match) => match[1]));
    const dataCardIds = new Set([...allUi.matchAll(/data-tool-card="([\w-]+)"/g)].map((match) => match[1]));
    expect(allUi).toContain('data-tool-card={`shape-${shape.id}`}');
    const myShapesUi = readFileSync(join(root, "apps/web/src/components/workplane/MyShapesSection.tsx"), "utf8");
    expect(myShapesUi).not.toContain("data-tool-card");
    for (const id of Object.keys(TOOL_CARDS)) {
      if (id.startsWith("shape-")) continue;
      expect(dataCardIds.has(id) || ribbonIds.has(id), `card "${id}" is not wired on any button`).toBe(true);
    }
  });

  it("has a picture for every scene, and a scene for no other tool", () => {
    const names = new Set(Object.keys(TOOL_CARDS).map((id) => toolPictureName(id)));
    for (const name of Object.keys(toolScenes)) {
      expect(names.has(name), name).toBe(true);
      expect(existsSync(join(root, "docs/guide/images/en", `${name}.webp`)), name).toBe(true);
    }
  });

  it.each(Object.keys(GUIDE_LANGUAGES))("finds the words of every tool in every language (%s)", async (language) => {
    const [english, chapters, messages] = await Promise.all([
      cachedChapters("en"),
      cachedChapters(language),
      cachedMessages(language),
    ]);
    const cards = toolCards({ cards: TOOL_CARDS, chapters, english, messages, language, imageSrc: () => null, imageSize: () => null });
    expect(Object.keys(cards).sort(), language).toEqual(Object.keys(TOOL_CARDS).sort());
    for (const [id, card] of Object.entries(cards) as [string, { t: string; u: string }][]) {
      expect(card.t.length, `${language}: ${id}`).toBeGreaterThanOrEqual(3);
      expect(card.t.length, `${language}: ${id}`).toBeLessThanOrEqual(TOOL_CARD_LENGTH * 2 + 60);
      expect(card.t, `${language}: ${id}`).not.toMatch(/\{\{|\]\(|<\w|\*\*/);
      expect(card.u, `${language}: ${id}`).toContain("#");
      expect(card.t, `${language}: ${id}`).not.toMatch(/[?？؟]$/);
    }
    // Two headings of the same words (French has both as "Regroupement") still have an address each.
    expect(cards.bundle.u, language).not.toBe(cards.group.u);
    // No two card ids share the same text in any language (except the pre-existing 3D chamfer/fillet pair whose opening explains both).
    const byText = new Map<string, string[]>();
    for (const [id, card] of Object.entries(cards) as [string, { t: string }][]) {
      const list = byText.get(card.t) ?? [];
      list.push(id);
      byText.set(card.t, list);
    }
    const shared = [...byText.entries()]
      .filter(([, ids]) => ids.length > 1)
      .filter(([, ids]) => !(ids.length === 2 && ids.includes("chamfer") && ids.includes("fillet")));
    expect(shared, `${language}: duplicate card texts`).toEqual([]);
  }, 30_000);

  it("uses only real shape-settings {{ui:...}} keys (or listed cross-references) in all 156 shape library rows across all languages", async () => {
    const settingsFiles = [
      "apps/web/src/components/workplane/ShapeInspector.tsx",
      "apps/web/src/components/workplane/ThreadInsertPanel.tsx",
      "apps/web/src/components/workplane/MagnetPocketPanel.tsx",
      "apps/web/src/components/workplane/DrillJigPanel.tsx",
      "apps/web/src/components/workplane/QrCodePanel.tsx",
      "apps/web/src/components/workplane/ToolInsertPanel.tsx",
      "apps/web/src/components/workplane/LightLettersPanel.tsx",
    ];
    const settingsSource = settingsFiles.map((rel) => readFileSync(join(root, rel), "utf8")).join("\n");
    const dynamicPrefixes = [...new Set([...settingsSource.matchAll(/t\(`([\w.]+\.)\$\{/g)].map((m) => m[1]))];
    /** Cross-references to tools, the common solid/hole toggle, or a mating partner shape. */
    const CROSS_REF_KEYS = new Set([
      "inspector.hole",
      "editor.tool.cookieCutter",
      "shape.skadisRail",
      "shape.skadisTClip",
      "shape.skadisTClipSeat",
    ]);
    const isSettingKey = (key: string) =>
      settingsSource.includes(`"${key}"`) ||
      settingsSource.includes(`'${key}'`) ||
      dynamicPrefixes.some((prefix) => key.startsWith(prefix));

    const shapeChapterBody = (language: string) =>
      readFileSync(join(root, "docs/guide", language, "03-shapes.md"), "utf8").replace(/^---[\s\S]*?---\r?\n/, "");
    const messagesEn = await cachedMessages("en");
    const enRows = sectionTableRows(shapeChapterBody("en"), 1);
    expect(enRows).toHaveLength(156);
    const enRowKeys = enRows.map((row: string[], index: number) => {
      const keys = [...new Set([...row[1].matchAll(/\{\{ui:([\w.]+)\}\}/g)].map((m) => m[1]))].sort();
      for (const key of keys) {
        expect(key in messagesEn, `row ${index + 1} (${row[0]}): unknown key "${key}"`).toBe(true);
        expect(
          isSettingKey(key) || CROSS_REF_KEYS.has(key),
          `row ${index + 1} (${row[0]}): "{{ui:${key}}}" is not used by shape settings UI or listed in CROSS_REF_KEYS`,
        ).toBe(true);
      }
      return keys;
    });

    for (const language of Object.keys(GUIDE_LANGUAGES)) {
      if (language === "en") continue;
      const rows = sectionTableRows(shapeChapterBody(language), 1);
      expect(rows, `${language}: row count`).toHaveLength(156);
      rows.forEach((row: string[], index: number) => {
        const keys = [...new Set([...row[1].matchAll(/\{\{ui:([\w.]+)\}\}/g)].map((m) => m[1]))].sort();
        expect(keys, `${language} row ${index + 1} (${row[0]}): {{ui:...}} keys must match EN`).toEqual(enRowKeys[index]);
      });
    }
  }, 30_000);
});

describe("extracting table rows and ::: cards", () => {
  it("reads Markdown table data rows in a section", () => {
    const md = "## View bar\n\n| | Button | What it does |\n|---|---|---|\n| i | {{ui:camera.home}} | Whole scene |\n| i | {{ui:camera.zoomIn}} | Zooms in |\n\n## Next\n";
    expect(sectionTableRows(md, 0)).toEqual([
      ["i", "{{ui:camera.home}}", "Whole scene"],
      ["i", "{{ui:camera.zoomIn}}", "Zooms in"],
    ]);
    expect(sectionTableRows(md, 1)).toEqual([]);
  });

  it("reads and renders ::: cards with an optional = lead line", () => {
    const md = "## Drawing\n\n::: icon=line {{ui:sketch.line}} | [[1]]\n= Draws straight lines.\nClick points.\n=> Preview shows length.\n:::\n";
    const cards = sectionCards(md, 0);
    expect(cards).toEqual([{ head: "::: icon=line {{ui:sketch.line}} | [[1]]", lead: "Draws straight lines.", steps: ["Click points.", "Preview shows length."] }]);
    const html = renderCard(cards[0].head, ["= Draws straight lines.", "Click points.", "=> Preview shows length."], {
      language: "en",
      messages: { "sketch.line": "Line" },
      toolIcons: { line: "line.svg" },
    });
    expect(html).toContain('<p class="card-lead">Draws straight lines.</p>');
    expect(html).toContain('<li class="step">Click points.</li>');
  });

  it("reads and renders standalone = lead lines under a heading outside ::: cards", () => {
    const md = "## Corners\n\n= {{ui:sketch.chamferCorner}}: cuts a corner.\n= {{ui:sketch.filletCorner}}: rounds a corner.\n\nClick a corner.\n\n::: {{ui:sketch.line}}\n= Card lead only.\nStep.\n:::\n";
    expect(sectionLeads(md, 0)).toEqual([
      "{{ui:sketch.chamferCorner}}: cuts a corner.",
      "{{ui:sketch.filletCorner}}: rounds a corner.",
    ]);
    expect(sectionTexts(md, 0)).toContain("Click a corner.");
    expect(sectionTexts(md, 0).some((t: string) => t.startsWith("= "))).toBe(false);
    const rendered = renderBlocks(md, {
      language: "en",
      messages: { "sketch.chamferCorner": "Chamfer corner", "sketch.filletCorner": "Fillet corner", "sketch.line": "Line" },
    });
    expect(rendered.html).toContain('<p class="section-lead"><strong class="ui">\u201cChamfer corner\u201d</strong>: cuts a corner.</p>');
    expect(rendered.html).toContain('<p class="section-lead"><strong class="ui">\u201cFillet corner\u201d</strong>: rounds a corner.</p>');
  });
});

describe("cutting a card's words", () => {
  it("splits at the end of a sentence, not inside a number", () => {
    expect(sentencesOf("A wall 2.5 mm thick. It stays.").map((part: string) => part.trim())).toEqual(["A wall 2.5 mm thick.", "It stays."]);
  });

  it("begins at the sentence that names the tool when asked to", () => {
    // A question alone explains nothing, and a sentence too long for the card ends at its colon.
    const long = "word ".repeat(70);
    expect(toolCardText(`Which side down? ${long}`)).toMatch(/^Which side down\? word .* …$/);
    expect(toolCardText(`${"word ".repeat(40)}body: ${long}`)).toMatch(/word body\.$/);
    expect(toolCardText("Some meshes are large. Simplify takes triangles away.", { name: "Simplify", fromName: true })).toBe("Simplify takes triangles away.");
  });
});

describe("placing a card beside a vertical bar", () => {
  const bar = { left: 10, right: 56, top: 100, bottom: 520 };
  const button = { left: 14, right: 52, top: 220, bottom: 260 };

  it("places the card clear to the right of a left-edge bar in LTR", () => {
    const pos = sideTipPosition(button, bar, { width: 1200, height: 800 }, 200, 320, false);
    expect(pos.left - 160).toBeGreaterThanOrEqual(bar.right + 8);
    expect(pos.top).toBeGreaterThanOrEqual(8);
    expect(pos.top + 200).toBeLessThanOrEqual(792);
  });

  it("places the card clear to the left of a right-edge bar or in RTL", () => {
    const rightBar = { left: 1144, right: 1190, top: 100, bottom: 520 };
    const rightBtn = { left: 1148, right: 1186, top: 220, bottom: 260 };
    const pos = sideTipPosition(rightBtn, rightBar, { width: 1200, height: 800 }, 200, 320, true);
    expect(pos.left + 160).toBeLessThanOrEqual(rightBar.left - 8);
  });

  it("falls back below or above the bar in a narrow window and clamps in a low window", () => {
    const midBar = { left: 180, right: 230, top: 60, bottom: 240 };
    const midBtn = { left: 184, right: 226, top: 100, bottom: 140 };
    const narrow = sideTipPosition(midBtn, midBar, { width: 420, height: 600 }, 180, 320, false);
    expect(narrow.top).toBeGreaterThanOrEqual(midBar.bottom + 8);

    const low = sideTipPosition({ left: 14, right: 52, top: 380, bottom: 410 }, { left: 10, right: 56, top: 40, bottom: 415 }, { width: 1000, height: 420 }, 240, 320, false);
    expect(low.top).toBeGreaterThanOrEqual(8);
    expect(low.top + 240).toBeLessThanOrEqual(412);

    // Wide shape library panel on a 1280x800 screen: shrinks card cleanly into the clear side space instead of overlapping tiles.
    const widePanel = { left: 128, right: 1014, top: 77, bottom: 727 };
    const tile = { left: 144, right: 350, top: 200, bottom: 260 };
    const besideWide = sideTipPosition(tile, widePanel, { width: 1280, height: 800 }, 260, 320, false);
    expect(besideWide.maxWidth).toBe(250);
    expect(besideWide.left - (besideWide.maxWidth ?? 320) / 2).toBeGreaterThanOrEqual(widePanel.right + 8);
  });

  it("never covers the hovered tile when the shape library fills a small window", () => {
    const panel = { left: 10, right: 890, top: 80, bottom: 540 };
    const view = { width: 900, height: 560 };
    for (const rtl of [false, true]) {
      for (const [left, right] of [[19, 228], [232, 441], [445, 653], [657, 866]]) {
        const tile = { left, right, top: 326, bottom: 386 };
        const pos = sideTipPosition(tile, panel, view, 261, 320, rtl);
        const top = pos.above ? pos.top - 261 : pos.top;
        expect(pos.left - 160).toBeGreaterThanOrEqual(8);
        expect(pos.left + 160).toBeLessThanOrEqual(892);
        expect(top).toBeGreaterThanOrEqual(8);
        expect(top + 261).toBeLessThanOrEqual(552);
        const covers = pos.left - 160 < right && pos.left + 160 > left && top < tile.bottom && top + 261 > tile.top;
        expect(covers, `${left}, rtl ${rtl}`).toBe(false);
      }
    }
  });
});

describe("the card of an element", () => {
  it("knows tools by data-tool-card and falls back to data-favorite-id", () => {
    document.body.innerHTML = '<button data-favorite-id="hull"><i id="a"></i></button><button data-tool-card="view-section"><i id="v"></i></button><button data-favorite-id="undo" id="b"></button><button data-favorite-id="toString" id="c"></button>';
    expect(toolWithCard(document.getElementById("a"))).toBe("hull");
    expect(toolWithCard(document.getElementById("v"))).toBe("view-section");
    expect(toolWithCard(document.getElementById("b"))).toBe("");
    expect(toolWithCard(document.getElementById("c"))).toBe("");
    expect(toolWithCard(null)).toBe("");
  });

  it("asks again after a failed fetch and keeps a good one", async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ ok: true, json: async () => ({ hull: { t: "x", u: "y" } }) });
    expect(await loadToolCards("nl", fetcher)).toBeNull();
    expect(await loadToolCards("nl", fetcher)).toEqual({ hull: { t: "x", u: "y" } });
    await loadToolCards("nl", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith(toolCardsUrl("nl"));
  });

  it("puts the card's section first in Interactive Help and keeps the others below", () => {
    const entry = (u: string) => ({ u, c: "Chapter", h: u, t: "text" });
    const prepared = guidePrepare(["#a", "#b", "#c", "#d"].map(entry) as never, "en");
    const match = (index: number) => ({ entry: prepared[index].e, summary: "s" });
    const result = { best: match(0), more: [match(1), match(2)] } as unknown as HelpResult;
    const helped = helpWithToolCard(result, { t: "the card", u: "#b" }, prepared);
    expect(helped.best?.entry.u).toBe("#b");
    expect(helped.best?.summary).toBe("the card");
    expect(helped.more.map((other) => other.entry.u)).toEqual(["#a", "#c"]);
    expect(helpWithToolCard(result, undefined, prepared)).toBe(result);
    expect(helpWithToolCard(result, { t: "x", u: "#gone" }, prepared)).toBe(result);
  });
});

describe("resting on a tool", () => {
  let view: Root | null = null;
  afterEach(() => {
    act(() => view?.unmount());
    view = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.className = "";
    document.body.innerHTML = "";
  });

  const MOCK_CARDS = {
    hull: { t: "Wraps the shapes.", u: "/guide/x.html#hull", p: "/guide/img/tool-hull.webp", w: 592, h: 270 },
    "view-section": { t: "Cuts the view open to look inside", u: "/guide/v.html#the-view-bar", p: "/guide/img/tool-view-section.webp", w: 592, h: 270 },
    "sketch-line": { t: "Draws straight lines from point to point.", u: "/guide/s.html#drawing-tools", p: "/guide/img/tool-sketch-line.webp", w: 592, h: 270 },
    "shape-box": { t: "A rectangular block for walls, plates and housings.", u: "/guide/shapes.html#all-shapes-at-a-glance", p: "/guide/img/tool-shape-box.webp", w: 592, h: 270 },
    "shape-sphere": { t: "A full ball for knobs, ball joints and decorative domes.", u: "/guide/shapes.html#all-shapes-at-a-glance", p: "/assets/editor/shape-icons-gray/sphere.png", w: 256, h: 256 },
  };

  async function rest(cards: boolean, ms: number, prepare: () => void = () => undefined, markup = '<button data-favorite-id="hull" title="Hull"></button>', placing = false) {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => MOCK_CARDS })));
    document.body.innerHTML = `${markup}<div id="host"></div>`;
    prepare();
    view = createRoot(document.getElementById("host")!);
    act(() => view!.render(createElement(PenHoverTips, { cards, placing })));
    const move = new MouseEvent("pointermove", { bubbles: true });
    Object.defineProperty(move, "pointerType", { value: "mouse" });
    act(() => { document.querySelector("button")!.dispatchEvent(move); });
    await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    return document.querySelector('[role="tooltip"]');
  }

  it("shows the name first and the card after a second", async () => {
    expect((await rest(true, 500))?.textContent).toBe("Hull");
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    const card = document.querySelector(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Hull");
    expect(card?.querySelector("p")?.textContent).toBe("Wraps the shapes.");
    expect(card?.querySelector("img")?.getAttribute("src")).toBe("/guide/img/tool-hull.webp");
    // A click puts it away.
    act(() => { window.dispatchEvent(new Event("pointerdown")); });
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it("opens a card beside the view bar for a view bar button", async () => {
    const markup = '<div class="camera-controls"><button data-tool-card="view-section" title="Section view"></button></div>';
    await rest(true, 1100, () => {
      const bar = document.querySelector(".camera-controls")!;
      const btn = document.querySelector("button")!;
      bar.getBoundingClientRect = () => ({ left: 10, right: 56, top: 100, bottom: 500, width: 46, height: 400, x: 10, y: 100, toJSON: () => ({}) });
      btn.getBoundingClientRect = () => ({ left: 14, right: 52, top: 200, bottom: 238, width: 38, height: 38, x: 14, y: 200, toJSON: () => ({}) });
    }, markup);
    const card = document.querySelector<HTMLElement>(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Section view");
    expect(card?.querySelector("p")?.textContent).toBe("Cuts the view open to look inside");
    expect(card?.querySelector("img")?.getAttribute("src")).toBe("/guide/img/tool-view-section.webp");
    // Card centre sits clear to the right of the bar (56 + 8 + 160 = 224).
    expect(Number.parseFloat(card?.style.left ?? "0")).toBeGreaterThanOrEqual(56 + 8 + 160);
  });

  it("opens a card for a sketch button", async () => {
    const markup = '<div class="toolbar-section-tools"><button data-tool-card="sketch-line" title="Line (1)"></button></div>';
    await rest(true, 1100, () => undefined, markup);
    const card = document.querySelector(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Line (1)");
    expect(card?.querySelector("p")?.textContent).toBe("Draws straight lines from point to point.");
    expect(card?.querySelector("img")?.getAttribute("src")).toBe("/guide/img/tool-sketch-line.webp");
  });

  it("leaves the tool to the browser's own tooltip when the cards are off", async () => {
    expect(await rest(false, 2000)).toBeNull();
    expect(document.querySelector("button")!.title).toBe("Hull");
  });

  it("stays away while Interactive Help waits for a click", async () => {
    expect(await rest(true, 2000, () => document.body.classList.add("help-mode"))).toBeNull();
  });

  it("places a shape library card clear beside the panel and hides on drag or while placing", async () => {
    const markup = '<div class="shape-menu-dropdown" data-help-section-all="addShape"><button class="shape-menu-item" data-tool-card="shape-sphere" data-help="Sphere" data-help-keep="" title="Sphere"></button></div>';
    await rest(true, 1100, () => {
      const panel = document.querySelector(".shape-menu-dropdown")!;
      const btn = document.querySelector("button")!;
      panel.getBoundingClientRect = () => ({ left: 20, right: 340, top: 80, bottom: 680, width: 320, height: 600, x: 20, y: 80, toJSON: () => ({}) });
      btn.getBoundingClientRect = () => ({ left: 36, right: 110, top: 180, bottom: 260, width: 74, height: 80, x: 36, y: 180, toJSON: () => ({}) });
    }, markup);
    const card = document.querySelector<HTMLElement>(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Sphere");
    expect(card?.querySelector("p")?.textContent).toBe("A full ball for knobs, ball joints and decorative domes.");
    expect(card?.querySelector(".tool-card-picture-icon img")?.getAttribute("src")).toBe("/assets/editor/shape-icons-gray/sphere.png");
    // Card centre sits clear to the right of the library panel (340 + 8 + 160 = 508).
    expect(Number.parseFloat(card?.style.left ?? "0")).toBeGreaterThanOrEqual(340 + 8 + 160);
    // Interactive Help resolves the individual tile (not the generic addShape section).
    const helpTarget = resolveHelpTarget(document.querySelector("button"));
    expect(helpTarget?.name).toBe("Sphere");
    expect(helpTarget?.sectionOnly).toBeUndefined();
    // Dragging puts the card away immediately.
    act(() => { window.dispatchEvent(new Event("dragstart")); });
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
  });

  it("stays away while a shape hangs on the pointer", async () => {
    const markup = '<div class="shape-menu-dropdown"><button class="shape-menu-item" data-tool-card="shape-box" title="Box"></button></div>';
    expect(await rest(true, 2000, () => undefined, markup, true)).toBeNull();
  });
});
