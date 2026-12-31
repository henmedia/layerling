import { useState } from "react";
import { chooseFitTestPinBase, fitTestPinBaseChosen } from "@/lib/breakawayBase";
import { fitTestLabel } from "@/lib/fitTest";
import { t } from "@/lib/i18n";
import { lengthDisplayUnit } from "@/lib/measurementUnits";
import { settingHintProps } from "@/lib/settingHelpCard";
import { FIT_TEST_CLEARANCES, MAX_PRINTER_PLAY, MIN_PRINTER_PLAY, normalizePrinterPlay, setPrinterPlayFor } from "@/lib/printerPlay";
import { usePrinterPlayFor } from "@/lib/usePrinterPlay";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { SettingsLengthInput, type SettingsLengthWorkspace } from "@/components/workplane/SettingsLengthInput";

/**
 * The printer's play in the settings (printerPlay.ts): a field for the play per side (stored in mm, shown and typed
 * in the chosen workspace unit), empty while it is not measured; the values the fit test is printed with, to pick the
 * one read off it; and the button that puts the fit test on the plate. Kept in this browser. With a printer chosen
 * above (`printer`, its id; `printerName` to show) the field is that printer's play (Discussion #1406); a printer
 * with none of its own shows the play without a printer, and a value set then is kept for the printer alone.
 */
export function PrinterPlaySetting({
  onMakeFitTest,
  printer = "",
  printerName = "",
  workspace = DEFAULT_WORKPLANE_WORKSPACE,
}: {
  onMakeFitTest?: () => void;
  printer?: string;
  printerName?: string;
  workspace?: SettingsLengthWorkspace;
}) {
  const { play, source } = usePrinterPlayFor(printer);
  const [pinBase, setPinBase] = useState(fitTestPinBaseChosen);
  const unitLabel = lengthDisplayUnit(workspace).label;
  const whose = !printer
    ? t("workspace.printerPlayNoPrinter")
    : source === "printer"
      ? t("workspace.printerPlayOwn", { printer: printerName })
      : t("workspace.printerPlayGeneral", { printer: printerName });
  return (
    <div className="workspace-select workspace-printer-play" data-help={t("workspace.printerPlay")}>
      <label htmlFor="workspace-printer-play-input" {...settingHintProps(t("workspace.printerPlay"), t(play === null ? "workspace.printerPlayHint" : "workspace.printerPlaySetHint"))}>{t("workspace.printerPlay")}</label>
      <span className="workspace-printer-play-field">
        <SettingsLengthInput
          id="workspace-printer-play-input"
          valueMm={play}
          workspace={workspace}
          minMm={MIN_PRINTER_PLAY}
          maxMm={MAX_PRINTER_PLAY}
          allowEmpty
          trimTrailingZeros
          placeholder={t("workspace.printerPlayNone")}
          onCommitMm={(mm) => {
            if (mm === null) {
              setPrinterPlayFor(printer, null);
              return;
            }
            const typed = normalizePrinterPlay(mm);
            if (typed !== null) setPrinterPlayFor(printer, typed);
          }}
        />
        <span>{t("workspace.printerPlayUnit", { unit: unitLabel })}</span>
      </span>
      <div className="workspace-printer-play-values" role="group" aria-label={t("workspace.printerPlayTested")}>
        {FIT_TEST_CLEARANCES.map((clearance) => {
          const active = play !== null && Math.abs(play - clearance) < 5e-4;
          return (
            <button
              key={clearance}
              type="button"
              className={`workspace-custom-snap-add${active ? " active" : ""}`}
              aria-pressed={active}
              onClick={() => {
                setPrinterPlayFor(printer, clearance);
              }}
            >
              {unitLabel === "mm" ? fitTestLabel(clearance) : `${fitTestLabel(clearance)} mm`}
            </button>
          );
        })}
      </div>
      {onMakeFitTest ? (<>
        {/* For a printer whose bed moves, where the standing pin wobbles loose (breakawayBase.ts); set before making it. */}
        <label className="edge-modifier-check workspace-printer-play-base" title={t("workspace.fitTestBaseHint")}>
          <input
            type="checkbox"
            checked={pinBase}
            onChange={(event) => {
              const on = event.currentTarget.checked;
              setPinBase(on);
              chooseFitTestPinBase(on);
            }}
          />
          <span {...settingHintProps(t("workspace.fitTestBase"), t("workspace.fitTestBaseHint"))}>{t("workspace.fitTestBase")}</span>
        </label>
        <button type="button" className="workspace-custom-snap-add workspace-printer-play-make" onClick={onMakeFitTest}>
          {t("workspace.fitTestMake")}
        </button>
      </>) : null}
      <small className="workspace-printer-play-whose">{whose}</small>
      <small>{t(play === null ? "workspace.printerPlayHint" : "workspace.printerPlaySetHint")}</small>
    </div>
  );
}
