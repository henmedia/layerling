// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GUIDE_LANGUAGES, loadMessages, readChapters, sentencesOf, TOOL_CARD_LENGTH, toolCards, toolCardText, toolPictureName,
} from "../../scripts/build-guide.mjs";
import { toolScenes } from "../../scripts/guide-tool-scenes.mjs";
import { PenHoverTips } from "@/components/PenHoverTips";
import { guidePrepare } from "@/lib/guideSearchCore";
import type { HelpResult } from "@/lib/guideHelp";
import { helpWithToolCard, loadToolCards, toolCardsUrl, toolWithCard } from "@/lib/toolCardIndex";
import { TOOL_CARDS } from "@/lib/toolCards";

/* The help cards of the ribbon (Discussion #3140): their table, their words in every language and when they open. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = process.cwd();
/** Tools that say all with their name. */
const WITHOUT_CARD = new Set([
  "attachments", "cat-view", "center", "copy", "delete", "duplicate", "export", "import", "outliner", "paste", "redo", "shapes-panel",
  "sketch-copy", "sketch-delete", "sketch-duplicate", "sketch-paste", "sketch-undo", "toggle-hidden", "undo", "ungroup",
]);

describe("the table of help cards", () => {
  it("has a card for every tool of the ribbon, or says that its name is enough", () => {
    const source = readFileSync(join(root, "apps/web/src/components/workplane/SecondaryToolbar.tsx"), "utf8");
    const ids = new Set([...source.matchAll(/\bid: "([\w-]+)",\s*(?:icon|label|section):/g)].map((match) => match[1]));
    expect(ids.size).toBeGreaterThan(45);
    for (const id of ids) expect(id in TOOL_CARDS || WITHOUT_CARD.has(id), `${id} has no card: add it to toolCards.ts`).toBe(true);
    for (const id of [...Object.keys(TOOL_CARDS), ...WITHOUT_CARD]) expect(ids.has(id), `${id} is no tool of the ribbon`).toBe(true);
  });

  it("has a picture for every scene, and a scene for no other tool", () => {
    const names = new Set(Object.keys(TOOL_CARDS).map((id) => toolPictureName(id)));
    for (const name of Object.keys(toolScenes)) {
      expect(names.has(name), name).toBe(true);
      expect(existsSync(join(root, "docs/guide/images/en", `${name}.webp`)), name).toBe(true);
    }
  });

  it("finds the words of every tool in every language", async () => {
    const english = await readChapters("en");
    for (const language of Object.keys(GUIDE_LANGUAGES)) {
      const [chapters, messages] = await Promise.all([readChapters(language), loadMessages(language)]);
      const cards = toolCards({ cards: TOOL_CARDS, chapters, english, messages, language, imageSrc: () => null, imageSize: () => null });
      expect(Object.keys(cards).sort(), language).toEqual(Object.keys(TOOL_CARDS).sort());
      for (const [id, card] of Object.entries(cards) as [string, { t: string; u: string }][]) {
        expect(card.t.length, `${language}: ${id}`).toBeGreaterThan(10);
        expect(card.t.length, `${language}: ${id}`).toBeLessThanOrEqual(TOOL_CARD_LENGTH * 2 + 60);
        expect(card.t, `${language}: ${id}`).not.toMatch(/\{\{|\]\(|<\w|\*\*/);
        expect(card.u, `${language}: ${id}`).toContain("#");
        expect(card.t, `${language}: ${id}`).not.toMatch(/[?？؟]$/);
      }
      // Two headings of the same words (French has both as "Regroupement") still have an address each.
      expect(cards.bundle.u, language).not.toBe(cards.group.u);
    }
  }, 30_000);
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

describe("the card of an element", () => {
  it("knows the tools of the ribbon by their mark", () => {
    document.body.innerHTML = '<button data-favorite-id="hull"><i id="a"></i></button><button data-favorite-id="undo" id="b"></button><button data-favorite-id="toString" id="c"></button>';
    expect(toolWithCard(document.getElementById("a"))).toBe("hull");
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

  async function rest(cards: boolean, ms: number, prepare: () => void = () => undefined) {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ hull: { t: "Wraps the shapes.", u: "/guide/x.html#hull", p: "/guide/img/tool-hull.webp", w: 592, h: 270 } }) })));
    document.body.innerHTML = '<button data-favorite-id="hull" title="Hull"></button><div id="host"></div>';
    prepare();
    view = createRoot(document.getElementById("host")!);
    act(() => view!.render(createElement(PenHoverTips, { cards })));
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

  it("leaves the tool to the browser's own tooltip when the cards are off", async () => {
    expect(await rest(false, 2000)).toBeNull();
    expect(document.querySelector("button")!.title).toBe("Hull");
  });

  it("stays away while Interactive Help waits for a click", async () => {
    expect(await rest(true, 2000, () => document.body.classList.add("help-mode"))).toBeNull();
  });
});
