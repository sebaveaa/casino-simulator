import type { BlackjackSettledHand } from "@casino/shared";
import { credits, roundSummary } from "./format";

/**
 * The panel after a round: the result itself pops up over the felt; here a sticker in the
 * result's tone recalls it, "Repetir apuesta" deals again with the same stake, and
 * "Cambiar apuesta" goes back to the chips.
 */
export function ResultPanel({
  hand,
  canRepeat,
  onRepeat,
  onChangeBet,
  disabled,
}: {
  hand: BlackjackSettledHand;
  /** Whether the balance covers the same stake again. */
  canRepeat: boolean;
  onRepeat: () => void;
  onChangeBet: () => void;
  disabled: boolean;
}) {
  const { title, tone } = roundSummary(hand);
  return (
    <div className="bj-panel-body">
      <p className={`bj-sticker is-${tone}`}>Mano terminada · {title}</p>
      <div className="bj-result-panel-actions">
        <button
          type="button"
          className="button button-large bj-wide"
          disabled={disabled || !canRepeat}
          onClick={onRepeat}
        >
          Repetir apuesta · {credits(hand.stake)} créditos
        </button>
        <button
          type="button"
          className="button button-large bj-wide bj-sun"
          disabled={disabled}
          onClick={onChangeBet}
        >
          Cambiar apuesta
        </button>
      </div>
      {!canRepeat && <p className="bj-hint">No tienes saldo para repetir la apuesta.</p>}
    </div>
  );
}
