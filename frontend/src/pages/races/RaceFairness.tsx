import { Link } from "react-router";
import { buildVerifyUrl } from "../verifyUrl";

/** Provably fair data of the round: the hash before bets, the seed once the result is out. */
export function RaceFairness({
  roundId,
  serverSeedHash,
  serverSeed,
}: {
  roundId?: string;
  serverSeedHash: string;
  serverSeed?: string;
}) {
  return (
    <details className="roulette-fairness races-fairness">
      <summary>Datos de equidad</summary>
      <p className="races-fairness-note">
        El hash de la semilla del servidor se publica antes de abrir las apuestas. Al terminar la
        carrera se revela la semilla, con la que puedes comprobar el resultado.
      </p>
      <dl>
        <dt>Hash de la semilla del servidor</dt>
        <dd className="amount">{serverSeedHash}</dd>
        {serverSeed && (
          <>
            <dt>Semilla revelada</dt>
            <dd className="amount">{serverSeed}</dd>
          </>
        )}
      </dl>
      <Link
        to={buildVerifyUrl({ game: "races", roundId, serverSeedHash, serverSeed })}
        className="fairness-verify-link"
      >
        Verificar en el navegador →
      </Link>
    </details>
  );
}
