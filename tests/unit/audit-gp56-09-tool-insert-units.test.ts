// @vitest-environment jsdom
import { readdirSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { readToolInsertPaper, writeToolInsertPaper } from "@/lib/toolInsertMemory";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MM: WorkplaneWorkspaceSettings = { ...DEFAULT_WORKPLANE_WORKSPACE };
const FRACTIONS: WorkplaneWorkspaceSettings = { ...MM, units: "Imperial", scale: "1:1 (inches)", inchFormat: "fraction" };
const DECIMAL: WorkplaneWorkspaceSettings = { ...FRACTIONS, inchFormat: "decimal" };
const CM: WorkplaneWorkspaceSettings = { ...MM, scale: "1:10 (centimeters)" };

const languages = readdirSync("apps/web/src/lib")
  .filter((name) => /^messages\..*\.ts$/.test(name))
  .map((name) => name.slice("messages.".length, -3));
const messagesOf = async (language: string) =>
  Object.values(await import(`../../apps/web/src/lib/messages.${language}.ts`)).find(
    (value) => typeof value === "object" && value !== null && "toolInsert.paperWidth" in value,
  ) as Record<string, string>;

const SIMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="120mm" height="60mm" viewBox="0 0 120 60"><rect x="10" y="10" width="100" height="40" fill="black"/></svg>';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.localStorage.clear();
});

const renderPanel = (workspace: WorkplaneWorkspaceSettings) =>
  act(() => {
    root.render(createElement(ToolInsertPanel, {
      workspace,
      projectId: "gp56-09",
      onClose: () => {},
      onCreate: async () => "id",
    }));
  });

const setInput = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

const setSelect = (select: HTMLSelectElement, value: string) => {
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

describe("ToolInsertPanel paper and drawing measures in workspace units (gp56-09)", () => {
  it("uses {unit} and unit-free {min}/{max} in all 28 languages", async () => {
    expect(languages.length).toBe(28);
    const english = await messagesOf("en");
    for (const language of languages) {
      const messages = await messagesOf(language);
      for (const key of ["toolInsert.paperWidth", "toolInsert.paperHeight", "toolInsert.drawingWidth"]) {
        const text = messages[key];
        expect(text, `${language} ${key}`).toContain("{unit}");
        expect(text, `${language} ${key}`).not.toMatch(/(?<!\p{L})(?:mm|мм|مم|מ״מ)/u);
        if (language !== "en") expect(text, `${language} ${key}`).not.toBe(english[key]);
      }
      const hint = messages["toolInsert.drawingWidthHint"];
      expect([...hint.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(), `${language} drawingWidthHint`).toEqual(["max", "min"]);
      expect(hint, `${language} drawingWidthHint`).not.toMatch(/(?<!\p{L})(?:mm|мм|مم|מ״מ)/u);
      if (language !== "en") expect(hint, `${language} drawingWidthHint`).not.toBe(english["toolInsert.drawingWidthHint"]);
      if (language === "ar" || language === "he") {
        expect((hint.match(/\u2066/g) ?? []).length, `${language} bidi`).toBe((hint.match(/\u2069/g) ?? []).length);
      }
    }
  });

  it("displays and accepts custom paper size in inches, stores exact mm, keeps named formats, and avoids drift on unit switches", () => {
    writeToolInsertPaper("custom", 210, 297);
    renderPanel(MM);
    const select = host.querySelector<HTMLSelectElement>('[data-testid="tool-insert-paper"]')!;
    const options = Array.from(select.options).map((opt) => opt.textContent);
    expect(options).toContain("A4 (210 × 297 mm)");
    expect(options).toContain("Letter (8.5 × 11 in)");

    const widthInput = () => host.querySelector<HTMLInputElement>('[data-testid="tool-insert-paper-width"]')!;
    const heightInput = () => host.querySelector<HTMLInputElement>('[data-testid="tool-insert-paper-height"]')!;

    // Bit-identical in mm.
    expect(widthInput().value).toBe("210");
    expect(heightInput().value).toBe("297");
    expect(widthInput().closest("label")!.querySelector("span")!.textContent).toBe("Sheet width (mm)");

    // Switch mm -> decimal in -> fractional in -> cm -> mm: zero rounding drift.
    renderPanel(DECIMAL);
    expect(widthInput().value).toBe("8.27");
    expect(heightInput().value).toBe("11.69");
    expect(widthInput().closest("label")!.querySelector("span")!.textContent).toBe("Sheet width (in)");
    expect(widthInput().dataset.wheelStep).toBe("length");

    renderPanel(FRACTIONS);
    expect(widthInput().value).toBe("8 17/64");
    expect(heightInput().value).toBe("11 11/16");

    renderPanel(CM);
    expect(widthInput().value).toBe("21.00");
    expect(heightInput().value).toBe("29.70");

    renderPanel(MM);
    expect(widthInput().value).toBe("210");
    expect(heightInput().value).toBe("297");
    expect(readToolInsertPaper()).toEqual({ format: "custom", width: 210, height: 297 });

    // Enter inches (decimal and fraction) and verify exact mm storage.
    renderPanel(DECIMAL);
    setInput(widthInput(), "10");
    setInput(heightInput(), "8 1/2");
    expect(readToolInsertPaper()).toEqual({ format: "custom", width: 254, height: 215.9 });
    expect(widthInput().getAttribute("aria-invalid")).toBe("false");

    // Switching back to mm shows the exact stored mm values.
    renderPanel(MM);
    expect(widthInput().value).toBe("254");
    expect(heightInput().value).toBe("215.9");

    // Named paper formats stay intact in inches.
    renderPanel(DECIMAL);
    setSelect(select, "letter");
    expect(readToolInsertPaper().format).toBe("letter");
  });

  it("displays and accepts drawing width in inches without drift on unit switches", async () => {
    renderPanel(DECIMAL);
    const fileInput = host.querySelector<HTMLInputElement>('[data-testid="tool-insert-file"]')!;
    const svgFile = new File([SIMPLE_SVG], "wrench.svg", { type: "image/svg+xml" });
    Object.defineProperty(svgFile, "text", { value: async () => SIMPLE_SVG });
    Object.defineProperty(fileInput, "files", { value: [svgFile], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    const drawingInput = () => host.querySelector<HTMLInputElement>('[data-testid="tool-insert-drawing-width"]')!;
    expect(drawingInput()).not.toBeNull();
    // 100 mm rect inside 120 mm SVG -> drawing width = 100 mm -> 3.94 in in decimal inches.
    expect(drawingInput().value).toBe("3.94");
    const label = drawingInput().closest("label")!;
    expect(label.querySelector("span")!.textContent).toBe("Width of the drawing (in)");
    expect(label.querySelector("small")!.textContent).toBe("How wide all the tools together are, 0.2 to 23.62 in.");

    // Switch to mm -> exact 100 mm, no rounding drift from "3.94".
    renderPanel(MM);
    expect(drawingInput().value).toBe("100");
    expect(label.querySelector("span")!.textContent).toBe("Width of the drawing (mm)");
    expect(label.querySelector("small")!.textContent).toBe("How wide all the tools together are, 5 to 600 mm.");

    // Enter 10 in under inches -> 254 mm; too small (0.1 in = 2.54 mm < 5 mm) marks invalid.
    renderPanel(DECIMAL);
    setInput(drawingInput(), "0.1");
    expect(drawingInput().getAttribute("aria-invalid")).toBe("true");
    setInput(drawingInput(), "10");
    expect(drawingInput().getAttribute("aria-invalid")).toBe("false");
    renderPanel(MM);
    expect(drawingInput().value).toBe("254");
  });
});
