import type { CrashGame, CrashRound } from "@casino/shared";
import { Link } from "react-router";
import { crashVerifyHref } from "../verify/links";

/**
 * "Ronda verificable": the hash before takeoff, the seed once the round has crashed, and then the
 * link that verifies the impact point in the browser (#15).
 */
export function CrashFairness({ game, round }: { game: CrashGame; round: CrashRound }) {
  const href = crashVerifyHref(game, round);
  return (
    <details className="crash-fairness">
      <summary>Ronda verificable</summary>
      <p className="crash-fairness-note">
        El hash de la semilla del servidor se publica antes del despegue. Al llegar el impacto se
        revela la semilla, con la que puede comprobar el resultado.
      </p>
      <dl>
        <dt>Hash de la semilla del servidor</dt>
        <dd className="amount">
          <code>{round.serverSeedHash}</code>
        </dd>
        {round.serverSeed && (
          <>
            <dt>Semilla revelada</dt>
            <dd className="amount">
              <code>{round.serverSeed}</code>
            </dd>
          </>
        )}
      </dl>
      {href ? (
        <Link to={href} className="verify-link">
          Verificar
        </Link>
      ) : (
        <span className="crash-fairness-link">Podrá verificarla cuando la ronda termine.</span>
      )}
    </details>
  );
}
