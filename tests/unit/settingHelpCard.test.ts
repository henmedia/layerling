// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settingScenes } from "../../scripts/guide-tool-scenes.mjs";
import { PenHoverTips } from "@/components/PenHoverTips";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import {
  DEFAULT_PROPERTY_HINT_KEYS,
  PROPERTY_PICTURE,
  SETTING_PICTURE_IDS,
  inlineHelpCardFor,
  settingCardOf,
  settingHintProps,
  settingPictureName,
  settingPictureUrl,
} from "@/lib/settingHelpCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const root = process.cwd();

/**
 * Self-evident settings that stay WITHOUT a help card: their label alone says all there is to say.
 * Checked below so none of them accidentally gains a fallback hint.
 */
const SELF_EVIDENT_PROPERTIES = new Set([
  "width",
  "length",
  "height",
  "diameter",
  "outerDiameter",
  "innerDiameter",
  "positionX",
  "positionY",
  "positionZ",
  "rotateX",
  "rotateY",
  "rotateZ",
  "pivotX",
  "pivotY",
  "pivotZ",
  "text",
  "nameTagText",
  "archPartText",
  "tagBackFont",
  "bottomWidth",
  "bottomLength",
  "topWidth",
  "topLength",
  "baseRadius",
  "headHeight",
  "headDiameter",
  "collarHeight",
  "collarDiameter",
  "threadLength",
  "pipeClampDiameter",
  "windowFrameBorder",
  "windowFrameColumns",
  "windowFrameRows",
]);

function pointerMove(target: Element, init: { pointerType?: string; buttons?: number } = {}) {
  const event = new MouseEvent("pointermove", { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "mouse" });
  Object.defineProperty(event, "buttons", { value: init.buttons ?? 0 });
  target.dispatchEvent(event);
}

describe("setting help cards data and exceptions", () => {
  it("keeps self-evident properties out of the default hint table", () => {
    for (const id of SELF_EVIDENT_PROPERTIES) {
      expect(id in DEFAULT_PROPERTY_HINT_KEYS, `${id} is self-evident and should stay without a card`).toBe(false);
    }
  });

  it("maps every default hint key to real EN and DE messages", () => {
    for (const [id, key] of Object.entries(DEFAULT_PROPERTY_HINT_KEYS)) {
      expect(key, id).toBeTruthy();
      expect(MESSAGES_EN[key!], `EN missing ${key}`).toBeTruthy();
      expect(MESSAGES_DE[key!], `DE missing ${key}`).toBeTruthy();
    }
  });

  it("has a scene and generated picture for every setting picture id", () => {
    const pictureNames = new Set(SETTING_PICTURE_IDS.map((id) => settingPictureName(id)));
    for (const id of Object.values(PROPERTY_PICTURE)) {
      expect(SETTING_PICTURE_IDS.includes(id!), `unknown picture id ${id}`).toBe(true);
    }
    for (const name of Object.keys(settingScenes)) {
      expect(pictureNames.has(name), `scene ${name} is not listed in SETTING_PICTURE_IDS`).toBe(true);
      expect(existsSync(join(root, "docs/guide/images/en", `${name}.webp`)), `missing picture ${name}.webp`).toBe(true);
    }
  });
});

describe("resting on a setting or tool option name", () => {
  let view: Root | null = null;

  afterEach(() => {
    act(() => view?.unmount());
    view = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.dir = "ltr";
    document.body.className = "";
    document.body.innerHTML = "";
  });

  function mountTips(markup: string, cards = true, viewport = { width: 1500, height: 950 }) {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }));
    Object.defineProperty(window, "innerWidth", { configurable: true, value: viewport.width });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: viewport.height });
    document.body.innerHTML = `${markup}<div id="host"></div>`;
    view = createRoot(document.getElementById("host")!);
    act(() => view!.render(createElement(PenHoverTips, { cards })));
  }

  function attrs(label: string, hint: string, picture?: Parameters<typeof settingHintProps>[2]) {
    const map = settingHintProps(label, hint, picture);
    return Object.entries(map)
      .map(([k, v]) => `${k}="${v.replace(/"/g, "&quot;")}"`)
      .join(" ");
  }

  it("shows the exact runtime hint text and picture when resting on a hinted name, and holds native title", async () => {
    const hint = "Rounds the four upright corners of the shape.";
    mountTips(`
      <aside class="shape-inspector">
        <label class="range-property">
          <span class="range-property-name scrubbable" title="Drag to change" ${attrs("Corner fillet", hint, "corner-fillet")}>
            Corner fillet
            <button type="button" class="property-info" title="Show explanation">i</button>
          </span>
          <input type="text" value="4" />
        </label>
        <label class="range-property">
          <span class="range-property-name scrubbable" title="Drag to change">Width</span>
          <input type="text" value="20" />
        </label>
      </aside>
    `);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    act(() => { pointerMove(name); });
    // Native title is held back while resting on the name so it never lies over the card.
    expect(name.getAttribute("title")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const card = document.querySelector<HTMLElement>(".tool-help-card");
    expect(card?.querySelector("strong")?.textContent).toBe("Corner fillet");
    expect(card?.querySelector("p")?.textContent).toBe(hint);
    expect(card?.querySelector("img")?.getAttribute("src")).toBe(settingPictureUrl("corner-fillet"));

    // Leaving to the self-evident Width row restores title and shows no card.
    const widthName = document.querySelectorAll<HTMLElement>(".range-property-name")[1];
    act(() => { pointerMove(widthName); });
    expect(name.getAttribute("title")).toBe("Drag to change");
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(document.querySelector(".tool-help-card")).toBeNull();

    // Hovering the field itself or the nested info button does not open the setting card.
    const input = document.querySelector("input")!;
    const infoBtn = document.querySelector(".property-info")!;
    expect(settingCardOf(input)).toBeNull();
    expect(settingCardOf(infoBtn)).toBeNull();
  });

  it("does not appear while dragging, typing, or with a select open, and hides on click, key, wheel, scroll", async () => {
    const hint = "Number of flat faces around the curve.";
    mountTips(`
      <aside class="shape-inspector">
        <label class="range-property">
          <span class="range-property-name" ${attrs("Sides", hint)}>Sides</span>
          <input id="num" type="text" value="24" />
        </label>
        <label class="select-property">
          <span ${attrs("Profile", "Cross-section shape.")}>Profile</span>
          <select id="sel"><option value="a">A</option><option value="b">B</option></select>
        </label>
      </aside>
    `);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    const num = document.getElementById("num") as HTMLInputElement;
    const sel = document.getElementById("sel") as HTMLSelectElement;

    // While dragging (mouse button held): no card.
    act(() => { pointerMove(name, { buttons: 1 }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(document.querySelector(".tool-help-card")).toBeNull();

    // While typing (input focused): no card.
    act(() => { num.focus(); pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    act(() => { num.blur(); });

    // While select is open: no card.
    act(() => {
      sel.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
      pointerMove(name);
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    act(() => { sel.dispatchEvent(new Event("change", { bubbles: true })); });

    // Normal hover shows card, then disappears on click, key, wheel, scroll.
    for (const dismiss of [
      () => window.dispatchEvent(new Event("pointerdown")),
      () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" })),
      () => window.dispatchEvent(new Event("wheel")),
      () => window.dispatchEvent(new Event("scroll")),
    ]) {
      act(() => { document.body.dispatchEvent(new MouseEvent("pointermove", { bubbles: true })); });
      act(() => { pointerMove(name); });
      await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
      expect(document.querySelector(".tool-help-card")).not.toBeNull();
      act(() => { dismiss(); });
      expect(document.querySelector(".tool-help-card")).toBeNull();
    }
  });

  it("places the card beside the panel in LTR, in RTL, at 900x560, and beside a tool window", async () => {
    const hint = "Cuts straight openings through the box.";
    // LTR: inspector at right edge (1180..1490 in 1500x950) -> card goes to the left of the panel.
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 1500, height: 950 });
    const panel = document.querySelector(".shape-inspector")!;
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    panel.getBoundingClientRect = () => ({ left: 1180, right: 1490, top: 60, bottom: 900, width: 310, height: 840, x: 1180, y: 60, toJSON: () => ({}) });
    name.getBoundingClientRect = () => ({ left: 1196, right: 1320, top: 240, bottom: 262, width: 124, height: 22, x: 1196, y: 240, toJSON: () => ({}) });
    act(() => { pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const ltrCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    expect(Number.parseFloat(ltrCard.style.left) + 160).toBeLessThanOrEqual(1180 - 8);

    // RTL: inspector at left edge (10..320 in 1500x950) -> card goes to the right of the panel.
    act(() => view?.unmount());
    document.documentElement.dir = "rtl";
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 1500, height: 950 });
    const rtlPanel = document.querySelector(".shape-inspector")!;
    const rtlName = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    rtlPanel.getBoundingClientRect = () => ({ left: 10, right: 320, top: 60, bottom: 900, width: 310, height: 840, x: 10, y: 60, toJSON: () => ({}) });
    rtlName.getBoundingClientRect = () => ({ left: 24, right: 148, top: 240, bottom: 262, width: 124, height: 22, x: 24, y: 240, toJSON: () => ({}) });
    act(() => { pointerMove(rtlName); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const rtlCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    expect(Number.parseFloat(rtlCard.style.left) - 160).toBeGreaterThanOrEqual(320 + 8);

    // Small viewport 900x560: inspector at right edge (580..890) -> card fits beside it and stays inside viewport.
    act(() => view?.unmount());
    document.documentElement.dir = "ltr";
    mountTips(`<aside class="shape-inspector"><span ${attrs("Open frame", hint)}>Open frame</span></aside>`, true, { width: 900, height: 560 });
    const smallPanel = document.querySelector(".shape-inspector")!;
    const smallName = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    smallPanel.getBoundingClientRect = () => ({ left: 580, right: 890, top: 50, bottom: 540, width: 310, height: 490, x: 580, y: 50, toJSON: () => ({}) });
    smallName.getBoundingClientRect = () => ({ left: 596, right: 720, top: 300, bottom: 322, width: 124, height: 22, x: 596, y: 300, toJSON: () => ({}) });
    act(() => { pointerMove(smallName); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1100); });
    const smallCard = document.querySelector<HTMLElement>(".tool-help-card")!;
    const smallLeft = Number.parseFloat(smallCard.style.left);
    expect(smallLeft - 160).toBeGreaterThanOrEqual(8);
    expect(smallLeft + 160).toBeLessThanOrEqual(580 - 8);
  });

  it("stays off when the Help cards for tools setting is disabled", async () => {
    mountTips(`<aside class="shape-inspector"><span title="Drag to change" ${attrs("Sides", "Number of flat faces.")}>Sides</span></aside>`, false);
    const name = document.querySelector<HTMLElement>("[data-help-card-text]")!;
    act(() => { pointerMove(name); });
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(document.querySelector(".tool-help-card")).toBeNull();
    expect(name.getAttribute("title")).toBe("Drag to change");
  });

  it("resolves the same text and picture for Interactive Help from either the name or the field", () => {
    document.body.innerHTML = `
      <label class="range-property">
        <span class="range-property-name" ${attrs("Corner fillet", "Rounds the four upright corners.", "corner-fillet")}>Corner fillet</span>
        <input id="field" type="text" value="4" />
      </label>
      <label class="range-property">
        <span class="range-property-name">Width</span>
        <input id="plain" type="text" value="20" />
      </label>
    `;
    const fromField = inlineHelpCardFor(document.getElementById("field"));
    expect(fromField?.title).toBe("Corner fillet");
    expect(fromField?.card.t).toBe("Rounds the four upright corners.");
    expect(fromField?.card.p).toBe(settingPictureUrl("corner-fillet"));
    expect(inlineHelpCardFor(document.getElementById("plain"))).toBeNull();
  });
});
