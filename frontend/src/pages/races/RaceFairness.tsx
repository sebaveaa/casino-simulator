import type { RaceRound } from "@casino/shared";
import { Link } from "react-router";
import { raceVerifyHref } from "../verify/links";

/**
 * Provably fair data of the round: the hash before bets, the seed once the result is out, and then
 * the link that verifies the race in the browser (#15).
 */
export function RaceFairness({ round }: { round: RaceRound }) {
  const href = raceVerifyHref(round);
  return (
    <details className="roulette-fairness races-fairness">
      <summary>Datos de equidad</summary>
      <p className="races-fairness-note">
        El hash del server seed se publica antes de abrir las apuestas. Al terminar la carrera se
        revela el server seed, con el que puede comprobar el resultado.
      </p>
      <dl>
        <dt>Hash del server seed</dt>
        <dd className="amount">{round.serverSeedHash}</dd>
        {round.serverSeed && (
          <>
            <dt>Server seed revelado</dt>
            <dd className="amount">{round.serverSeed}</dd>
          </>
        )}
      </dl>
      {href && (
        <Link to={href} className="verify-link">
          Verificar
        </Link>
      )}
    </details>
  );
}
