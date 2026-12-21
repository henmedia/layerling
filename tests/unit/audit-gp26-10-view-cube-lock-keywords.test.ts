// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SETTINGS_KEYWORDS } from "@/lib/settingsKeywords";
import { applySettingsSearch } from "@/lib/settingsSearch";

describe("audit gp26-10: settings search keywords for workspace.viewCubeLocksSideView", () => {
  it("lists English and German keywords for workspace.viewCubeLocksSideView", () => {
    const words = SETTINGS_KEYWORDS["workspace.viewCubeLocksSideView"];
    expect(words).toBeDefined();
    expect(words).toEqual(expect.arrayContaining(["view cube", "lock", "side view", "orbit", "ansichtswürfel", "sperren", "seitenansicht"]));
  });

  it("finds the view cube side lock setting in another UI language by English or German keyword", () => {
    document.body.innerHTML = `<div id="root">
      <section data-settings-section="appearance">
        <div class="workspace-section-heading"><strong>Apparence</strong></div>
        <label class="workspace-toggle" id="lock" data-help="Les faces du cube de vue verrouillent la vue">
          <span><span>Les faces du cube de vue verrouillent la vue</span><small>Un clic sur une face...</small></span>
        </label>
        <label class="workspace-toggle" id="other" data-help="Mode rapide">
          <span><span>Mode rapide</span></span>
        </label>
      </section>
    </div>`;
    const root = document.querySelector<HTMLElement>("#root")!;
    const keywords = new Map([["Les faces du cube de vue verrouillent la vue", [...(SETTINGS_KEYWORDS["workspace.viewCubeLocksSideView"] ?? [])]]]);
    expect(applySettingsSearch(root, { query: "side view", mode: "filter", keywords, kept: new WeakSet() }).appearance).toBe(1);
    expect(root.querySelector("#lock")!.closest("[data-search-hidden]")).toBeNull();
    expect(root.querySelector("#other")!.closest("[data-search-hidden]")).not.toBeNull();
    expect(applySettingsSearch(root, { query: "ansichtswuerfel", mode: "filter", keywords, kept: new WeakSet() }).appearance).toBe(1);
    expect(root.querySelector("#lock")!.closest("[data-search-hidden]")).toBeNull();
  });
});
