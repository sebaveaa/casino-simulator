import type { RouletteBetResponse } from "@casino/shared";
import { Link } from "react-router";
import { buildVerifyUrl } from "../verifyUrl";

/** The data needed to verify the spin afterwards (README §5). */
export function FairnessDetails({ fairness }: { fairness: RouletteBetResponse["fairness"] }) {
  return (
    <details className="roulette-fairness">
      <summary>Datos de equidad</summary>
      <dl>
        <dt>Hash de la semilla del servidor</dt>
        <dd className="amount">{fairness.serverSeedHash}</dd>
        <dt>Client seed</dt>
        <dd className="amount">{fairness.clientSeed}</dd>
        <dt>Nonce</dt>
        <dd className="amount">{fairness.nonce}</dd>
      </dl>
      <Link
        to={buildVerifyUrl({
          game: "roulette",
          serverSeedHash: fairness.serverSeedHash,
          clientSeed: fairness.clientSeed,
          nonce: fairness.nonce,
        })}
        className="fairness-verify-link"
      >
        Verificar en el navegador →
      </Link>
    </details>
  );
}
