import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { SecondViewCameraBar } from "@/components/workplane/SecondViewCameraBar";
import { restoredShapesNotice } from "@/lib/backupNotices";
import { guideHref } from "@/lib/guideLinks";
import { FAN_LABEL_KEYS, FAN_NAMES, FAN_ORDER } from "@/lib/fans";
import { fanName, fanShape, regeneratedFanShape } from "@/lib/editorFan";
import { getLanguage, setLanguage, t, translate } from "@/lib/i18n";
import { displayShapeName, hasOwnShapeName } from "@/lib/shapeCatalog";
import { unreadableShapeFilesText } from "@/lib/unreadableShapeFiles";

const before = getLanguage();
afterEach(async () => { await setLanguage(before, false); });

describe("a fan's name", () => {
  it("is the English one of the tables for every fan", () => {
    for (const fan of FAN_ORDER) expect(FAN_NAMES[fan]).toBe(translate("en", FAN_LABEL_KEYS[fan]));
  });

  it("is stored in English, shown in the language and switches with it", async () => {
    await setLanguage("de", false);
    const fan = await fanShape({ fan: "axial4010", clearance: 0 });
    expect(fan.name).toBe("40 x 10 axial fan");
    expect(displayShapeName(fan)).toBe("40 x 10 Axiallüfter");
    expect(hasOwnShapeName(fan)).toBe(false);
    await setLanguage("en", false);
    expect(displayShapeName(fan)).toBe("40 x 10 axial fan");
  });

  it("follows another fan, also one stored in German before, and a typed one stays", async () => {
    await setLanguage("de", false);
    const fan = await fanShape({ fan: "axial4010", clearance: 0 });
    const next = { fan: "axial4020", clearance: 0 } as const;
    for (const name of [fan.name, t(FAN_LABEL_KEYS.axial4010)]) expect((await regeneratedFanShape({ ...fan, name }, next)).name).toBe(fanName(next));
    expect((await regeneratedFanShape({ ...fan, name: "Mein Lüfter" }, next)).name).toBe("Mein Lüfter");
    expect((await regeneratedFanShape({ ...fan, nameTyped: true }, next)).name).toBe(fan.name);
  });
});

describe("custom shapes that cannot be read", () => {
  it("are named with the reason, once for all that share it", async () => {
    await setLanguage("en", false);
    const newer = new Error("This design was saved with layerling 99.0.0, newer than this layerling 1.214.0, and holds something this version does not know yet (format 9)");
    const text = unreadableShapeFilesText([{ name: "a.lyl", error: newer }, { name: "empty.lyl" }, { name: "b.lyl", error: newer }]);
    expect(text).toMatch(/^a\.lyl, b\.lyl \(.*99\.0\.0.*[^.]\); empty\.lyl$/);
    await setLanguage("de", false);
    expect(unreadableShapeFilesText([{ name: "a.lyl", error: newer }])).toMatch(/^a\.lyl \(Dieser Entwurf .*99\.0\.0/);
    expect(restoredShapesNotice({ added: 1, skipped: 0, unreadable: ["Bad"], unreadableErrors: [newer] })).toMatch(/Bad \(Dieser Entwurf .*\)\.$/);
  });
});

describe("the second view's window", () => {
  it("has a question mark that opens its section of the guide", async () => {
    const nothing = () => {};
    const bar = renderToStaticMarkup(createElement(SecondViewCameraBar, { orthographic: false, workplaneHidden: false, onHome: nothing, onFocusSelection: nothing, onZoomIn: nothing, onZoomOut: nothing, onToggleProjection: nothing, onToggleWorkplane: nothing }));
    expect(bar).toMatch(/href="\/[^"]+\.html#a-second-view-in-its-own-window"/);
    expect(guideHref("de", undefined, "secondView")).toMatch(/#eine-zweite-ansicht-im-eigenen-fenster$/);
  });
});
