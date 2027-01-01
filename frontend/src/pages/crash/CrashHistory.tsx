import type { CrashRound } from "@casino/shared";
import { Link } from "react-router";
import { buildVerifyUrl } from "../verifyUrl";
import { formatMultiplier } from "./format";

/** "Últimas rondas": one pill per finished round, tomato under 2x and sun at 2x or more. */
export function CrashHistory({ rounds }: { rounds: CrashRound[] }) {
  const finished = rounds.filter((round) => round.result !== undefined);
  if (finished.length === 0) return null;
  return (
    <section className="crash-history" aria-label="Últimas rondas">
      <h2 className="crash-history-title">Últimas rondas</h2>
      <ul className="crash-history-list">
        {finished.map((round) => {
          const hundredths = round.result?.crashHundredths ?? 100;
          const high = hundredths >= 200;
          const label = formatMultiplier(hundredths);
          return (
            <li key={round.id} className="crash-pill" data-tone={high ? "sun" : "tomato"}>
              {round.serverSeed ? (
                <Link
                  to={buildVerifyUrl({
                    game: "crash",
                    roundId: round.id,
                    serverSeedHash: round.serverSeedHash,
                    serverSeed: round.serverSeed,
                  })}
                  className="crash-pill-link"
                  title="Verificar esta ronda en el navegador"
                >
                  {label}
                </Link>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
