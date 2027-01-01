import type { BlackjackSettledHand } from "@casino/shared";
import { useEffect, useId, useRef } from "react";
import { credits, OUTCOME_TITLES, roundSummary } from "./format";

/** The small line above the title: what the round left the player with. */
function amountLine(hand: BlackjackSettledHand, net: bigint): string {
  if (net > 0n) return `Ganaste ${credits(net)} créditos`;
  if (net === 0n) return `Recuperas ${credits(hand.totalStake)} créditos`;
  return `Perdiste ${credits(-net)} créditos`;
}

/** How one hand's totals compared, or that it busted. */
function versus(hand: BlackjackSettledHand["playerHands"][number], dealer: string): string {
  return hand.outcome === "bust"
    ? "Sumaste más de 21."
    : `${hand.total.total} contra ${dealer} de la banca`;
}

/**
 * The result of a settled round, popped up over the felt once its cards have landed: what it left
 * the player with in small light type, the result large, and how the totals compared; after a
 * split, one line per hand. "Repetir apuesta" deals the next hand at once with the same stake,
 * "Cambiar apuesta" goes back to the chips, and "Ver la mesa" closes it to look at the cards.
 */
export function ResultDialog({
  hand,
  canRepeat,
  onRepeat,
  onChangeBet,
  onClose,
}: {
  hand: BlackjackSettledHand;
  /** Whether the balance covers the same stake again. */
  canRepeat: boolean;
  onRepeat: () => void;
  onChangeBet: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const { title, net, tone } = roundSummary(hand);
  // A settled hand reads its final total only: "16", not "6 / 16".
  const dealer = String(hand.dealerTotal.total);
  const [only] = hand.playerHands;
  const split = hand.playerHands.length > 1;

  useEffect(() => {
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      const firstEl = focusable[0];
      const lastEl = focusable.at(-1);
      if (!firstEl || !lastEl) return;
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toneClass = tone === "won" ? " is-won" : tone === "lost" ? " is-lost" : "";
  return (
    <div className="bj-result-backdrop">
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`bj-result${toneClass}`}
      >
        <p className="bj-result-amount amount">{amountLine(hand, net)}</p>
        <h2 id={titleId} className="bj-result-title">
          {title}
        </h2>
        {net > 0n && (
          <p className="bj-result-prize amount">Cobras {credits(hand.payout)} créditos</p>
        )}
        {split ? (
          <ul className="bj-result-hands">
            {hand.playerHands.map((h, i) => (
              // The hands keep their order, so the position is a stable key.
              // biome-ignore lint/suspicious/noArrayIndexKey: the player's hands keep their order
              <li key={i}>
                <strong>
                  Mano {i + 1}: {OUTCOME_TITLES[h.outcome]}
                </strong>{" "}
                · {versus(h, dealer)}
                {h.doubled ? " · Doblada" : ""}
              </li>
            ))}
          </ul>
        ) : (
          only && (
            <p className="bj-result-detail">
              {versus(only, dealer)}
              {only.doubled ? " · Apuesta doblada" : ""}
            </p>
          )
        )}
        <div className="bj-result-actions">
          {canRepeat ? (
            <button
              ref={first}
              type="button"
              className="button button-large bj-wide"
              onClick={onRepeat}
            >
              Repetir apuesta · {credits(hand.stake)} créditos
            </button>
          ) : (
            <p className="bj-hint">No tienes saldo para repetir la apuesta.</p>
          )}
          <div className="bj-result-more">
            <button
              ref={canRepeat ? undefined : first}
              type="button"
              className="button bj-result-close"
              onClick={onChangeBet}
            >
              Cambiar apuesta
            </button>
            <button type="button" className="button bj-result-close" onClick={onClose}>
              Ver la mesa
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
