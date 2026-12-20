import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { keyRefusal, takenKeys } from "@/lib/customShortcuts";

// O alone switches between perspective and parallel projection. Shift+O did it too, because the handlers asked
// only for the letter; the key list kept Shift+O blocked for that reason alone.
const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../apps/web/src/${path}`, import.meta.url)), "utf8");

describe("Shift+O", () => {
  it("is free for a key of your own, while O stays the projection", () => {
    const taken = takenKeys([{ combos: ["O"], label: "shortcuts.projection" }]);
    expect(keyRefusal("Shift+O", "test.command", taken, {})).toBeNull();
    expect(keyRefusal("O", "test.command", taken, {})).toEqual({ reason: "taken", owner: { kind: "list", label: "shortcuts.projection" } });
  });

  it("does not switch the projection in the 3D view or in the second view window", () => {
    const viewport = read("components/WorkplaneViewport.tsx");
    const branch = viewport.slice(viewport.indexOf('} else if (key === "o"'), viewport.indexOf("toggleProjection();", viewport.indexOf('} else if (key === "o"')));
    expect(branch).toContain("!event.shiftKey");
    const second = read("components/workplane/SecondViewWindow.tsx");
    expect(second).toMatch(/else if \(key === "o" && !event\.shiftKey\) move = toggleCameraProjection;/);
  });
});
