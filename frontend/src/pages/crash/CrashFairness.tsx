import { Link } from "react-router";
import { buildVerifyUrl } from "../verifyUrl";

/** "Ronda verificable": the hash before takeoff, and the seed once the round has crashed. */
export function CrashFairness({
  roundId,
  serverSeedHash,
  serverSeed,
}: {
  roundId?: string;
  serverSeedHash: string;
  serverSeed?: string;
}) {
  return (
    <details className="crash-fairness">
      <summary>Ronda verificable</summary>
      <p className="crash-fairness-note">
        El hash de la semilla del servidor se publica antes del despegue. Al llegar el impacto se
        revela la semilla, con la que puedes comprobar el resultado.
      </p>
      <dl>
        <dt>Hash de la semilla del servidor</dt>
        <dd className="amount">
          <code>{serverSeedHash}</code>
        </dd>
        {serverSeed && (
          <>
            <dt>Semilla revelada</dt>
            <dd className="amount">
              <code>{serverSeed}</code>
            </dd>
          </>
        )}
      </dl>
      <Link
        to={buildVerifyUrl({ game: "crash", roundId, serverSeedHash, serverSeed })}
        className="crash-fairness-link"
      >
        Verificar en el navegador →
      </Link>
    </details>
  );
}
