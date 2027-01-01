import { type CSSProperties, useState } from "react";
import { Road } from "./arcade/Road";
import { BetPanel } from "./chicken-road/BetPanel";
import { FairnessBlock } from "./chicken-road/FairnessBlock";
import { GameHistory } from "./chicken-road/GameHistory";
import { PlayingPanel } from "./chicken-road/PlayingPanel";
import { ResultPanel } from "./chicken-road/ResultPanel";
import { useChickenRoad } from "./chicken-road/useChickenRoad";
import { BackLink, PageHead } from "./PageHead";

/**
 * Cruza la Calle (Chicken Road). The server fixes the road when the game starts and decides every
 * step; the screen sends the request, waits, and shows what came back (README §4.5).
 */
export function ChickenRoadPage() {
  const {
    view,
    roadView,
    history,
    seedPair,
    loading,
    pending,
    message,
    start,
    step,
    cashOut,
    playAgain,
  } = useChickenRoad();
  const [amount, setAmount] = useState("10");
  const disabled = loading || pending;

  const fairness =
    view.kind === "bet"
      ? seedPair && {
          serverSeedHash: seedPair.serverSeedHash,
          clientSeed: seedPair.clientSeed,
          nonce: seedPair.nextNonce,
        }
      : view.game.fairness;
  // Colors the panel's top band: lost or won once the game is over.
  let result: "lost" | "won" | undefined;
  if (view.kind === "over") result = view.game.status === "lost" ? "lost" : "won";

  return (
    <div className="chicken-road">
      <BackLink to="/games/mini">Volver a minijuegos</BackLink>

      <PageHead
        title={
          <>
            Cruza la <span className="underline">Calle</span>
          </>
        }
        sticker="Hasta 3,66x"
      />

      <div className="cr-content">
        <section className="cr-road-area rise-in" aria-label="Carretera">
          <Road
            view={roadView}
            nextNonce={seedPair?.nextNonce ?? null}
            onStep={step}
            disabled={disabled}
          />
          <GameHistory games={history} />
        </section>

        <aside
          className="cr-panel rise-in"
          style={{ "--i": 1 } as CSSProperties}
          aria-label="Tu partida"
          aria-busy={disabled || undefined}
          data-view={view.kind}
          data-result={result}
        >
          {view.kind === "bet" && (
            <BetPanel amount={amount} onAmount={setAmount} onStart={start} disabled={disabled} />
          )}
          {view.kind === "playing" && (
            <PlayingPanel game={view.game} onStep={step} onCashOut={cashOut} disabled={disabled} />
          )}
          {view.kind === "over" && (
            <ResultPanel game={view.game} onPlayAgain={playAgain} disabled={disabled} />
          )}
          {message && (
            <p className="wallet-error" role="alert">
              {message}
            </p>
          )}
          <FairnessBlock fairness={fairness} />
        </aside>
      </div>
    </div>
  );
}
