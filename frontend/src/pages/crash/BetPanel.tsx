import type { FormEvent, ReactNode } from "react";

/** Quick-stake buttons, in credits. */
const QUICK_STAKES = ["10", "50", "100", "500"] as const;

export interface BetPanelProps {
  amountText: string;
  submitting: boolean;
  /** Outside the betting window, or with a bet already placed: the stake can't change. */
  locked: boolean;
  fieldError: string | null;
  error: string | null;
  /** The main button, first in the form: Apostar, or Retirar while the round flies. */
  action: ReactNode;
  /** The round's state for this player, right under the main button, in a slot of fixed height. */
  status: ReactNode;
  onAmountChange: (text: string) => void;
  onSubmit: (event: FormEvent) => void;
}

/**
 * "Tu apuesta": the main button and the round's state, then the stake field and quick amounts. It
 * stays mounted in every phase (locked outside the betting window), so the panel keeps its size
 * from round to round.
 */
export function BetPanel({
  amountText,
  submitting,
  locked,
  fieldError,
  error,
  action,
  status,
  onAmountChange,
  onSubmit,
}: BetPanelProps) {
  const describedBy = fieldError ? "crash-stake-error" : undefined;
  return (
    <form className="crash-bet" onSubmit={onSubmit} noValidate>
      <div className="crash-action">{action}</div>
      <div className="crash-slot">{status}</div>
      <label className="crash-bet-label" htmlFor="crash-stake">
        Monto de tu apuesta
      </label>
      <div className="crash-bet-field">
        <input
          id="crash-stake"
          className="crash-stake amount"
          type="number"
          inputMode="numeric"
          min={10}
          max={500}
          step={10}
          value={amountText}
          disabled={locked || submitting}
          aria-describedby={describedBy}
          aria-invalid={fieldError ? true : undefined}
          onChange={(event) => onAmountChange(event.target.value)}
        />
        <span className="crash-bet-unit">créditos</span>
      </div>
      <div className="crash-quick">
        {QUICK_STAKES.map((value) => (
          <button
            key={value}
            type="button"
            className="button button-secondary crash-quick-button"
            disabled={locked || submitting}
            onClick={() => onAmountChange(value)}
          >
            {value}
          </button>
        ))}
      </div>
      {fieldError && (
        <p id="crash-stake-error" className="crash-field-error" role="alert">
          {fieldError}
        </p>
      )}
      {error && (
        <p className="crash-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
