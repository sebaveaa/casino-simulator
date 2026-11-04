import type { CSSProperties } from "react";
import { Link } from "react-router";
import { MiniGameArt, type MiniGameId } from "./mini-games/MiniGameArt";

/** Background of a card's illustration panel; each maps to a `.tone-*` class. */
type PanelTone = "sun" | "tomato" | "ink";

export interface MiniGameEntry {
  id: MiniGameId;
  title: string;
  /** Pill above the title: how the game is played. */
  kind: string;
  description: string;
  /** Highest multiplier, as shown in the card's footer. */
  max: string;
  tone: PanelTone;
  /** Shared live rounds: the kind pill gets a pulsing dot. */
  live?: boolean;
  /** Route of the game; absent while it is not playable. */
  path?: string;
}

/** Mini games listed on the hub, in the order the cards appear. */
export const miniGames: MiniGameEntry[] = [
  {
    id: "chicken-road",
    title: "Cruza la Calle",
    kind: "Por pasos · individual",
    description:
      "Avanza carril por carril. Cada paso sube el premio; si te atropellan, lo pierdes.",
    max: "Hasta 3,66x",
    tone: "sun",
    path: "/games/mini/chicken-road",
  },
  {
    id: "dino-crash",
    title: "Guacharasaurio",
    kind: "Crash · en vivo",
    description:
      "El multiplicador sube mientras el Guacharasaurio corre. Retírate antes de que caiga el meteorito.",
    max: "Hasta 20,00x",
    tone: "tomato",
    live: true,
    path: "/games/mini/dino-crash",
  },
  {
    id: "aviator",
    title: "Despegue",
    kind: "Crash · en vivo",
    description: "El avión sube y tu premio también. Cobra antes de que se pierda entre las nubes.",
    max: "Hasta 20,00x",
    tone: "ink",
    live: true,
    path: "/games/mini/aviator",
  },
];

/**
 * One mini game: illustrated panel, then kind, title, description, top multiplier and action. On a
 * playable card the ¡Jugar! link stretches over the whole card, so any part of it opens the game.
 */
export function MiniGameCard({ game }: { game: MiniGameEntry }) {
  const playable = game.path !== undefined;
  return (
    <article className={playable ? "mini-card is-playable" : "mini-card"}>
      <div className={`mini-panel tone-${game.tone}`}>
        <MiniGameArt id={game.id} />
        {!playable && (
          <span className="mini-panel-soon" aria-hidden="true">
            ¡Pronto!
          </span>
        )}
      </div>
      <div className="mini-body">
        <span className="mini-kind">
          {game.live && <span className="mini-kind-dot" aria-hidden="true" />}
          {game.kind}
        </span>
        <h2 className="mini-title">{game.title}</h2>
        <p className="mini-text">{game.description}</p>
        <div className="mini-foot">
          <span className="mini-max">{game.max}</span>
          {game.path ? (
            <Link
              to={game.path}
              className="button button-large mini-play"
              aria-label={`¡Jugar! ${game.title}`}
            >
              ¡Jugar!
              <svg
                className="mini-play-arrow"
                width="18"
                height="18"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 8h9M8 3l5 5-5 5" />
              </svg>
            </Link>
          ) : (
            <span className="mini-soon">Muy pronto</span>
          )}
        </div>
      </div>
    </article>
  );
}

/** Mini games hub: back link, header and one card per mini game. */
export function MiniGamesPage() {
  return (
    <div className="mini-games">
      <Link to="/" className="back-link">
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M10 3L5 8l5 5" />
        </svg>
        Volver al inicio
      </Link>

      <section className="hero">
        <span className="hero-sticker">3 retos · una sola billetera</span>
        <h1>
          <span className="underline">Minijuegos</span>
        </h1>
        <p className="hero-text">
          Apuesta, mira cómo sube tu premio y retírate a tiempo. Cada resultado lo decide el
          servidor y puedes verificarlo.
        </p>
      </section>

      <ul className="mini-list" aria-label="Minijuegos">
        {miniGames.map((game, index) => (
          <li key={game.id} style={{ "--i": index } as CSSProperties}>
            <MiniGameCard game={game} />
          </li>
        ))}
      </ul>
    </div>
  );
}
