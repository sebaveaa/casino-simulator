import { isStaff } from "@casino/shared";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { BALANCE_LOADING, useBalance } from "../app/useBalance";
import { useSession } from "../session";
import { useDemoLogin } from "../session/useDemoLogin";
import { GameArt, type GameArtId } from "./GameIcons";

/** Circle color of a game button; each maps to a `.tone-*` class. */
type Tone = "tomato" | "sun" | "chalk" | "ink";

interface GameEntry {
  id: GameArtId;
  title: string;
  /** Short payout/scope value revealed on the rolling under-chip. */
  chipValue: string;
  /** Two-word hook revealed on the rolling under-chip. */
  hook: string;
  /** Shows a pulsing live dot next to the hook. */
  live?: boolean;
  tone: Tone;
  /** Route of the game; absent while it is not playable. */
  path?: string;
  /** Shows the "Nuevo" tag on the circle. */
  isNew?: boolean;
}

/** Games shown in the lobby. */
export const games: GameEntry[] = [
  {
    id: "roulette",
    title: "Ruleta",
    chipValue: "x36",
    hook: "Al instante",
    tone: "tomato",
    path: "/games/roulette",
  },
  {
    id: "races",
    title: "Carreras de animales",
    chipValue: "4,5x",
    hook: "En vivo",
    live: true,
    tone: "sun",
    path: "/games/races",
  },
  {
    id: "mini-games",
    title: "Minijuegos",
    chipValue: "20x",
    hook: "3 retos",
    tone: "chalk",
    path: "/games/mini",
    isNew: true,
  },
  {
    id: "blackjack",
    title: "Blackjack",
    chipValue: "3:2",
    hook: "Al 21",
    tone: "ink",
    path: "/games/blackjack",
  },
];

const roulette = games.find((game) => game.id === "roulette");

function GameBody({ game, live }: { game: GameEntry; live: boolean }) {
  return (
    <>
      <span className="game-stack">
        <span className={`game-under-chip tone-${game.tone}`}>
          <span className="game-under-core">
            <span className="game-under-label">
              <strong className="game-under-value amount">{game.chipValue}</strong>
              <span className="game-under-hook">
                {game.live && <span className="game-live-dot" aria-hidden="true" />}
                {game.hook}
              </span>
            </span>
          </span>
        </span>
        <span className="game-top-chip">
          <span className={`game-circle tone-${game.tone}`}>
            <span className="game-art">
              <GameArt id={game.id} />
            </span>
            <span className={live ? "sticker sticker-play" : "sticker sticker-soon"}>
              {live ? "¡Jugar!" : "¡Pronto!"}
            </span>
            {game.isNew && <span className="game-new">Nuevo</span>}
          </span>
        </span>
      </span>
      <h2 className="game-title game-stack-title">{game.title}</h2>
    </>
  );
}

/** Lobby: hero, stacked rolling casino-chip buttons, today's pick and engineering pillars. */
export function LobbyPage() {
  const balance = useBalance();
  const session = useSession();
  const demo = useDemoLogin();
  const ledgerPath = session && isStaff(session.user.role) ? "/admin" : "/wallet";

  return (
    <div className="lobby">
      <section className="hero">
        <span className="hero-sticker">Créditos ficticios · cero dinero real</span>
        <h1>
          ¿A qué jugamos <span className="underline">hoy?</span>
        </h1>
        <p className="hero-text">
          Aquí todo se juega con créditos ficticios. Elige un juego para empezar.
        </p>
      </section>

      <ul className="game-list" aria-label="Juegos">
        {games.map((game, index) => (
          <li
            key={game.id}
            className="game-item game-stack-item"
            style={{ "--i": index } as CSSProperties}
          >
            {game.path ? (
              <Link to={game.path} className="game-link game-stack-link">
                <GameBody game={game} live />
              </Link>
            ) : (
              <GameBody game={game} live={false} />
            )}
          </li>
        ))}
      </ul>

      <section className="pick" aria-labelledby="pick-title">
        <div className="pick-main">
          <span className="pick-sticker">Destacado del día</span>
          <h2 id="pick-title">Gira la ruleta</h2>
          <p>
            Elige un número, color o docena. El servidor decide cada tirada y puedes verificar el
            resultado en tu navegador con el mismo código.
          </p>
          <div className="pick-actions">
            {roulette?.path && (
              <Link to={roulette.path} className="button button-large">
                Jugar a la ruleta
              </Link>
            )}
            <Link to="/verify" className="button button-secondary button-large">
              Abrir verificador
            </Link>
          </div>
        </div>
        <div className="pick-side">
          <div className="credits-bubble">
            <span className="pick-wheel" aria-hidden="true">
              <span className="pick-wheel-turn">
                <GameArt id="roulette" />
              </span>
            </span>
            {session ? (
              <>
                <span className="credits-label">Tus créditos</span>
                <span
                  className="credits-amount amount"
                  data-loading={balance === BALANCE_LOADING || undefined}
                >
                  {balance}
                </span>
                <Link to="/wallet" className="wallet-link">
                  Abrir billetera
                </Link>
              </>
            ) : (
              <>
                <span className="credits-label">Empieza con</span>
                <span className="credits-amount amount">1.000</span>
                <span className="credits-sublabel">créditos ficticios</span>
                {demo.isDemo && (
                  <button
                    type="button"
                    className="button demo-cta"
                    disabled={demo.pending}
                    onClick={() => void demo.enterDemo()}
                  >
                    {demo.pending ? "Entrando…" : "Probar demo al instante"}
                  </button>
                )}
                {demo.error && (
                  <p className="wallet-error" role="alert">
                    {demo.error}
                  </p>
                )}
                <Link to="/register" className="wallet-link">
                  Crear cuenta gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="pillars" aria-labelledby="pillars-title">
        <div className="pillars-head">
          <span className="pick-sticker">Bajo el capó</span>
          <h2 id="pillars-title">Arquitectura verificable</h2>
        </div>
        <div className="pillars-grid">
          <Link to="/verify" className="pillar-card">
            <span className="pillar-tag">HMAC-SHA256</span>
            <h3>Provably Fair</h3>
            <p>
              Las reglas puras viven en <code>@casino/shared</code>. Comprueba cualquier tirada o
              ronda directamente en tu navegador.
            </p>
            <span className="pillar-cta">Abrir verificador →</span>
          </Link>
          <Link to={ledgerPath} className="pillar-card">
            <span className="pillar-tag">PostgreSQL ACID</span>
            <h3>Ledger de doble entrada</h3>
            <p>
              Asientos inmutables que suman cero, bloqueo de saldo por fila e idempotencia en cada
              apuesta.
            </p>
            <span className="pillar-cta">
              {session && isStaff(session.user.role) ? "Ver operaciones →" : "Ver billetera →"}
            </span>
          </Link>
          <Link to="/games/races" className="pillar-card">
            <span className="pillar-tag">SSE + Redis</span>
            <h3>Rondas en tiempo real</h3>
            <p>
              Un worker dedicado abre, resuelve y liquida carreras y rondas Crash por eventos
              publicados en Redis.
            </p>
            <span className="pillar-cta">Ir a Carreras →</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
