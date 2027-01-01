import { Link } from "react-router";
import { buildVerifyUrl } from "../verifyUrl";
import { ShieldArt } from "./art";

/**
 * "Partida verificable": the server seed hash of this game, or of the active pair before a game
 * starts (it is the one the next game will use). "¿Cómo se verifica?" opens the client seed,
 * the nonce and a link to `/verify`.
 */
export function FairnessBlock({
  fairness,
  game = "chicken-road",
  cardOffset,
}: {
  fairness: { serverSeedHash: string; clientSeed: string; nonce: number } | null;
  game?: "chicken-road" | "blackjack";
  cardOffset?: number;
}) {
  return (
    <section className="cr-fair" aria-label="Partida verificable">
      <p className="cr-fair-title">
        <span className="cr-fair-icon">
          <ShieldArt />
        </span>
        Partida verificable
      </p>
      <p className="cr-fair-label">Hash de la semilla del servidor</p>
      <code className="cr-hash">{fairness?.serverSeedHash ?? "…"}</code>
      <details className="cr-fair-details">
        <summary>¿Cómo se verifica?</summary>
        <dl>
          <dt>Client seed</dt>
          <dd className="amount">{fairness?.clientSeed ?? "…"}</dd>
          <dt>Nonce</dt>
          <dd className="amount" data-testid="cr-nonce">
            {fairness?.nonce ?? "…"}
          </dd>
        </dl>
        {fairness && (
          <Link
            to={buildVerifyUrl({
              game,
              serverSeedHash: fairness.serverSeedHash,
              clientSeed: fairness.clientSeed,
              nonce: fairness.nonce,
              cardOffset,
            })}
            className="fairness-verify-link"
          >
            Verificar en el navegador →
          </Link>
        )}
      </details>
    </section>
  );
}
