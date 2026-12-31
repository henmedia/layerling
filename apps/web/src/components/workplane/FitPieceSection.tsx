"use client";

import { LoaderCircle, Scissors } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { EdgeModifierSlider } from "@/components/workplane/EdgeModifierPanel";
import { formatClearanceLength } from "@/components/workplane/checkResultPlaces";
import type { ClearanceResult } from "@/lib/clearanceCheck";
import { FIT_PIECE_MIN_SIZE, fitPairOf, fitPieceRefusalText, type FitPieceResult } from "@/lib/fitPiece";
import { fitPieceOffThread } from "@/lib/geometryWorker";
import { t } from "@/lib/i18n";
import { localizedThrownError } from "@/lib/userErrors";
import type { WorkplaneShape, WorkplaneWorkspaceSettings } from "@/types/layerling";

/**
 * Below the list of the clearance check, for the pair chosen in it (Discussion #3128): how long a piece of the fit is cut
 * out of both, and the button that places the two pieces. `source` are the shapes the result was found for.
 */
export function FitPieceSection({ result, row, source, workspace, onPlace }: {
  result: ClearanceResult;
  row: string;
  source: ReadonlyMap<string, WorkplaneShape>;
  workspace: WorkplaneWorkspaceSettings;
  /** Puts the pieces beside the design; the answer says why when they could not be placed. */
  onPlace: (pieces: readonly [WorkplaneShape, WorkplaneShape]) => string | null;
}) {
  const [plan, setPlan] = useState<FitPieceResult | null>(null);
  const [size, setSize] = useState<number | null>(null);
  const [making, setMaking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  // Minimum gap sorts the same gaps anew and the pair stays what it was: only another row or a new check, with a source of its own, starts over.
  const shown = useRef(result);
  shown.current = result;

  const cut = useCallback(async (options: { size?: number; make?: boolean }) => {
    const pair = fitPairOf(shown.current, row);
    if (!pair) return null;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setMessage(null);
    try {
      const found = await fitPieceOffThread([...source.values()], pair, options, controller.signal);
      return running.current === controller ? found : null;
    } catch (error) {
      if (running.current === controller) setMessage(localizedThrownError(error));
      return null;
    }
  }, [row, source]);

  useEffect(() => {
    setPlan(null);
    setSize(null);
    setMaking(false);
    void cut({}).then((found) => found && setPlan(found));
    return () => {
      running.current?.abort();
      running.current = null;
    };
  }, [cut]);

  if (!plan) return message
    ? <p className="edge-modifier-error" role="alert">{message}</p>
    : <p className="clearance-hint"><LoaderCircle className="edge-modifier-spinner" size={14} aria-hidden="true" /></p>;
  if (plan.refused !== null) return <p className="clearance-hint fit-piece-refused" role="status">{fitPieceRefusalText(plan.refused)}</p>;

  const chosen = Math.min(plan.whole, size ?? plan.size);
  const length = (value: number) => formatClearanceLength(value, workspace);
  const make = async () => {
    setMaking(true);
    const made = await cut({ size: chosen, make: true });
    if (!made) {
      // Called off by another row, which has its own state; an error is shown already.
      if (running.current && !running.current.signal.aborted) setMaking(false);
      return;
    }
    setMaking(false);
    if (made.refused !== null) setMessage(fitPieceRefusalText(made.refused));
    else if (made.pieces) setMessage(onPlace(made.pieces) ?? (made.loose ? t("fitPiece.loose") : null));
  };
  return (
    <div className="fit-piece">
      <p className="clearance-hint">{t("fitPiece.help")}</p>
      {plan.whole > FIT_PIECE_MIN_SIZE ? (
        <EdgeModifierSlider
          label={t("fitPiece.size")}
          hint={t("fitPiece.sizeHint")}
          value={chosen}
          min={FIT_PIECE_MIN_SIZE}
          max={plan.whole}
          step={1}
          decimals={1}
          length
          workspace={workspace}
          disabled={making}
          onChange={setSize}
        />
      ) : null}
      {chosen < plan.least - 1e-6 ? (
        <p className="edge-modifier-note" role="status">{t("fitPiece.cut", { least: length(plan.least) })}</p>
      ) : (
        <p className="clearance-hint" role="status">{chosen < plan.whole - 1e-6 ? t("fitPiece.part", { whole: length(plan.whole) }) : t("fitPiece.whole")}</p>
      )}
      {message ? <p className="edge-modifier-error" role="alert">{message}</p> : null}
      <div className="edge-modifier-footer">
        <button type="button" className="secondary" disabled={making} onClick={() => void make()}>
          {making ? <LoaderCircle className="edge-modifier-spinner" size={16} aria-hidden="true" /> : <Scissors size={16} aria-hidden="true" />}
          {t("fitPiece.make")}
        </button>
      </div>
    </div>
  );
}
