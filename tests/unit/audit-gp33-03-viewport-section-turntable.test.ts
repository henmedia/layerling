import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const viewportSource = readFileSync(path.resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8").replace(/\r\n/g, "\n");

function windowAfter(anchor: string, endAnchor: string) {
  const start = viewportSource.indexOf(anchor);
  expect(start, `missing anchor: ${anchor}`).toBeGreaterThan(-1);
  const end = viewportSource.indexOf(endAnchor, start + anchor.length);
  expect(end, `missing endAnchor: ${endAnchor}`).toBeGreaterThan(start);
  return viewportSource.slice(start, end);
}

describe("Audit gp33-03: WorkplaneViewport section view and turntable guards", () => {
  it("refreshes the View section frame when re-enabling via handleToggleSectionEnabled", () => {
    const body = windowAfter("const handleToggleSectionEnabled = useCallback(", "const handleSelectSectionAxis = useCallback(");
    expect(body).toContain('sectionFrameForOrientationRef.current("view"');
  });

  it("refreshes the View section frame in layerlingSectionView when re-enabling, following again, or reading live view", () => {
    const body = windowAfter("window.layerlingSectionView = (patch) => {", "return () => {\n      delete window.layerlingSectionView;");
    expect(body).toContain('sectionFrameForOrientationRef.current("view", moveWithCamera)');
    // Must refresh live view frame even when patch.orientation is omitted and followView is on.
    expect(body).toContain("nextFollowView !== false");
  });

  it("blocks Alt+wheel section stepping when editorEditKeysHeld() is true (modals or presentation mode)", () => {
    const body = windowAfter("// A mouse notch is one step;", 'window.addEventListener("keydown", onKey);');
    expect(body).toContain("editorEditKeysHeld()");
  });

  it("turns the View cut before layerlingCaptureView draws, and waits for the cut face of the turned plane", () => {
    const captureBody = windowAfter('window.layerlingCaptureView = (face = "current") => {', "/*\n     * Ein sauberes Bild");
    expect(captureBody).toContain("const faceToCome = syncViewSectionNowRef.current();");
    expect(captureBody).toContain('return faceToCome ? faceToCome.then(() => (threeRef.current === state ? draw() : "")) : draw();');
    const syncBody = windowAfter("syncViewSectionNowRef.current = () => {", "const handleSelectSectionOrientation = useCallback(");
    expect(syncBody).toContain("syncSectionClippingState(now);");
    // Not only when the view has turned the cut in this very moment: the face of a cut turned before may still be to come.
    expect(syncBody).not.toMatch(/if \(!next\) return/);
    expect(syncBody).toContain("sectionCapRunnerRef.current?.settle({");
    expect(syncBody).toContain("SECTION_FACE_WAIT_MS");
  });

  it("takes the old cut face away when the new one cannot be made", () => {
    const run = windowAfter("createLatestRunner<SectionCapWish>(", "sectionCapRunnerRef.current = runner;");
    expect(run).toMatch(/\.catch\(\(error\) => \{[^}]*clearSectionCaps\(threeRef\.current\);\s+throw error;/);
  });

  it("follows the view by one rule in the frame and in the picture, and writes no ref from a state updater", () => {
    const follow = windowAfter("const follow = () => {", "const onChange = () => {");
    expect(follow).toContain("sectionTurnedWithViewRef.current()");
    const toggle = windowAfter("const handleToggleSectionEnabled = useCallback(", "const handleSelectSectionAxis = useCallback(");
    expect(toggle).not.toContain("sectionSettingsRef.current =");
  });

  it("only locks sectionFineDraggingRef on actual SLIDER_KEYS keydown, not [ ] or Shift", () => {
    const fineAnchor = 'aria-label={`${t("camera.sectionOffset")} (${t("camera.sectionFine")})`}';
    const finePos = viewportSource.indexOf(fineAnchor);
    expect(finePos).toBeGreaterThan(-1);
    const fineInputStart = viewportSource.lastIndexOf("<input", finePos);
    const fineInput = viewportSource.slice(fineInputStart, finePos + fineAnchor.length);
    expect(fineInput).toContain("SLIDER_KEYS.has(");
  });

  it("flushes OrbitControls damping on presentation exit via restorePresentationCamera and clears turntable hold in clearTouches", () => {
    const presBody = windowAfter("const found = presentationViewRef.current;", "}, [letGoOfHeldView, presentationMode]);");
    expect(presBody).toContain("restorePresentationCamera(");

    const clearBody = windowAfter("const clearTouches = () => {", "const onVisibility = () => {");
    expect(clearBody).toContain("turntableRef.current");
  });
});
