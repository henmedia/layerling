"use client";

import { useEffect, useState } from "react";
import type { AppThemePreference } from "@/lib/appTheme";
import { readStartView, START_VIEW_CHANGED_EVENT, START_VIEW_STORAGE_KEY, writeStartView } from "@/lib/designView";
import { setDetail } from "@/lib/detailLevel";
import { editorStageActive } from "@/lib/editorKeyTargets";
import { escapeWasHandled } from "@/lib/escapeHandled";
import { isSaveShortcut } from "@/lib/keyPressed";
import {
  EDITOR_VIEW_PREFERENCE_EVENT,
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  readMoveDimensionsEnabled,
  readOriginDimensionsEnabled,
  readStartInPerspective,
  START_IN_PERSPECTIVE_STORAGE_KEY,
  writeEditorViewPreference,
} from "@/lib/editorViewPreferences";
import { setLengthUnit } from "@/lib/measurementUnits";
import { saveWorkspaceDefault } from "@/lib/workplaneSettings";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";
import { lazyPanel } from "@/lib/lazyPanel";

/** Loads when the window is first opened, not with the sketch (Antigravity round 22). */
const WorkspaceSettingsModal = lazyPanel(() => import("./WorkspaceSettingsModal").then((module) => module.WorkspaceSettingsModal));

/**
 * The settings window while a sketch is drawn (Discussion #1990). In 3D the 3D view holds it, and that is not there in a
 * sketch; here it changes the editor's settings directly, so the sketch takes new colours at once. What only a 3D view can
 * do - taking its view as the start view, putting the fit test on the plate - is left out.
 */
export function SketchSettings({ workspace, snap, themePreference, onThemePreferenceChange, onChange }: {
  workspace: WorkplaneWorkspaceSettings;
  snap: GridSize;
  themePreference: AppThemePreference;
  onThemePreferenceChange?: (preference: AppThemePreference) => void;
  /** Takes what changed; the rest stays as the editor has it, so two changes in a row do not undo each other. */
  onChange: (change: { workspace?: WorkplaneWorkspaceSettings; snap?: GridSize }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [moveDimensions, setMoveDimensions] = useState(readMoveDimensionsEnabled);
  const [originDimensions, setOriginDimensions] = useState(readOriginDimensionsEnabled);
  const [perspective, setPerspective] = useState(readStartInPerspective);
  const [hasStartView, setHasStartView] = useState(() => readStartView() !== null);

  useEffect(() => {
    const syncViewPrefs = () => {
      setMoveDimensions(readMoveDimensionsEnabled());
      setOriginDimensions(readOriginDimensionsEnabled());
      setPerspective(readStartInPerspective());
    };
    const syncStartView = () => setHasStartView(readStartView() !== null);
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === null
        || event.key === MOVE_DIMENSIONS_ENABLED_STORAGE_KEY
        || event.key === ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY
        || event.key === START_IN_PERSPECTIVE_STORAGE_KEY
      ) {
        syncViewPrefs();
      }
      if (event.key === null || event.key === START_VIEW_STORAGE_KEY) syncStartView();
    };
    window.addEventListener(EDITOR_VIEW_PREFERENCE_EVENT, syncViewPrefs);
    window.addEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EDITOR_VIEW_PREFERENCE_EVENT, syncViewPrefs);
      window.removeEventListener(START_VIEW_CHANGED_EVENT, syncStartView);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("layerling:open-workspace-settings", show);
    return () => window.removeEventListener("layerling:open-workspace-settings", show);
  }, []);

  // The sketch and the editor listen for keys on the window; while this is open, they must not draw or delete. On the
  // document, so that it holds wherever the focus is, and after the window's own fields have had the key. Left open, it
  // holds nothing on the start page in front of the editor.
  useEffect(() => {
    if (!open) return;
    const holdKeys = (event: KeyboardEvent) => {
      if (!editorStageActive()) return;
      if (isSaveShortcut(event)) return;
      event.stopPropagation();
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== "Escape" || event.defaultPrevented || escapeWasHandled(event)) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      event.preventDefault();
      setOpen(false);
    };
    document.addEventListener("keydown", holdKeys);
    return () => document.removeEventListener("keydown", holdKeys);
  }, [open]);

  if (!open) return null;
  return (
    <WorkspaceSettingsModal
      workspace={workspace}
      snap={snap}
      themePreference={themePreference}
      moveDimensionsEnabled={moveDimensions}
      originDimensionsEnabled={originDimensions}
      startInPerspective={perspective}
      onWorkspaceChange={(next) => {
        // Something switched on here is wanted: the detail level does not keep it away.
        if (next.showAxes && !workspace.showAxes) setDetail("editor", "axes", true);
        if (next.showGrid && !workspace.showGrid) {
          setDetail("editor", "grid", true);
          setDetail("sketch", "grid", true);
        }
        if (next.showPlateLabels && !workspace.showPlateLabels) setDetail("editor", "plateLabels", true);
        if (next.dimensionsAlwaysVisible && !workspace.dimensionsAlwaysVisible) setDetail("editor", "dimensions", true);
        setLengthUnit(next);
        onChange({ workspace: next });
      }}
      onSnapChange={(next) => onChange({ snap: next })}
      onThemePreferenceChange={onThemePreferenceChange}
      onMoveDimensionsEnabledChange={(enabled) => {
        setMoveDimensions(enabled);
        writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
        if (enabled) setDetail("editor", "distances", true);
      }}
      onOriginDimensionsEnabledChange={(enabled) => {
        setOriginDimensions(enabled);
        writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
        if (enabled) setDetail("editor", "distances", true);
      }}
      onStartInPerspectiveChange={(on) => {
        setPerspective(on);
        writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, on);
      }}
      hasStartView={hasStartView}
      onResetStartView={() => {
        writeStartView(null);
        setHasStartView(false);
      }}
      onMakeDefault={() => saveWorkspaceDefault(workspace, snap)}
      onClose={() => setOpen(false)}
    />
  );
}
