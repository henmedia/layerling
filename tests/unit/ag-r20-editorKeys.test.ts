import { afterEach, describe, expect, it } from "vitest";
import { editorKeysHeld, editorStageActive } from "@/lib/editorKeyTargets";

// The editor stays mounted behind the start page and listens on the window: its keys must not reach the hidden design
// (Antigravity, round 20). These tests run without a DOM, so the page is stood in for by a small fake document.
type FakeElement = { classList: { contains: (name: string) => boolean } };

function fakeDocument({ stage, modal = false }: { stage?: "active" | "hidden" | "none"; modal?: boolean }) {
  const stageElement: FakeElement | null = stage === "none" || stage === undefined ? null : {
    classList: { contains: (name: string) => name === "active" && stage === "active" },
  };
  return {
    querySelector: (selector: string) => {
      if (selector === ".editor-stage") return stageElement;
      return null;
    },
    // The dialog stands in front, not in the editor behind the start page (audit gp33-21).
    querySelectorAll: (selector: string) => (selector === '[aria-modal="true"]' && modal ? [{ closest: () => null }] : []),
  };
}

const globalWithDocument = globalThis as unknown as { document?: unknown };
const original = globalWithDocument.document;

afterEach(() => {
  if (original === undefined) delete globalWithDocument.document;
  else globalWithDocument.document = original;
});

describe("editor keys behind the start page", () => {
  it("counts the editor as in front without a page, and without a stage", () => {
    delete globalWithDocument.document;
    expect(editorStageActive()).toBe(true);
    globalWithDocument.document = fakeDocument({ stage: "none" });
    expect(editorStageActive()).toBe(true);
    expect(editorKeysHeld()).toBe(false);
  });

  it("holds the keys while the start page is in front of the editor", () => {
    globalWithDocument.document = fakeDocument({ stage: "hidden" });
    expect(editorStageActive()).toBe(false);
    expect(editorKeysHeld()).toBe(true);
  });

  it("gives the keys to the editor in front, unless a dialog holds them", () => {
    globalWithDocument.document = fakeDocument({ stage: "active" });
    expect(editorStageActive()).toBe(true);
    expect(editorKeysHeld()).toBe(false);
    globalWithDocument.document = fakeDocument({ stage: "active", modal: true });
    expect(editorKeysHeld()).toBe(true);
  });
});
