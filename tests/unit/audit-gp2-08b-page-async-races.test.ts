// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BackupFolderState } from "@/lib/fileBackups";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pendingStates: Array<(state: BackupFolderState) => void> = [];

vi.mock("@/lib/fileBackups", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/fileBackups")>();
  return {
    ...actual,
    backupFolderSupported: () => true,
    backupFolderState: vi.fn(() => new Promise<BackupFolderState>((resolve) => {
      pendingStates.push(resolve);
    })),
  };
});

import Home from "@/app/page";
import { FILE_BACKUPS_CHANGED_EVENT } from "@/lib/fileBackups";

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  pendingStates.length = 0;
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Audit gp2-08b: page.tsx async guards and error localization", () => {
  it("ignores stale backupFolderState resolution when a newer change arrived", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;

    try {
      window.localStorage.setItem(
        "layerling.projects",
        JSON.stringify([
          {
            id: "proj-1",
            name: "Cube",
            createdAt: 1700000000000,
            updatedAt: 1700000000000,
            shapes: 1,
            accent: "amber",
            revision: 1,
          },
        ]),
      );

      host = document.createElement("div");
      document.body.appendChild(host);
      root = createRoot(host);

      await act(async () => {
        root!.render(createElement(Home));
        await new Promise((r) => setTimeout(r, 30));
      });

      expect(pendingStates.length).toBeGreaterThanOrEqual(1);
      const resolveFirst = pendingStates[0];

      // Trigger a second read (e.g. user chose a new folder).
      act(() => {
        window.dispatchEvent(new CustomEvent(FILE_BACKUPS_CHANGED_EVENT, { detail: { folderChanged: true } }));
      });
      expect(pendingStates.length).toBeGreaterThanOrEqual(2);
      const resolveSecond = pendingStates[pendingStates.length - 1];

      // Newer read resolves first with "NewFolder" (needs permission -> renders folder name in note).
      await act(async () => {
        resolveSecond({ name: "NewFolder", permission: "prompt" });
        await Promise.resolve();
      });
      expect(host.textContent).toContain("NewFolder");

      // Older read resolves late with "OldFolder": must be ignored.
      await act(async () => {
        resolveFirst({ name: "OldFolder", permission: "prompt" });
        await Promise.resolve();
      });
      expect(host.textContent).toContain("NewFolder");
      expect(host.textContent).not.toContain("OldFolder");
    } finally {
      window.matchMedia = origMatchMedia;
      globalThis.fetch = origFetch;
    }
  });

  it("localizes renameSharedProjectFile fallback and cancels editor-loading RAF on cleanup", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(source).not.toContain('"Could not rename the shared project"');
    expect(source).toContain('throw new Error(payload.error ?? t("notice.renameSharedFailed"))');
    expect(source).toContain("window.cancelAnimationFrame(rafId)");
  });
});
