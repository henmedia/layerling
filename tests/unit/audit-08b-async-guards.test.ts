// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const {
  fetchUpdatePreviewMock,
  listFileBackupsMock,
  readFileBackupBytesMock,
  loadGuideIndexMock,
  lookupHelpMock,
  resolveHelpTargetMock,
  offlineAvailableMock,
} = vi.hoisted(() => ({
  fetchUpdatePreviewMock: vi.fn(),
  listFileBackupsMock: vi.fn(),
  readFileBackupBytesMock: vi.fn(),
  loadGuideIndexMock: vi.fn(),
  lookupHelpMock: vi.fn(),
  resolveHelpTargetMock: vi.fn(),
  offlineAvailableMock: vi.fn(() => true),
}));

vi.mock("@/lib/updatePreview", () => ({
  fetchUpdatePreview: fetchUpdatePreviewMock,
}));

vi.mock("@/lib/fileBackups", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/fileBackups")>();
  return {
    ...actual,
    listFileBackups: listFileBackupsMock,
    readFileBackupBytes: readFileBackupBytesMock,
  };
});

vi.mock("@/lib/guideHelp", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/guideHelp")>();
  return {
    ...actual,
    loadGuideIndex: loadGuideIndexMock,
    lookupHelp: lookupHelpMock,
    resolveHelpTarget: resolveHelpTargetMock,
  };
});

vi.mock("@/lib/offlineSupport", () => ({
  offlineAvailable: offlineAvailableMock,
}));

import { UpdatePreview } from "@/components/UpdatePreview";
import { FileBackupsDialog } from "@/components/FileBackupsDialog";
import { InteractiveHelp } from "@/components/InteractiveHelp";
import { InstallAppHint } from "@/components/InstallAppHint";
import { FILE_BACKUPS_CHANGED_EVENT } from "@/lib/fileBackups";
import type { FileBackupMeta } from "@/lib/fileBackupRules";
import { setLanguage } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(async () => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  vi.clearAllMocks();
  await setLanguage("en");
});

describe("audit 08b: async race guards", () => {
  it("UpdatePreview ignores stale fetch after latestVersion changes and recovers from rejection", async () => {
    const v1 = deferred<Array<{ version: string; items: Array<{ title: { en: string }; body: { en: string } }> }>>();
    const v2 = deferred<Array<{ version: string; items: Array<{ title: { en: string }; body: { en: string } }> }>>();
    fetchUpdatePreviewMock.mockReturnValueOnce(v1.promise).mockReturnValueOnce(v2.promise);

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(UpdatePreview, {
        update: { latestVersion: "1.1.0", releaseUrl: "https://example.com/1.1.0" },
        currentVersion: "1.0.0",
      }));
    });
    act(() => host!.querySelector<HTMLButtonElement>(".dashboard-update-preview-toggle")!.click());
    expect(fetchUpdatePreviewMock).toHaveBeenCalledTimes(1);

    // Newer version arrives while v1 fetch is still in flight.
    act(() => {
      root!.render(createElement(UpdatePreview, {
        update: { latestVersion: "1.2.0", releaseUrl: "https://example.com/1.2.0" },
        currentVersion: "1.0.0",
      }));
    });

    // Stale v1 resolves: must NOT populate ready state for v2.
    await act(async () => {
      v1.resolve([{ version: "1.1.0", items: [{ title: { en: "Old v1" }, body: { en: "Stale" } }] }]);
      await Promise.resolve();
    });

    // Opening preview for v2 must trigger a fresh fetch for v2 (and reject -> unavailable, not stuck loading).
    act(() => host!.querySelector<HTMLButtonElement>(".dashboard-update-preview-toggle")!.click());
    expect(fetchUpdatePreviewMock).toHaveBeenCalledTimes(2);
    expect(fetchUpdatePreviewMock).toHaveBeenLastCalledWith("1.2.0", "1.0.0");

    await act(async () => {
      v2.reject(new Error("network"));
      await Promise.resolve();
    });
    expect(host.textContent).not.toContain("Old v1");
    expect(host.querySelector(".dashboard-update-preview-body p")?.textContent).toBeTruthy();
  });

  it("FileBackupsDialog ignores out-of-order list reloads and does not call onClose after unmount", async () => {
    const first = deferred<FileBackupMeta[]>();
    const second = deferred<FileBackupMeta[]>();
    const backupA: FileBackupMeta = { id: "a", projectName: "Old", projectId: "p1", fileName: "Old.lyl", kind: "snapshot", createdAt: 1000, size: 100 };
    const backupB: FileBackupMeta = { id: "b", projectName: "Fresh", projectId: "p1", fileName: "Fresh.lyl", kind: "snapshot", createdAt: 2000, size: 200 };
    listFileBackupsMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    readFileBackupBytesMock.mockResolvedValue(new Uint8Array([1, 2, 3]));
    const openGate = deferred<{ ok: boolean }>();
    const onOpen = vi.fn(() => openGate.promise);
    const onClose = vi.fn();

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(FileBackupsDialog, { scope: null, onOpen, onClose }));
    });
    // Second reload starts before first finishes.
    act(() => {
      window.dispatchEvent(new Event(FILE_BACKUPS_CHANGED_EVENT));
    });
    await act(async () => {
      second.resolve([backupB]);
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Fresh");

    // Stale first reload finishes afterwards: must NOT overwrite Fresh with Old.
    await act(async () => {
      first.resolve([backupA]);
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Fresh");
    expect(host.textContent).not.toContain("Old");

    // Start opening backup, then unmount dialog before onOpen resolves.
    act(() => host!.querySelector<HTMLButtonElement>(".file-backup-open")!.click());
    await act(async () => {
      await Promise.resolve();
    });
    expect(onOpen).toHaveBeenCalledTimes(1);

    act(() => root!.unmount());
    root = null;
    await act(async () => {
      openGate.resolve({ ok: true });
      await Promise.resolve();
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("InteractiveHelp ignores stale loadGuideIndex result after language changes", async () => {
    const enIndex = deferred<{ entries: [] } | null>();
    loadGuideIndexMock.mockReturnValueOnce(enIndex.promise);
    resolveHelpTargetMock.mockReturnValue({ element: document.body, name: "Extrude", sectionOnly: false, guideHref: null });
    lookupHelpMock.mockReturnValue({ best: { entry: { c: "Tools", h: "Extrude", u: "/guide" }, summary: "EN summary" }, more: [] });

    host = document.createElement("div");
    const targetBtn = document.createElement("button");
    targetBtn.textContent = "Extrude";
    document.body.appendChild(targetBtn);
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(InteractiveHelp, { onExit: vi.fn() }));
    });
    act(() => {
      targetBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(loadGuideIndexMock).toHaveBeenCalledWith("en");

    // Language changes while enIndex is in flight -> cleanup invalidates requestRef.
    await act(async () => {
      await setLanguage("de");
    });

    await act(async () => {
      enIndex.resolve({ entries: [] });
      await Promise.resolve();
    });
    expect(lookupHelpMock).not.toHaveBeenCalled();
    targetBtn.remove();
  });

  it("InstallAppHint handles prompt() rejection without unhandled rejection and prevents double prompt", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    const promptFn = vi.fn().mockRejectedValue(new DOMException("Already prompted", "InvalidStateError"));
    window.__layerlingInstallPrompt = {
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    } as unknown as NonNullable<typeof window.__layerlingInstallPrompt>;

    try {
      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      act(() => {
        root!.render(createElement(InstallAppHint, { variant: "dashboard" }));
      });
      const btn = host.querySelector<HTMLButtonElement>(".install-app-hint-button")!;
      expect(btn).not.toBeNull();

      await act(async () => {
        btn.click();
        await Promise.resolve();
      });
      expect(promptFn).toHaveBeenCalledTimes(1);
      expect(window.__layerlingInstallPrompt).toBeNull();
      expect(host.querySelector(".install-app-hint-button")).toBeNull();
    } finally {
      window.matchMedia = origMatchMedia;
      window.__layerlingInstallPrompt = null;
    }
  });
});
