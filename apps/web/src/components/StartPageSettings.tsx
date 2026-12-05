"use client";

import { useState } from "react";
import { WorkspaceSettingsModal } from "@/components/workplane/WorkspaceSettingsModal";
import { setAppTheme } from "@/lib/appTheme";
import { readStartView, writeStartView } from "@/lib/designView";
import {
  MOVE_DIMENSIONS_ENABLED_STORAGE_KEY,
  ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY,
  START_IN_PERSPECTIVE_STORAGE_KEY,
  readMoveDimensionsEnabled,
  readOriginDimensionsEnabled,
  readStartInPerspective,
  writeEditorViewPreference,
} from "@/lib/editorViewPreferences";
import { useAppTheme } from "@/lib/useAppTheme";
import { DEFAULT_SNAP_GRID, normalizeSnapGrid, normalizeWorkspaceSettings, readWorkspaceDefault, saveWorkspaceDefault } from "@/lib/workplaneSettings";
import type { GridSize, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * The settings window from the start page (Discussion #2450): without a design open, what it changes is this
 * browser's default for new designs, saved at once, beside the settings that are the browser's anyway (backups, the
 * ribbon, your own keys, the theme). Before, the window opened only in a design, and someone who wanted the backup
 * settings had to make an empty design to reach them.
 */
export function StartPageSettings({ onClose }: { onClose: () => void }) {
  const [initial] = useState(() => readWorkspaceDefault());
  const [workspace, setWorkspace] = useState<WorkplaneWorkspaceSettings>(() => initial?.workspace ?? normalizeWorkspaceSettings(undefined));
  const [snap, setSnap] = useState<GridSize>(() => initial?.snap ?? DEFAULT_SNAP_GRID);
  const themePreference = useAppTheme();
  const [moveDimensionsEnabled, setMoveDimensionsEnabled] = useState(readMoveDimensionsEnabled);
  const [originDimensionsEnabled, setOriginDimensionsEnabled] = useState(readOriginDimensionsEnabled);
  const [startInPerspective, setStartInPerspective] = useState(readStartInPerspective);
  const [hasStartView, setHasStartView] = useState(() => readStartView() !== null);
  return (
    <WorkspaceSettingsModal
      forNewDesigns
      workspace={workspace}
      snap={snap}
      themePreference={themePreference}
      moveDimensionsEnabled={moveDimensionsEnabled}
      originDimensionsEnabled={originDimensionsEnabled}
      startInPerspective={startInPerspective}
      onWorkspaceChange={(next) => {
        const normalized = normalizeWorkspaceSettings(next);
        setWorkspace(normalized);
        saveWorkspaceDefault(normalized, snap);
      }}
      onSnapChange={(next) => {
        const normalized = normalizeSnapGrid(next, DEFAULT_SNAP_GRID);
        setSnap(normalized);
        saveWorkspaceDefault(workspace, normalized);
      }}
      onThemePreferenceChange={(preference) => setAppTheme(preference)}
      onMoveDimensionsEnabledChange={(enabled) => {
        setMoveDimensionsEnabled(enabled);
        writeEditorViewPreference(MOVE_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
      }}
      onOriginDimensionsEnabledChange={(enabled) => {
        setOriginDimensionsEnabled(enabled);
        writeEditorViewPreference(ORIGIN_DIMENSIONS_ENABLED_STORAGE_KEY, enabled);
      }}
      onStartInPerspectiveChange={(perspective) => {
        setStartInPerspective(perspective);
        writeEditorViewPreference(START_IN_PERSPECTIVE_STORAGE_KEY, perspective);
      }}
      hasStartView={hasStartView}
      onResetStartView={() => {
        writeStartView(null);
        setHasStartView(false);
      }}
      onMakeDefault={() => saveWorkspaceDefault(workspace, snap)}
      onClose={onClose}
    />
  );
}
