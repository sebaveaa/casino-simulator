/** "Ronda verificable": the hash before the start, and the seed once the round has crashed. */
export function CrashFairness({
  serverSeedHash,
  serverSeed,
  beforeStart,
}: {
  serverSeedHash: string;
  serverSeed?: string;
  /** "antes del despegue" / "antes del arranque", from the game's copy. */
  beforeStart: string;
}) {
  return (
    <details className="crash-fairness">
      <summary>Ronda verificable</summary>
      <p className="crash-fairness-note">
        El hash de la semilla del servidor se publica {beforeStart}. Al llegar el impacto se revela
        la semilla, con la que puedes comprobar el resultado.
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
      {/* The shared verifier (issue #15) is not built yet; this is a placeholder for its link. */}
      <span className="crash-fairness-link">¿Cómo se verifica? (próximamente)</span>
    </details>
  );
}
