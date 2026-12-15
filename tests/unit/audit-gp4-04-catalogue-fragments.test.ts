import { describe, expect, it } from "vitest";
import { MESSAGES_FR } from "@/lib/messages.fr";
import { MESSAGES_MS } from "@/lib/messages.ms";
import { MESSAGES_RU } from "@/lib/messages.ru";

describe("audit gp4-04: concatenated fragment spacing in ms, fr, and ru catalogues", () => {
  it("omits stray dash prefixes on Malay makeExact.kind.* list items", () => {
    for (const key of [
      "makeExact.kind.plane",
      "makeExact.kind.cylinder",
      "makeExact.kind.cone",
      "makeExact.kind.sphere",
      "makeExact.kind.torus",
    ] as const) {
      expect(MESSAGES_MS[key]).not.toMatch(/^\s*[–—-]/);
    }
  });

  it("keeps leading spaces on concatenated suffix fragments in ms, fr, and ru", () => {
    for (const key of [
      "status.stencilBridgesAdded",
      "status.stencilBridgesUnheld",
      "group.editingEdgeWarning",
      "workspace.customizedSuffix",
    ] as const) {
      expect(MESSAGES_MS[key], `ms:${key}`).toMatch(/^ /);
    }

    const suffixKeys = [
      "status.importFailedMore",
      "status.exportHiddenSkippedOne",
      "status.exportHiddenSkippedMany",
      "status.exportStepSkippedList",
      "status.exportStepSkippedMore",
      "group.editingEdgeWarning",
      "workspace.customizedSuffix",
      "edge.existingFeatureOne",
      "edge.existingFeatureMany",
    ] as const;

    for (const key of suffixKeys) {
      expect(MESSAGES_FR[key], `fr:${key}`).toMatch(/^ /);
      expect(MESSAGES_RU[key], `ru:${key}`).toMatch(/^ /);
    }
  });
});
