import { useRef, useState } from "react";
import { markEscapeHandled } from "@/lib/escapeHandled";
import { chooseFitTestPinBase, fitTestPinBaseChosen } from "@/lib/breakawayBase";
import { fitTestLabel } from "@/lib/fitTest";
import { numberLocale, t } from "@/lib/i18n";
import { settingHintProps } from "@/lib/settingHelpCard";
import { FIT_TEST_CLEARANCES, normalizePrinterPlay, setPrinterPlayFor } from "@/lib/printerPlay";
import { usePrinterPlayFor } from "@/lib/usePrinterPlay";

/**
 * The printer's play in the settings (printerPlay.ts): a field for the play per side in mm, empty while it is not
 * measured; the values the fit test is printed with, to pick the one read off it; and the button that puts the fit
 * test on the plate. Kept in this browser. With a printer chosen above (`printer`, its id; `printerName` to show) the
 * field is that printer's play (Discussion #1406); a printer with none of its own shows the play without a printer, and
 * a value set then is kept for the printer alone.
 */
export function PrinterPlaySetting({ onMakeFitTest, printer = "", printerName = "" }: { onMakeFitTest?: () => void; printer?: string; printerName?: string }) {
  const { play, source } = usePrinterPlayFor(printer);
  // What is typed, until the field is left; then it is read, or what was there before comes back.
  const [draft, setDraft] = useState<string | null>(null);
  const [pinBase, setPinBase] = useState(fitTestPinBaseChosen);
  const shown = draft ?? (play === null ? "" : play.toLocaleString(numberLocale(), { maximumFractionDigits: 3 }));
  // Escape drops what was typed: the blur that may follow (the field is left, or the settings close) keeps nothing.
  const cancelledRef = useRef(false);
  const commit = (text: string) => {
    setDraft(null);
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    if (!text.trim()) {
      setPrinterPlayFor(printer, null);
      return;
    }
    const typed = normalizePrinterPlay(text);
    if (typed !== null) setPrinterPlayFor(printer, typed);
  };
  const whose = !printer
    ? t("workspace.printerPlayNoPrinter")
    : source === "printer"
      ? t("workspace.printerPlayOwn", { printer: printerName })
      : t("workspace.printerPlayGeneral", { printer: printerName });
  return (
    <div className="workspace-select workspace-printer-play" data-help={t("workspace.printerPlay")}>
      <label htmlFor="workspace-printer-play-input" {...settingHintProps(t("workspace.printerPlay"), t(play === null ? "workspace.printerPlayHint" : "workspace.printerPlaySetHint"))}>{t("workspace.printerPlay")}</label>
      <span className="workspace-printer-play-field">
        <input
          id="workspace-printer-play-input"
          type="text"
          inputMode="decimal"
          placeholder={t("workspace.printerPlayNone")}
          value={shown}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            cancelledRef.current = false;
            setDraft(event.currentTarget.value);
          }}
          onBlur={(event) => commit(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) return;
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key === "Escape" && draft !== null) {
              // Only the typing is undone; the settings stay open (a second Escape closes them).
              event.preventDefault();
              event.stopPropagation();
              markEscapeHandled(event.nativeEvent);
              cancelledRef.current = true;
              setDraft(null);
            }
          }}
        />
        <span>{t("workspace.printerPlayUnit")}</span>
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
                setDraft(null);
                setPrinterPlayFor(printer, clearance);
              }}
            >
              {fitTestLabel(clearance)}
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
