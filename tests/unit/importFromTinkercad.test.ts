// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TINKERCAD_IMPORTER_URL, WelcomeGuideBody } from "@/components/WelcomeGuide";
import { TopActionPanel } from "@/components/workplane/TopActionPanel";
import { setLanguage, t } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

afterEach(async () => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  document.body.innerHTML = "";
  await setLanguage("en", false);
  vi.restoreAllMocks();
});

function renderImportPanel(sharedProjectsEnabled = true) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      createElement(TopActionPanel, {
        panel: "import",
        projectName: "Test",
        shapeCount: 0,
        scopeLabel: "total",
        estimateShapes: [],
        onEstimatePrint: async () => ({ volumeMm3: 0, surfaceAreaMm2: 0 }),
        onClose: () => {},
        onExport: () => {},
        onExportLyl: () => {},
        onExportStep: () => {},
        onExportDrawing: () => {},
        drawingExporting: false,
        onExportImage: () => {},
        sharedProjectsEnabled,
        lylExporting: false,
        stepExporting: false,
        onImportFiles: () => {},
        onPickFile: () => {},
        onPickProjectFile: () => {},
        onPickInsertProjectFile: () => {},
        onInsertDesignFile: () => {},
        onPickReferenceImage: () => {},
        workspaceHistoryLimit: 50,
        attachments: [],
        attachmentsLocked: false,
        onAttachmentsChange: () => {},
        onAttachmentDownload: () => {},
        onAttachmentView: () => {},
        onAttachmentNotice: () => {},
      }),
    );
  });
  return host;
}

describe("Import window: From Tinkercad entry (Discussion #2644)", () => {
  it("renders a link to the community importer right after Insert project and before the server entry", async () => {
    await setLanguage("en", false);
    const host = renderImportPanel(true);

    const link = host.querySelector<HTMLAnchorElement>('[data-testid="import-from-tinkercad"]');
    expect(link).not.toBeNull();
    expect(link!.tagName).toBe("A");
    expect(link!.href).toBe(TINKERCAD_IMPORTER_URL);
    expect(link!.target).toBe("_blank");
    expect(link!.rel.split(/\s+/)).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));

    const entries = [...host.querySelectorAll(".top-action-body > .open-lyl-project-button")];
    const indexOfLink = entries.indexOf(link!);
    const serverButton = host.querySelector('[data-testid="import-insert-from-server"]');
    expect(indexOfLink).toBe(2);
    expect(entries.indexOf(serverButton!)).toBe(3);

    expect(link!.querySelector("strong")?.textContent).toContain("From Tinkercad");
    expect(link!.querySelector(".import-external-link-icon")).not.toBeNull();

    const hint = link!.querySelector("small")?.textContent ?? "";
    expect(hint).toContain("Open layerling design");
    expect(hint).toMatch(/not part of layerling/i);
    expect(hint).toMatch(/not tested/i);
    expect(hint).toMatch(/no responsibility/i);
  });

  it("shows the German title and no-responsibility notice when switched to German", async () => {
    await setLanguage("de", false);
    const host = renderImportPanel(false);

    const link = host.querySelector<HTMLAnchorElement>('[data-testid="import-from-tinkercad"]');
    expect(link).not.toBeNull();
    expect(link!.querySelector("strong")?.textContent).toContain("Von Tinkercad");

    const hint = link!.querySelector("small")?.textContent ?? "";
    expect(hint).toContain("layerling-Entwurf öffnen");
    expect(hint).toMatch(/gehört nicht zu layerling/i);
    expect(hint).toMatch(/nicht getestet/i);
    expect(hint).toMatch(/keine Verantwortung/i);
  });

  it("shares the URL constant with WelcomeGuideBody and states no responsibility on the start page", async () => {
    for (const [language, pattern] of [
      ["en", /no responsibility/i],
      ["de", /ohne Verantwortung/i],
    ] as const) {
      await setLanguage(language, false);
      const host = document.createElement("div");
      document.body.appendChild(host);
      const welcomeRoot = createRoot(host);
      act(() => {
        welcomeRoot.render(createElement(WelcomeGuideBody, { tr: (key) => t(key) }));
      });
      const anchor = host.querySelector<HTMLAnchorElement>(`.dashboard-welcome-switch a[href="${TINKERCAD_IMPORTER_URL}"]`);
      expect(anchor, language).not.toBeNull();
      expect(host.querySelector(".dashboard-welcome-switch")?.textContent ?? "").toMatch(pattern);
      act(() => welcomeRoot.unmount());
      host.remove();
    }
  });
});
