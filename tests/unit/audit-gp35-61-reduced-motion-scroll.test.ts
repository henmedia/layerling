// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import type { Announcement } from "@/lib/announcements";
import { scrollIntoViewSmooth } from "@/lib/scrollIntoView";

const sampleAnnouncement: Announcement = {
  id: "gp35-61-motion",
  from: "2026-12-22T00:00:00+01:00",
  until: "2026-12-30T00:00:00+01:00",
  title: { en: "Notice" },
  text: { en: "Body" },
  dismissible: true,
};

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })),
  });
}

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) out.push(full);
  }
  return out;
}

describe("gp35-61: programmatic smooth scrollIntoView respects prefers-reduced-motion", () => {
  let host: HTMLElement;
  let root: Root;
  let scrollSpy: ReturnType<typeof vi.fn>;
  let originalMatchMedia: typeof window.matchMedia;
  let originalScrollIntoView: typeof Element.prototype.scrollIntoView;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    originalMatchMedia = window.matchMedia;
    originalScrollIntoView = Element.prototype.scrollIntoView;
    scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: originalMatchMedia });
    Element.prototype.scrollIntoView = originalScrollIntoView;
    vi.restoreAllMocks();
  });

  it("jumps at once on AnnouncementCard reveal when prefers-reduced-motion: reduce is active", async () => {
    mockReducedMotion(true);
    await act(async () => {
      root.render(createElement(AnnouncementCard, { announcement: sampleAnnouncement, dismissible: true, reveal: true, onClose: () => {} }));
    });
    expect(scrollSpy).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
  });

  it("still scrolls smoothly on AnnouncementCard reveal when reduced motion is not active", async () => {
    mockReducedMotion(false);
    await act(async () => {
      root.render(createElement(AnnouncementCard, { announcement: sampleAnnouncement, dismissible: true, reveal: true, onClose: () => {} }));
    });
    expect(scrollSpy).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
  });

  it("scrollIntoViewSmooth handles null, missing scrollIntoView, and both motion preferences", () => {
    expect(() => scrollIntoViewSmooth(null, { block: "nearest" })).not.toThrow();
    expect(() => scrollIntoViewSmooth(undefined)).not.toThrow();
    const div = document.createElement("div");
    mockReducedMotion(true);
    scrollIntoViewSmooth(div, { block: "center" });
    expect(scrollSpy).toHaveBeenLastCalledWith({ block: "center", behavior: "auto" });
    mockReducedMotion(false);
    scrollIntoViewSmooth(div, { block: "nearest" });
    expect(scrollSpy).toHaveBeenLastCalledWith({ block: "nearest", behavior: "smooth" });
  });

  it("uses the shared reduced-motion helper everywhere in apps/web/src instead of raw smooth scrollIntoView", () => {
    const srcRoot = path.join(process.cwd(), "apps/web/src");
    const rawSmoothCalls: string[] = [];
    for (const file of collectSourceFiles(srcRoot)) {
      const rel = path.relative(srcRoot, file).replace(/\\/g, "/");
      if (rel === "lib/scrollIntoView.ts") continue;
      const source = readFileSync(file, "utf8");
      if (!source.includes("scrollIntoView")) continue;
      if (/scrollIntoView\??\.\(\s*\{[^}]*behavior\s*:\s*["']smooth["']/.test(source) || /scrollIntoView\(\s*\{[^}]*behavior\s*:\s*["']smooth["']/.test(source)) {
        rawSmoothCalls.push(rel);
      }
    }
    expect(rawSmoothCalls).toEqual([]);
  }, 30_000);
});
