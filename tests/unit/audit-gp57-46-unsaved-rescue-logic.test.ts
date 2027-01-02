import path from "node:path";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry, projectShapesFingerprint } from "@/lib/editorHistory";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import {
  buildUnsavedRescueCard,
  createUnsavedRescueTracker,
  formatUnsavedCopyTime,
  inactiveOvertakenUnsavedIds,
  shouldDeferUnsavedTakeover,
  unsavedContentKey,
  unsavedCopyName,
  unsavedStateDiffers,
} from "@/lib/unsavedRescue";
import type { HeldDesignState } from "@/lib/serverDesignParts";
import type { ProjectAttachment, WorkplaneNote, WorkplaneShape } from "@/types/layerling";
import { graphiteThemeCss, readGraphiteSources, silverThemeCss } from "../../scripts/generate-graphite-theme.mjs";

const box = (width: number): WorkplaneShape => ({
  ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, {}),
  id: "box-1",
  width,
});

function stateOf(shapes: WorkplaneShape[], notes: WorkplaneNote[] = [], attachments: ProjectAttachment[] = []): HeldDesignState {
  const history = [editorHistoryEntry(shapes, [], notes)];
  return {
    shapes,
    history,
    historyIndex: 0,
    assets: [],
    attachments,
    bodies: projectShapesFingerprint(shapes),
  };
}

const DUP_PATTERNS = { copy: "{name} (Copy)", numbered: "{name} (Copy {number})" };

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [0, 2, 4].map((offset) => parseInt(clean.slice(offset, offset + 2), 16)) as [number, number, number];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(parseHex(fgHex));
  const l2 = relativeLuminance(parseHex(bgHex));
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("Audit gp57-46: pure unsaved rescue logic", () => {
  it("formats copy names with time, respects length limit without cutting the suffix, and avoids collisions", () => {
    const time = formatUnsavedCopyTime(new Date(2027, 0, 2, 9, 7).getTime(), "de-DE");
    expect(time).toMatch(/09:07/);

    expect(
      unsavedCopyName("Halter", "09:07", "{name} (nicht gespeichert, {time})", ["Halter"], DUP_PATTERNS, 80),
    ).toBe("Halter (nicht gespeichert, 09:07)");

    const longName = "A".repeat(75);
    const trimmed = unsavedCopyName(longName, "09:07", "{name} (unsaved, {time})", [], DUP_PATTERNS, 80);
    expect(trimmed.length).toBeLessThanOrEqual(80);
    expect(trimmed.endsWith(" (unsaved, 09:07)")).toBe(true);

    const second = unsavedCopyName(
      "Part",
      "09:07",
      "{name} (unsaved, {time})",
      ["Part", "Part (unsaved, 09:07)"],
      DUP_PATTERNS,
      80,
    );
    expect(second).toBe("Part (unsaved, 09:07) (Copy)");
    expect(second.length).toBeLessThanOrEqual(80);
  });

  it("compares design states by bodies, notes, and attachments only (order-independent)", () => {
    const noteA: WorkplaneNote = { id: "n1", text: "Check tolerance", x: 1, y: 2, z: 3 };
    const noteB: WorkplaneNote = { id: "n2", text: "Print in PETG", x: 4, y: 5, z: 6 };
    const fileA: ProjectAttachment = { id: "a1", name: "spec.txt", mediaType: "text/plain", bytes: new Uint8Array([1, 2]), sha256: "aaa", addedAt: 1 };
    const fileB: ProjectAttachment = { id: "a2", name: "photo.png", mediaType: "image/png", bytes: new Uint8Array([3, 4]), sha256: "bbb", addedAt: 2 };

    const base = stateOf([box(20)], [noteA, noteB], [fileA, fileB]);
    const reordered = stateOf([box(20)], [noteB, noteA], [fileB, fileA]);
    expect(unsavedStateDiffers(base, reordered)).toBe(false);
    expect(unsavedContentKey(base)).toBe(unsavedContentKey(reordered));

    expect(unsavedStateDiffers(stateOf([box(77)]), stateOf([box(20)]))).toBe(true);
    expect(unsavedStateDiffers(stateOf([box(20)], [noteA]), stateOf([box(20)], []))).toBe(true);
    expect(unsavedStateDiffers(stateOf([box(20)], [], [fileA]), stateOf([box(20)], [], []))).toBe(true);
  });

  it("builds a local rescue card in the same local folder and detaches server bindings", () => {
    const localCopy = buildUnsavedRescueCard(
      {
        id: "p1",
        name: "Bracket",
        createdAt: 100,
        updatedAt: 200,
        revision: 200,
        shapes: 1,
        accent: "cyan",
        folderId: "folder-a",
        thumbnailUrl: "/api/project-thumbnail?projectId=p1",
        thumbnailVersion: 9,
        cardAt: 150,
      },
      { id: "p-copy", name: "Bracket (unsaved, 09:07)", now: 500, shapesCount: 3, folderId: "folder-a" },
    );
    expect(localCopy.id).toBe("p-copy");
    expect(localCopy.folderId).toBe("folder-a");
    expect(localCopy.sharedProject).toBeUndefined();
    expect(localCopy.thumbnailUrl).toBeNull();
    expect(localCopy.shapes).toBe(3);

    const serverCopy = buildUnsavedRescueCard(
      {
        id: "p2",
        name: "SharedPart",
        createdAt: 100,
        updatedAt: 200,
        revision: 200,
        shapes: 2,
        accent: "green",
        folderId: "folder-a",
        sharedProject: { fileName: "SharedPart.lyl", revision: "rev-1", path: "team" },
        sharedAt: 199,
      },
      { id: "p-local", name: "SharedPart (unsaved, 09:07)", now: 600, shapesCount: 2, folderId: "folder-a" },
    );
    expect(serverCopy.sharedProject).toBeUndefined();
    expect(serverCopy.sharedAt).toBe(0);
    expect(serverCopy.folderId).toBeNull();
  });

  it("defers unsaved takeover while dragging, CAD busy, open group, open sketch, or pending sync", () => {
    const idle = { dragging: false, cadBusy: false, openGroup: false, sketchOpen: false, pendingSync: false, editorVisible: true };
    expect(shouldDeferUnsavedTakeover(idle)).toBe(false);
    expect(shouldDeferUnsavedTakeover({ ...idle, dragging: true })).toBe(true);
    expect(shouldDeferUnsavedTakeover({ ...idle, cadBusy: true })).toBe(true);
    expect(shouldDeferUnsavedTakeover({ ...idle, openGroup: true })).toBe(true);
    expect(shouldDeferUnsavedTakeover({ ...idle, sketchOpen: true })).toBe(true);
    expect(shouldDeferUnsavedTakeover({ ...idle, pendingSync: true })).toBe(true);
    // When on the dashboard (editor hidden behind it), only an active CAD computation defers.
    expect(shouldDeferUnsavedTakeover({ ...idle, openGroup: true, editorVisible: false })).toBe(false);
    expect(shouldDeferUnsavedTakeover({ ...idle, dragging: true, editorVisible: false })).toBe(false);
    expect(shouldDeferUnsavedTakeover({ ...idle, cadBusy: true, editorVisible: false })).toBe(true);
  });

  it("deduplicates rescue claims per project revision and allows later genuinely new lost states", () => {
    const tracker = createUnsavedRescueTracker();
    expect(tracker.claim("p1", 1000, "fp-a")).toBe(true);
    // Strict Mode double-run, repeated storage event, or retry for same/older revision: rejected.
    expect(tracker.claim("p1", 1000, "fp-a")).toBe(false);
    expect(tracker.claim("p1", 1000, "fp-b")).toBe(false);
    expect(tracker.claim("p1", 900, "fp-c")).toBe(false);
    // Another design is unaffected.
    expect(tracker.claim("p2", 1000, "fp-a")).toBe(true);
    // Later new edit that also fails to save gets its own single rescue claim.
    expect(tracker.claim("p1", 2000, "fp-d")).toBe(true);
    expect(tracker.claim("p1", 2000, "fp-d")).toBe(false);
    // Forget clears tracking on permanent deletion.
    tracker.forget("p1");
    expect(tracker.claim("p1", 1500, "fp-e")).toBe(true);
  });

  it("finds inactive overtaken unsaved designs without touching active or deleted ones", () => {
    const ids = inactiveOvertakenUnsavedIds({
      listed: [
        { id: "p1", revision: 500 },
        { id: "p2", revision: 500 },
        { id: "p3", revision: 500 },
        { id: "p4", revision: 100 },
      ],
      activeProjectId: "p1",
      unsaved: new Map([["p1", 200], ["p2", 200], ["p3", 200], ["p4", 200]]),
      cachedRevisions: { p1: { revision: 200 }, p2: { revision: 200 }, p3: { revision: 200 }, p4: { revision: 200 } },
      isDeleted: (id) => id === "p3",
    });
    expect(ids).toEqual(["p2"]);
  });

  it("keeps >= 4.5:1 contrast for .project-card-unsaved in light, silver, dark, and graphite themes", () => {
    const root = path.resolve(__dirname, "../..");
    const source = readGraphiteSources(root);
    const lightBlock = source.match(/\.project-card-unsaved\s*\{([^}]+)\}/)?.[1] ?? "";
    const darkBlock = source.match(/html\[data-theme="dark"\]\s*\.project-card-unsaved\s*\{([^}]+)\}/)?.[1] ?? "";
    const lightFg = lightBlock.match(/color:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const lightBg = lightBlock.match(/background:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const darkFg = darkBlock.match(/color:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const darkBg = darkBlock.match(/background:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(lightFg && lightBg && darkFg && darkBg).toBeTruthy();
    expect(contrastRatio(lightFg!, lightBg!)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkFg!, darkBg!)).toBeGreaterThanOrEqual(4.5);

    // Verify graphite and silver theme generators keep >= 4.5:1 contrast on the effective final rule for each palette.
    const graphite = graphiteThemeCss(source);
    const silver = silverThemeCss(source);
    const lastColors = (css: string, selectorPattern: RegExp) => {
      const matches = [...css.matchAll(selectorPattern)];
      const body = matches[matches.length - 1]?.[1] ?? "";
      return {
        fg: body.match(/color:\s*(#[0-9a-fA-F]{6})/)?.[1],
        bg: body.match(/background:\s*(#[0-9a-fA-F]{6})/)?.[1],
      };
    };
    const graphiteDark = lastColors(
      graphite,
      /html\[data-theme="dark"\]:where\(\[data-palette="graphite"\]\)\s+\.project-card-unsaved\{([^}]+)\}/g,
    );
    const silverLight = lastColors(
      silver,
      /:where\(html\[data-theme="light"\]\[data-palette="silver"\]\)\s+\.project-card-unsaved\{([^}]+)\}/g,
    );
    expect(graphiteDark.fg && graphiteDark.bg).toBeTruthy();
    expect(silverLight.fg && silverLight.bg).toBeTruthy();
    expect(contrastRatio(graphiteDark.fg!, graphiteDark.bg!)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(silverLight.fg!, silverLight.bg!)).toBeGreaterThanOrEqual(4.5);
  });
});
