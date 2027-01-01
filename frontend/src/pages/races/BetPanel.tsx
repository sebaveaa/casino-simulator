import type { FormEvent } from "react";
import { Link } from "react-router";
import { Portrait } from "../arcade/Portrait";
import { animals } from "./animals";
import { limitsInCredits, type StakeLimits, stakeFromCredits } from "./stake";

const PRESETS = [10, 25, 50, 100];

export interface BetPanelProps {
  selected: number | null;
  amountText: string;
  /** Nothing can be changed or sent: a bet is already placed, or betting closed. */
  locked: boolean;
  submitting: boolean;
  /** The server's stake limits; null while they are unknown (the form stays locked). */
  limits: StakeLimits | null;
  /** Player's balance in minor units, used for an inline insufficient-funds hint. */
  balanceAmount?: bigint | null;
  fieldError: string | null;
  error: string | null;
  onSelect: (animal: number) => void;
  onAmountChange: (text: string) => void;
  onSubmit: (event: FormEvent) => void;
}

/** The five runners as a radio group, the stake, quick presets and "Apostar". */
export function BetPanel({
  selected,
  amountText,
  locked,
  submitting,
  limits,
  balanceAmount = null,
  fieldError,
  error,
  onSelect,
  onAmountChange,
  onSubmit,
}: BetPanelProps) {
  const disabled = locked || submitting || limits === null;
  const message = fieldError ?? error;
  const parsedLimits = limits ? limitsInCredits(limits) : null;
  const presetValues = parsedLimits
    ? PRESETS.filter((v) => v >= Number(parsedLimits.min) && v <= Number(parsedLimits.max))
    : [];
  const stakeMinor = stakeFromCredits(amountText, limits);
  const insufficient =
    !locked && balanceAmount !== null && stakeMinor !== null && BigInt(stakeMinor) > balanceAmount;

  return (
    <form className="races-form" onSubmit={onSubmit} noValidate>
      <div className="races-animals" role="radiogroup" aria-labelledby="race-animals-title">
        <p id="race-animals-title" className="races-animals-title">
          Elige un animal
        </p>
        {animals.map((animal) => (
          <label key={animal.id} className="races-animal">
            <input
              type="radio"
              name="race-animal"
              className="races-radio"
              value={animal.id}
              checked={selected === animal.id}
              disabled={disabled}
              onChange={() => onSelect(animal.id)}
            />
            <span className="races-animal-emoji" aria-hidden="true">
              <Portrait subject={animal.id} />
            </span>
            <span className="races-animal-name">{animal.name}</span>
            <span className="races-animal-lane">Carril {animal.id + 1}</span>
          </label>
        ))}
      </div>

      <label htmlFor="race-stake" className="races-stake-label">
        Monto en créditos
      </label>
      {presetValues.length > 0 && (
        <fieldset className="races-presets" aria-label="Montos rápidos">
          {presetValues.map((value) => (
            <button
              key={value}
              type="button"
              className="races-preset"
              disabled={disabled}
              aria-pressed={amountText.trim() === String(value)}
              onClick={() => onAmountChange(String(value))}
            >
              {value}
            </button>
          ))}
        </fieldset>
      )}
      <div className="races-stake-row">
        <input
          id="race-stake"
          className="wallet-input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={amountText}
          disabled={disabled}
          onChange={(event) => onAmountChange(event.target.value)}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={message ? "race-stake-hint race-bet-error" : "race-stake-hint"}
        />
        <button type="submit" className="button races-submit" disabled={disabled || insufficient}>
          {submitting ? "Apostando…" : "Apostar"}
        </button>
      </div>
      <p id="race-stake-hint" className="races-hint">
        {parsedLimits ? `Mínimo ${parsedLimits.min}, máximo ${parsedLimits.max} créditos. ` : ""}
        Si tu animal gana, recibes 4,5 veces lo apostado.
      </p>
      {insufficient && (
        <p className="wallet-error races-error">
          Saldo insuficiente. <Link to="/wallet">Recargar en billetera</Link>
        </p>
      )}
      {message && (
        <p id="race-bet-error" className="wallet-error races-error" role="alert">
          {message}
        </p>
      )}
    </form>
  );
}
