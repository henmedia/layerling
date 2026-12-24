"use client";

import type { ReactNode } from "react";
import { t } from "@/lib/i18n";
import { useMovablePanel, type MovablePanelOptions } from "@/lib/useMovablePanel";
import { useTitleInView } from "@/lib/useTitleInView";

/**
 * Das Schnittfenster haengt an seinem Knopf in der Kameraleiste und laesst
 * sich an seiner Titelleiste frei ueber die Arbeitsflaeche ziehen, wie
 * Objektliste und Einstellungen. Ein Doppelklick auf die Titelleiste oder das
 * Ablegen am Knopf bringt es zurueck. Eigene Komponente, weil das Fenster nur
 * offen da ist - so liest es den gemerkten Platz bei jedem Oeffnen.
 * Die Titelleiste mit dem Fragezeichen (GuideHelpLink, Abschnitt sectionView)
 * kommt als children aus WorkplaneViewport.
 */
const sectionPanelArea = (panel: HTMLElement) => panel.closest<HTMLElement>(".workplane-stage");
const SECTION_PANEL: MovablePanelOptions = {
  floatingStyle: { bottom: "auto", animation: "none" },
  area: sectionPanelArea,
  watchSize: true,
};

export function MovableSectionPanel({ children }: { children: (handleProps: ReturnType<typeof useMovablePanel>["handleProps"]) => ReactNode }) {
  const movable = useMovablePanel<HTMLDivElement>("layerling.editor.sectionPanelPosition", SECTION_PANEL);
  // It grows upwards from its button, with what it shows ("View" adds two switches) and with the bar moved up.
  useTitleInView(movable, sectionPanelArea);
  return (
    <div
      id="section-tool-popover"
      ref={movable.panelRef}
      className={`section-tool-popover ${movable.moved ? "floating" : ""} ${movable.dragging ? "moving" : ""}`}
      style={movable.style}
      aria-label={t("camera.sectionView")}
    >
      {children(movable.handleProps)}
    </div>
  );
}
