import type { RouletteBetResponse } from "@casino/shared";
import { Link } from "react-router";
import { rouletteVerifyHref } from "../verify/links";

/** The data needed to verify the spin afterwards (README §5), and the link to verify it. */
export function FairnessDetails({ spin }: { spin: RouletteBetResponse }) {
  const { fairness } = spin;
  return (
    <details className="roulette-fairness">
      <summary>Datos de equidad</summary>
      <dl>
        <dt>Hash del server seed</dt>
        <dd className="amount">{fairness.serverSeedHash}</dd>
        <dt>Client seed</dt>
        <dd className="amount">{fairness.clientSeed}</dd>
        <dt>Nonce</dt>
        <dd className="amount">{fairness.nonce}</dd>
      </dl>
      <Link to={rouletteVerifyHref(spin)} className="verify-link">
        Verificar
      </Link>
    </details>
  );
}
