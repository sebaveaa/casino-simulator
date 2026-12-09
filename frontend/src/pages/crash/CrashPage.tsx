import { type CrashGame, type CrashRound, crashPayout, parseAmount } from "@casino/shared";
import {
  type ComponentType,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";
import { ApiError, useApi } from "../../api";
import { newUuid } from "../../api/uuid";
import { useApplyBalance, useRefreshBalance } from "../../app/useBalance";
import { HowToPlay } from "../mini-games/HowToPlay";
import { MiniGameHeading } from "../mini-games/MiniGameHeading";
import "./crash.css";
import { keepsIdempotencyKey, RATE_LIMITED_MESSAGE } from "../betErrorMessage";
import { BetPanel } from "./BetPanel";
import { Countdown } from "./Countdown";
import { CrashFairness } from "./CrashFairness";
import { CrashHistory } from "./CrashHistory";
import { crashReducer, initialCrashState } from "./crashState";
import {
  creditsFromAmount,
  creditsFromMinor,
  formatMultiplier,
  limitsInCredits,
  stakeMinorFromCredits,
} from "./format";
import { Multiplier } from "./Multiplier";
import type { CrashStageProps } from "./stageTypes";
import { useLiveMultiplier } from "./useLiveMultiplier";

/** What differs between Guacharasaurio and Despegue; the engine and the flow are shared. */
export interface CrashGameConfig {
  game: CrashGame;
  title: string;
  /** The game's art for the heading badge: a square SVG with the class `mini-head-art`. */
  art: ReactNode;
  /** aria-label of the scene: "Pista" / "Cielo". */
  stageLabel: string;
  Stage: ComponentType<CrashStageProps>;
  /** Headline when the round crashes, e.g. `(x) => \`¡Impacto! ${x}\``. */
  impactText: (multiplier: string) => string;
  /** Headline when the round reaches the 20.00x cap. */
  capText: string;
}

const DEFAULT_STAKE = "10";

/** The shared-round flow, folded under "¿Cómo se juega?" in the side panel. */
const HOW_TO_STEPS = [
  "Elige el monto y pulsa Apostar antes del despegue.",
  "Cuando despegue, pulsa Retirar (o Enter / Espacio) para cobrar tu apuesta por el multiplicador.",
  "Si llega el impacto antes de que retires, pierdes la apuesta.",
] as const;

function betError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "insufficient_funds") return "Saldo insuficiente.";
    if (error.code === "conflict") return "Ya tienes una apuesta en esta ronda.";
    if (error.code === "invalid_request") return "La apuesta no es válida o la ronda ya cerró.";
    if (error.code === "network") return "No hay conexión con el servidor. Intenta de nuevo.";
    if (error.code === "unauthorized") return "Inicia sesión para continuar.";
    if (error.code === "too_many_requests") return RATE_LIMITED_MESSAGE;
  }
  return "Ocurrió un error inesperado. Intenta de nuevo.";
}

/**
 * A bar that drains until takeoff, from the round's own window. Decorative: the countdown next to it
 * carries the number. Mounted once per round, so the bar is measured once and then only animates.
 */
function TakeoffBar({
  opensAtMs,
  closesAtMs,
  now,
}: {
  opensAtMs: number;
  closesAtMs: number;
  now: () => number;
}) {
  const [style] = useState(() => {
    const total = Math.max(1, closesAtMs - opensAtMs);
    const left = Math.min(total, Math.max(0, closesAtMs - now()));
    return { "--left": String(left / total), "--time": `${left}ms` } as CSSProperties;
  });
  return (
    <span className="crash-window" aria-hidden="true">
      <span className="crash-window-fill" style={style} />
    </span>
  );
}

export function CrashPage({ config }: { config: CrashGameConfig }) {
  const { game, title, art, stageLabel, Stage, impactText, capText } = config;
  const api = useApi();
  const refreshBalance = useRefreshBalance();
  const applyBalance = useApplyBalance();

  const [state, dispatch] = useReducer(crashReducer, initialCrashState);
  const { round, myBet } = state;

  const serverOffset = useRef(0);
  const serverNow = useCallback(() => Date.now() + serverOffset.current, []);

  const [loadFailed, setLoadFailed] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [history, setHistory] = useState<CrashRound[]>([]);

  const [amountText, setAmountText] = useState(DEFAULT_STAKE);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  // One Idempotency-Key per distinct bet: a retry of the same round and stake reuses it.
  const pendingKey = useRef<{ signature: string; key: string } | null>(null);
  const alive = useRef(false);
  const loadedOnce = useRef(false);
  // Latest cash-out, so the keyboard shortcut always calls the current closure.
  const cashOutRef = useRef<() => void>(() => {});

  const loadHistory = useCallback(async () => {
    try {
      const response = await api.listCrashHistory(game);
      if (alive.current) setHistory(response.rounds);
    } catch {
      // The history is a nice-to-have; a failure leaves the last list untouched.
    }
  }, [api, game]);

  const sync = useCallback(async () => {
    try {
      const response = await api.getCurrentCrash(game);
      if (!alive.current) return;
      serverOffset.current = Date.parse(response.now) - Date.now();
      loadedOnce.current = true;
      setLoadFailed(false);
      dispatch({ type: "snapshot", response });
    } catch {
      if (alive.current && !loadedOnce.current) setLoadFailed(true);
    }
  }, [api, game]);

  useEffect(() => {
    alive.current = true;
    let active = true;
    let connected = false;
    void loadHistory();
    const stop = api.watchCrash(
      game,
      (event) => {
        if (active) dispatch({ type: "event", event });
      },
      (status) => {
        if (!active) return;
        if (status === "reconnecting") {
          setReconnecting(true);
          return;
        }
        connected = true;
        setReconnecting(false);
        void sync();
      },
    );
    if (!connected) void sync();
    return () => {
      active = false;
      alive.current = false;
      stop();
    };
  }, [api, game, sync, loadHistory]);

  useEffect(() => {
    if (state.syncRequest > 0) void sync();
  }, [state.syncRequest, sync]);

  // The balance and the history change at settlement; refresh them once per observed settlement.
  const roundId = round?.id ?? null;
  const status = round?.status ?? null;
  const seen = useRef<{ id: string; status: string } | null>(null);
  useEffect(() => {
    if (roundId === null || status === null) return;
    const previous = seen.current;
    seen.current = { id: roundId, status };
    if (status === "settled" && previous?.id === roundId && previous.status !== "settled") {
      void refreshBalance();
      void loadHistory();
    }
  }, [roundId, status, refreshBalance, loadHistory]);

  // A new round clears the form error (the stake is kept for convenience).
  const [formRoundId, setFormRoundId] = useState<string | null>(null);
  if (roundId !== formRoundId) {
    setFormRoundId(roundId);
    setFieldError(null);
    setError(null);
  }

  const result = round?.result ?? null;
  const frozenHundredths = result?.crashHundredths ?? null;
  const flying = status === "closed";
  const hundredths = useLiveMultiplier({
    startedAtMs: state.startedAtMs,
    now: serverNow,
    frozenHundredths,
    flying,
  });

  const limits = state.limits;
  const bettingOpen =
    status === "open" &&
    round !== null &&
    limits !== null &&
    serverNow() < Date.parse(round.closesAt);
  const canCashOut = status === "closed" && myBet?.status === "pending";
  // The round left the betting window (flying or finished), regardless of whether we bet.
  const airborne = round !== null && status !== null && status !== "open";

  let phase: CrashStageProps["phase"] = "waiting";
  if (status === "closed") phase = "flying";
  else if ((status === "resolved" || status === "settled") && result) {
    phase = result.outcome === "cap" ? "cap" : "impact";
  }
  const tone =
    phase === "flying"
      ? "flying"
      : phase === "impact"
        ? "impact"
        : phase === "cap"
          ? "cap"
          : "idle";

  async function placeBet(event: FormEvent) {
    event.preventDefault();
    if (busy.current || !round || !bettingOpen || myBet) return;
    const stake = stakeMinorFromCredits(amountText);
    const bounds = limits ? limitsInCredits(limits) : null;
    if (stake === null || !bounds) {
      setError(null);
      setFieldError(
        bounds
          ? `Ingresa un número entero de créditos entre ${bounds.min} y ${bounds.max}.`
          : "Aún no se conocen los límites de la apuesta.",
      );
      return;
    }
    setFieldError(null);
    setError(null);

    const request = { roundId: round.id, stake };
    const signature = JSON.stringify(request);
    if (pendingKey.current?.signature !== signature) {
      pendingKey.current = { signature, key: newUuid() };
    }
    const { key } = pendingKey.current;

    busy.current = true;
    setSubmitting(true);
    try {
      const response = await api.placeCrashBet(game, request, key);
      pendingKey.current = null;
      if (!alive.current) return;
      applyBalance(response.balance);
      dispatch({
        type: "bet",
        roundId: response.roundId,
        bet: {
          betId: response.betId,
          stake: response.stake,
          status: "pending",
          cashoutHundredths: null,
          payout: null,
        },
      });
    } catch (caught) {
      if (!keepsIdempotencyKey(caught)) pendingKey.current = null;
      if (!alive.current) return;
      setError(betError(caught));
      if (caught instanceof ApiError && caught.code === "conflict") void sync();
    } finally {
      busy.current = false;
      if (alive.current) setSubmitting(false);
    }
  }

  async function cashOut() {
    if (busy.current || !myBet || myBet.status !== "pending") return;
    busy.current = true;
    setSubmitting(true);
    try {
      const response = await api.cashOutCrash(game, myBet.betId);
      if (!alive.current) return;
      applyBalance(response.balance);
      dispatch({
        type: "cashout",
        betId: response.betId,
        cashoutHundredths: response.cashoutHundredths,
        payout: response.payout,
      });
    } catch (caught) {
      if (!alive.current) return;
      setError(
        caught instanceof ApiError && caught.code === "invalid_request"
          ? "No se pudo retirar: la ronda ya cayó."
          : betError(caught),
      );
      void sync();
    } finally {
      busy.current = false;
      if (alive.current) setSubmitting(false);
    }
  }

  // Keep the ref pointing at the current cash-out closure.
  useEffect(() => {
    cashOutRef.current = () => void cashOut();
  });

  // Enter or Space cash out, but only while flying with a pending bet, never from a form field, and
  // never twice from a held key (event.repeat); `cashOut` itself blocks re-entry while in flight.
  useEffect(() => {
    if (!canCashOut) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key !== "Enter" && event.key !== " " && event.code !== "Space") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      cashOutRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canCashOut]);

  const livePayout =
    myBet && myBet.status === "pending"
      ? creditsFromMinor(crashPayout(parseAmount(myBet.stake), hundredths))
      : null;

  let phaseMessage: string | null = null;
  if (!state.loaded) phaseMessage = loadFailed ? "No se pudo cargar el juego." : "Cargando…";
  else if (!round) phaseMessage = "Esperando la siguiente ronda…";
  else if (phase === "waiting") phaseMessage = "Apuestas abiertas.";
  else if (phase === "flying") phaseMessage = "¡En vuelo!";

  const outcomeMessage =
    phase === "impact" && result
      ? impactText(formatMultiplier(result.crashHundredths))
      : phase === "cap"
        ? capText
        : null;

  // The round's state for this player, in a slot of fixed height under the main button.
  let slot: ReactNode = null;
  if (myBet?.status === "settled" && myBet.cashoutHundredths !== null) {
    slot = (
      <div className="crash-result crash-result-win">
        <span className="crash-sticker-win">¡Retiraste!</span>
        <p>
          Ganaste {myBet.payout ? creditsFromAmount(myBet.payout) : "0"} créditos con{" "}
          {formatMultiplier(myBet.cashoutHundredths)}.
        </p>
      </div>
    );
  } else if (myBet?.status === "settled") {
    slot = (
      <div className="crash-result crash-result-loss">
        <span className="crash-sticker-loss">¡Te alcanzó!</span>
        <p>
          Perdiste tu apuesta de {creditsFromAmount(myBet.stake)} créditos
          {result ? ` en ${formatMultiplier(result.crashHundredths)}` : ""}.
        </p>
      </div>
    );
  } else if (canCashOut && myBet) {
    slot = (
      <div className="crash-slot-box crash-live-bet">
        <p className="crash-panel-msg">
          En juego: {creditsFromAmount(myBet.stake)} créditos. Retira antes del impacto.
        </p>
        <p className="crash-cashout-hint">o pulsa Enter / Espacio</p>
      </div>
    );
  } else if (myBet && status === "open" && round) {
    slot = (
      <div className="crash-slot-box">
        <p className="crash-bet-summary">
          Apuesta lista: {creditsFromAmount(myBet.stake)} créditos ·{" "}
          <span className="crash-nowrap">
            despega en{" "}
            <Countdown key={round.id} deadlineMs={Date.parse(round.closesAt)} now={serverNow} /> s
          </span>
        </p>
        <TakeoffBar
          key={round.id}
          opensAtMs={Date.parse(round.opensAt)}
          closesAtMs={Date.parse(round.closesAt)}
          now={serverNow}
        />
      </div>
    );
  } else if (bettingOpen && round) {
    slot = (
      <div className="crash-slot-box">
        <p className="crash-panel-msg">
          Apuestas abiertas ·{" "}
          <span className="crash-nowrap">
            despega en{" "}
            <Countdown key={round.id} deadlineMs={Date.parse(round.closesAt)} now={serverNow} /> s
          </span>
        </p>
        <TakeoffBar
          key={round.id}
          opensAtMs={Date.parse(round.opensAt)}
          closesAtMs={Date.parse(round.closesAt)}
          now={serverNow}
        />
      </div>
    );
  } else if (airborne && !myBet) {
    slot = <p className="crash-wait-box">Esta ronda ya despegó. Espera la próxima para apostar.</p>;
  } else if (myBet) {
    slot = <p className="crash-wait-box">Calculando el resultado…</p>;
  } else if (status === "open") {
    slot = <p className="crash-wait-box">Apuestas cerradas: despega en un instante.</p>;
  } else {
    slot = <p className="crash-wait-box">Esperando la siguiente ronda…</p>;
  }

  // The main button sits where Apostar always is: Retirar while the round flies with a bet.
  const locked = !bettingOpen || myBet !== null;
  let submitLabel = "Apuestas cerradas";
  if (!state.loaded) submitLabel = "Cargando…";
  else if (submitting && !myBet) submitLabel = "Apostando…";
  else if (bettingOpen && !myBet) submitLabel = `Apostar · ${amountText || "0"} créditos`;
  else if (myBet && status === "open") submitLabel = "Esperando el despegue";
  const action =
    canCashOut && livePayout ? (
      <button
        type="button"
        className="button button-large crash-cashout"
        onClick={cashOut}
        disabled={submitting}
      >
        Retirar {livePayout} créditos
      </button>
    ) : (
      <button
        type="submit"
        className="button button-large crash-bet-submit"
        disabled={locked || submitting}
      >
        {submitLabel}
      </button>
    );

  return (
    <div className="crash">
      <Link to="/games/mini" className="back-link">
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
        Minijuegos
      </Link>

      <MiniGameHeading title={title} art={art}>
        <span className="crash-pill-live">
          <span className="crash-live-dot" aria-hidden="true" />
          Crash · en vivo
        </span>
        <span className="crash-sticker amount">Hasta 20,00x</span>
        <p className="crash-connection" role="status">
          {reconnecting ? "Reconectando…" : ""}
        </p>
      </MiniGameHeading>

      <div className="crash-main">
        <section className="crash-stage" aria-label={stageLabel} data-phase={phase}>
          {/* The phase and the outcome on the left, the multiplier on the right, above the scene. */}
          <div className="crash-stage-top">
            <div className="crash-status" role="status" aria-live="polite">
              {phaseMessage && <p className="crash-phase">{phaseMessage}</p>}
              {outcomeMessage && <p className="crash-outcome">{outcomeMessage}</p>}
            </div>
            <Multiplier hundredths={hundredths} tone={tone} />
          </div>
          <Stage phase={phase} hundredths={hundredths} />
          {!state.loaded && loadFailed && (
            <button type="button" className="button button-secondary" onClick={() => void sync()}>
              Reintentar
            </button>
          )}
        </section>

        <aside className="crash-side" aria-label="Tu apuesta" data-phase={phase}>
          <BetPanel
            amountText={amountText}
            submitting={submitting}
            locked={locked}
            fieldError={fieldError}
            error={bettingOpen ? error : null}
            action={action}
            status={
              <>
                {slot}
                {error && !bettingOpen && (
                  <p className="crash-error" role="alert">
                    {error}
                  </p>
                )}
              </>
            }
            onAmountChange={(text) => {
              setAmountText(text);
              setFieldError(null);
            }}
            onSubmit={placeBet}
          />

          <HowToPlay steps={HOW_TO_STEPS} />

          {round && <CrashFairness game={game} round={round} />}
        </aside>

        {/* Under the stage on a desktop, under the panel on a phone (see `.crash-main`). */}
        <CrashHistory rounds={history} />
      </div>
    </div>
  );
}
