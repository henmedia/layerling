// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { applySettingsSearch, clearSettingsSearch, matchRanges, matchSetting, SETTINGS_SEARCH_ATTRIBUTES } from "@/lib/settingsSearch";
import { PRINTER_PRESETS } from "@/lib/printerPresets.generated";

describe("Audit gp19-51: settingsSearch parity", () => {
  it("matches rows, options, headings, details, and section titles identically across filter and mark modes", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <section data-settings-section="workplane">
        <div class="workspace-section-heading"><strong>Workplane</strong></div>
        <label>
          Printer
          <select>
            ${PRINTER_PRESETS.slice(0, 40).map((p) => `<option>${p.vendor} ${p.model}</option>`).join("")}
            <option>Bambu Lab A1</option>
            <option>Bambu Lab X1C</option>
            <option>Bambu Lab P1S</option>
            <option>Bambu Lab H2D</option>
          </select>
        </label>
        <p>Choose your printer bed dimensions.</p>
        <hr />
        <details class="workspace-backup-settings">
          <summary>Advanced grid</summary>
          <label data-help="Custom snap spacing">Grid spacing <input /></label>
        </details>
      </section>
      <section data-settings-section="shapes">
        <div class="workspace-section-heading"><strong>Shape defaults</strong></div>
        <div class="workspace-shape-card">
          <div class="workspace-shape-card-heading">Rounded Box</div>
          <div class="workspace-shape-dimensions">
            <label data-help="Shape defaults">Width <input /></label>
            <label data-help="Shape defaults">Depth <input /></label>
          </div>
        </div>
      </section>
    `;
    document.body.appendChild(root);
    const keywords = new Map<string, string[]>([["Printer", ["3d", "bed"]]]);
    const kept = new WeakSet<Element>();

    // Option match with >3 options should truncate with ellipsis
    const c1 = applySettingsSearch(root, { query: "printer bambu", mode: "filter", keywords, kept });
    expect(c1).toEqual({ workplane: 1, shapes: 0 });
    const printerLabel = root.querySelector("label")!;
    expect(printerLabel.hasAttribute(SETTINGS_SEARCH_ATTRIBUTES.hit)).toBe(true);
    expect(printerLabel.getAttribute(SETTINGS_SEARCH_ATTRIBUTES.options)).toContain("Bambu Lab A1");
    expect(printerLabel.getAttribute(SETTINGS_SEARCH_ATTRIBUTES.options)).toContain("…");

    // Details opens on inner hit and closes when query no longer matches
    const details = root.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const c2 = applySettingsSearch(root, { query: "snap spacing", mode: "filter", keywords, kept: new WeakSet() });
    expect(c2).toEqual({ workplane: 1, shapes: 0 });
    expect(details.open).toBe(true);
    expect(details.hasAttribute(SETTINGS_SEARCH_ATTRIBUTES.opened)).toBe(true);

    // Shape card data-help ("Shape defaults") must NOT match its inner labels, only the section title fallback
    const c3 = applySettingsSearch(root, { query: "shape defaults", mode: "filter", keywords, kept: new WeakSet() });
    expect(c3).toEqual({ workplane: 0, shapes: 1 });
    expect(details.open).toBe(false);

    // Mark mode leaves elements visible
    const c4 = applySettingsSearch(root, { query: "width", mode: "mark", keywords, kept: new WeakSet() });
    expect(c4).toEqual({ workplane: 0, shapes: 1 });
    expect(root.querySelectorAll(`[${SETTINGS_SEARCH_ATTRIBUTES.hidden}]`).length).toBe(0);

    // Public helpers still agree
    expect(matchSetting("printer bambu", "Printer", ["Bambu Lab A1", "Prusa MK4"])).toEqual({ options: ["Bambu Lab A1"] });
    expect(matchRanges("width", "Box Width (mm)")).toEqual([[4, 9]]);

    clearSettingsSearch(root);
    expect(root.querySelectorAll(`[${SETTINGS_SEARCH_ATTRIBUTES.hit}]`).length).toBe(0);
    root.remove();
  });
});
