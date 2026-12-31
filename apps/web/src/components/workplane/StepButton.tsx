"use client";

import { t } from "@/lib/i18n";
import type { StepButtonHandlers } from "@/lib/useStepHold";

export function StepButton({
  direction,
  label,
  disabled,
  handlers,
}: {
  direction: 1 | -1;
  label: string;
  disabled: boolean;
  handlers: StepButtonHandlers;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      className={`range-step-button ${direction < 0 ? "range-step-decrease" : "range-step-increase"}`}
      aria-label={t(direction < 0 ? "aria.stepDecrease" : "aria.stepIncrease", { name: label })}
      disabled={disabled}
      {...handlers}
    >
      <span aria-hidden="true">{direction < 0 ? "−" : "+"}</span>
    </button>
  );
}
