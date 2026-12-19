// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { UnsavedDesignBanner } from "@/components/UnsavedDesignBanner";
import { setLanguage } from "@/lib/i18n";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const globalsCss = readFileSync(join(__dirname, "../../apps/web/src/app/globals.css"), "utf8");
const unsavedBannerSource = readFileSync(join(__dirname, "../../apps/web/src/components/UnsavedDesignBanner.tsx"), "utf8");

function ruleBody(css: string, selectorPattern: RegExp): string {
  const match = css.match(selectorPattern);
  return match?.[1] ?? "";
}

/** Evaluates a CSS `bottom:` value (`140px` or `calc(140px + var(--plate-bar-room, 0px))`) for a given `--plate-bar-room`. */
function evalBottomPx(body: string, plateBarRoomPx: number): number {
  const match = body.match(/bottom:\s*([^;]+);/);
  if (!match) throw new Error(`No bottom declaration in rule: ${body}`);
  const raw = match[1].trim();
  const simple = raw.match(/^(\d+(?:\.\d+)?)px$/);
  if (simple) return Number(simple[1]);
  const calc = raw.match(/^calc\(\s*(\d+(?:\.\d+)?)px\s*\+\s*var\(--plate-bar-room,\s*0px\)\s*\)$/);
  if (calc) return Number(calc[1]) + plateBarRoomPx;
  throw new Error(`Unexpected bottom expression: ${raw}`);
}

describe("Audit gp15-20: bottom-anchored UI lifts by --plate-bar-room to avoid colliding with plate bar and touch multi-select", () => {
  const PLATE_BAR_ROOM = 54;
  const FOOTER_HEIGHT = 30;
  const PLATE_BAR_HEIGHT = 42; // 32px chips + 8px padding + 2px border
  const TOUCH_MULTI_HEIGHT = 56;

  it("prevents unfolded and folded UnsavedDesignBanner from overlapping touch-multi-select and plate-bar at 375x812 and 768x1024", () => {
    const touchMultiBody = ruleBody(globalsCss, /\.touch-multi-select\s*\{([^}]*)\}/);
    const unsavedBody = ruleBody(globalsCss, /\.unsaved-design-banner\s*\{([^}]*)\}/);
    const foldedBody = ruleBody(globalsCss, /\.unsaved-design-banner\.folded:not\(\.floating\)\s*\{([^}]*)\}/);

    // Without plate bar: original offsets are preserved.
    expect(evalBottomPx(unsavedBody, 0)).toBe(140);
    expect(evalBottomPx(foldedBody, 0)).toBe(42);

    // With 2 plates (--plate-bar-room: 54px) at 375x812 and 768x1024:
    const touchBottomStage = evalBottomPx(touchMultiBody, PLATE_BAR_ROOM);
    const touchTopViewport = FOOTER_HEIGHT + touchBottomStage + TOUCH_MULTI_HEIGHT; // 30 + 70 + 56 = 156px

    const unsavedBottomViewport = evalBottomPx(unsavedBody, PLATE_BAR_ROOM);
    // Unfolded banner spans x in [16, 359] at 375px and [64, 704] at 768px, both crossing touch-multi-select [16, 72].
    // Its bottom edge must stay clear of touch-multi-select's top edge.
    expect(unsavedBottomViewport).toBeGreaterThanOrEqual(touchTopViewport);

    const foldedBottomViewport = evalBottomPx(foldedBody, PLATE_BAR_ROOM);
    // Plate bar top edge in viewport coordinates: 30 + 8 + 42 = 80px (375x812) and 30 + 14 + 42 = 86px (768x1024).
    const plateBarTop375 = FOOTER_HEIGHT + 8 + PLATE_BAR_HEIGHT;
    const plateBarTop768 = FOOTER_HEIGHT + 14 + PLATE_BAR_HEIGHT;
    expect(foldedBottomViewport).toBeGreaterThanOrEqual(plateBarTop375);
    expect(foldedBottomViewport).toBeGreaterThanOrEqual(plateBarTop768);
  });

  it("lifts .align-mode-toggles by --plate-bar-room on both coarse and fine pointers so it clears touch-multi-select and plate-bar", () => {
    const coarseBody = ruleBody(globalsCss, /\.align-mode-toggles\s*\{([^}]*)\}/);
    const fineMatch = globalsCss.match(/@media\s+not\s+all\s+and\s*\(any-pointer:\s*coarse\)\s*\{\s*\.align-mode-toggles\s*\{([^}]*)\}/);
    const fineBody = fineMatch?.[1] ?? "";
    const touchMultiBody = ruleBody(globalsCss, /\.touch-multi-select\s*\{([^}]*)\}/);

    expect(evalBottomPx(coarseBody, 0)).toBe(72);
    expect(evalBottomPx(fineBody, 0)).toBe(16);

    const touchTopStage = evalBottomPx(touchMultiBody, PLATE_BAR_ROOM) + TOUCH_MULTI_HEIGHT; // 70 + 56 = 126px
    expect(evalBottomPx(coarseBody, PLATE_BAR_ROOM)).toBeGreaterThanOrEqual(touchTopStage);

    const plateBarTopStage768 = 14 + PLATE_BAR_HEIGHT; // 56px
    expect(evalBottomPx(fineBody, PLATE_BAR_ROOM)).toBeGreaterThanOrEqual(plateBarTopStage768);
  });

  it("lifts floating install/tablet hints and support nudge by --plate-bar-room so they do not cover plate-bar", () => {
    const installBody = ruleBody(globalsCss, /\.install-app-hint\.install-app-hint-floating\s*\{([^}]*)\}/);
    const installWithSupport = ruleBody(
      globalsCss,
      /body:has\(\.support-nudge\)\s+\.install-app-hint\.install-app-hint-floating\s*\{([^}]*)\}/,
    );
    const tabletStacked = ruleBody(
      globalsCss,
      /body:has\(\.install-app-hint-floating:not\(\.tablet-hint\)\)\s+\.install-app-hint\.install-app-hint-floating\.tablet-hint\s*\{([^}]*)\}/,
    );
    const supportBody = ruleBody(globalsCss, /\.support-nudge\s*\{([^}]*)\}/);

    expect(evalBottomPx(installBody, 0)).toBe(52);
    expect(evalBottomPx(installWithSupport, 0)).toBe(190);
    expect(evalBottomPx(tabletStacked, 0)).toBe(230);
    expect(evalBottomPx(supportBody, 0)).toBe(52);

    const plateBarTop768 = FOOTER_HEIGHT + 14 + PLATE_BAR_HEIGHT; // 86px
    expect(evalBottomPx(installBody, PLATE_BAR_ROOM)).toBeGreaterThanOrEqual(plateBarTop768);
    expect(evalBottomPx(supportBody, PLATE_BAR_ROOM)).toBeGreaterThanOrEqual(plateBarTop768);
    expect(evalBottomPx(installWithSupport, PLATE_BAR_ROOM)).toBe(190 + PLATE_BAR_ROOM);
    expect(evalBottomPx(tabletStacked, PLATE_BAR_ROOM)).toBe(230 + PLATE_BAR_ROOM);
  });

  describe("UnsavedDesignBanner dockedAt accounts for --plate-bar-room", () => {
    let root: Root | null = null;
    let host: HTMLDivElement | null = null;

    afterEach(() => {
      act(() => root?.unmount());
      host?.remove();
      root = null;
      host = null;
      document.body.style.removeProperty("--plate-bar-room");
    });

    it("references --plate-bar-room in UnsavedDesignBanner dock calculation and renders cleanly with .plate-bar present", () => {
      expect(unsavedBannerSource).toContain("--plate-bar-room");

      setLanguage("en");
      host = document.createElement("div");
      const plateBar = document.createElement("div");
      plateBar.className = "plate-bar";
      host.appendChild(plateBar);
      const bannerHost = document.createElement("div");
      host.appendChild(bannerHost);
      document.body.appendChild(host);
      document.body.style.setProperty("--plate-bar-room", "54px");

      root = createRoot(bannerHost);
      act(() => {
        root!.render(
          createElement(UnsavedDesignBanner, {
            unsaved: { message: "Not saved", kind: "quota", detail: "QuotaExceededError" },
            historyLength: 3,
            onDeleteHistory: () => undefined,
          }),
        );
      });
      expect(bannerHost.querySelector(".unsaved-design-banner")).not.toBeNull();
    });
  });
});
