import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(
  resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"),
  "utf8",
);

describe("audit gp-07b: pointer button guards, capture targets, and blur cleanup", () => {
  it("guards non-primary buttons and captures currentTarget in handleRulerDuplicatePointerDown", () => {
    const start = viewportSource.indexOf("const handleRulerDuplicatePointerDown = useCallback(");
    const end = viewportSource.indexOf("const handleRulerDuplicatePointerMove = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    const body = viewportSource.slice(start, end);
    expect(body).toContain("if (event.button !== 0) return;");
    expect(body).toContain("capturePointer(event.currentTarget, event.pointerId);");
    expect(body).not.toContain("capturePointer(event.target");
  });

  it("ignores non-primary mouse buttons in handleNotePinPointerDown", () => {
    const start = viewportSource.indexOf("const handleNotePinPointerDown = useCallback(");
    const end = viewportSource.indexOf("const snapDraggedPoint = useCallback(", start);
    expect(start).toBeGreaterThan(-1);
    const body = viewportSource.slice(start, end);
    expect(body).toContain("event.stopPropagation();\n    if (event.button !== 0) return;");
  });

  it("guards button on corner ruler arm down and pointerId on corner ruler arm up", () => {
    const downStart = viewportSource.indexOf("const handleCornerRulerArmPointerDown = useCallback(");
    const moveStart = viewportSource.indexOf("const handleCornerRulerArmPointerMove = useCallback(", downStart);
    const upStart = viewportSource.indexOf("const handleCornerRulerArmPointerUp = useCallback(", moveStart);
    const afterUp = viewportSource.indexOf("const cornerRulerArmsToPlate = useCallback(", upStart);
    expect(downStart).toBeGreaterThan(-1);
    expect(upStart).toBeGreaterThan(moveStart);
    expect(viewportSource.slice(downStart, moveStart)).toContain("if (event.button !== 0) return;");
    expect(viewportSource.slice(upStart, afterUp)).toContain(
      "if (!drag || drag.id !== id || drag.arm !== arm || drag.pointerId !== event.pointerId) return;",
    );
  });

  it("clears transform, ruler duplicate, note, and corner ruler drags on blur/pagehide/visibilitychange", () => {
    const start = viewportSource.indexOf("const clearTouches = () => {");
    const end = viewportSource.indexOf("const onVisibility = () => {", start);
    expect(start).toBeGreaterThan(-1);
    const body = viewportSource.slice(start, end);
    expect(body).toContain("cancelActiveDragRef.current();");
    expect(body).not.toContain("if (transformRef.current)");
    expect(body).toContain("rulerDuplicateDragRef.current = null;");
    expect(body).toContain("setRulerDuplicatePreview(null);");
    expect(body).toContain("noteDragRef.current = null;");
    expect(body).toContain("cornerRulerDragRef.current = null;");
    expect(body).toContain("cornerRulerArmDragRef.current = null;");
  });

  it("re-enables OrbitControls when finishDrag cancels a foreign stale drag", () => {
    expect(viewportSource).toContain(
      "if (drag.pointerId !== event.pointerId) {\n        cancelGestureForCamera();\n        if (state) state.controls.enabled = true;\n        return;\n      }",
    );
  });
});
