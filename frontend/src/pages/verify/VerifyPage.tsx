import { CRASH_HISTORY_MAX_LIMIT, type RevealedSeedPairResponse } from "@casino/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { type ApiClient, ApiError, useApi } from "../../api";
import { findRevealedPair } from "../fairness/revealedPairs";
import { SeedPairPanel } from "../fairness/SeedPairPanel";
import { PageHead } from "../PageHead";
import {
  emptyFields,
  fieldsFromParams,
  GAME_LABELS,
  isPairGame,
  type ParsedVerification,
  parseFields,
  VERIFY_GAMES,
  type VerifyFields,
  type VerifyGame,
} from "./params";
import { type VerifyOutcome, VerifyResult } from "./VerifyResult";
import {
  verifyBlackjack,
  verifyChickenRoad,
  verifyCrash,
  verifyRace,
  verifyRoulette,
} from "./verification";
import "./verify.css";

/** Runs the verification in the browser: no API call, only the pure rules from `shared/`. */
async function runVerification(parsed: ParsedVerification): Promise<VerifyOutcome> {
  switch (parsed.game) {
    case "roulette":
      return { ...parsed, report: await verifyRoulette(parsed.input) };
    case "chicken-road":
      return { ...parsed, report: await verifyChickenRoad(parsed.input) };
    case "blackjack":
      return { ...parsed, report: await verifyBlackjack(parsed.input) };
    case "races":
      return { ...parsed, report: await verifyRace(parsed.input) };
    default:
      return { ...parsed, report: await verifyCrash(parsed.input) };
  }
}

/** A seed pair the browser saw revealed fills in the server seed of a bet drawn from it. */
function withRevealedSeed(fields: VerifyFields): VerifyFields {
  if (fields.serverSeed || !fields.pair) return fields;
  const revealed = findRevealedPair(fields.pair);
  return revealed ? { ...fields, serverSeed: revealed.serverSeed } : fields;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Asks the API for a resolved shared round: its revealed seed, published hash and result are
 * public once it has run. Returns the fields to verify it, or the Spanish reason it cannot.
 */
async function lookUpRound(
  api: ApiClient,
  fields: VerifyFields,
): Promise<{ fields: VerifyFields } | { error: string }> {
  const roundId = fields.round.trim().toLowerCase();
  if (!UUID.test(roundId)) return { error: "El id de la ronda no es válido." };
  try {
    if (fields.game === "races") {
      const round = await api.getRaceRound(roundId);
      if (!round.serverSeed || !round.result) {
        return {
          error: "La ronda todavía no termina: la semilla se revela cuando corre la carrera.",
        };
      }
      const order = round.result.order.join(",");
      return {
        fields: {
          ...fields,
          serverSeed: round.serverSeed,
          serverSeedHash: round.serverSeedHash,
          order,
        },
      };
    }
    const game = fields.game === "aviator" ? "aviator" : "dino-crash";
    const { rounds } = await api.listCrashHistory(game, { limit: CRASH_HISTORY_MAX_LIMIT });
    const round = rounds.find((r) => r.id === roundId);
    if (!round?.serverSeed || !round.result) {
      return {
        error: `No se encontró la ronda entre las últimas ${CRASH_HISTORY_MAX_LIMIT}. Pegue la semilla revelada y el hash de la ronda.`,
      };
    }
    return {
      fields: {
        ...fields,
        serverSeed: round.serverSeed,
        serverSeedHash: round.serverSeedHash,
        crash: String(round.result.crashHundredths),
      },
    };
  } catch (error) {
    if (error instanceof ApiError && error.code === "not_found") {
      return { error: "No existe una ronda con ese id." };
    }
    if (error instanceof ApiError && error.code === "network") {
      return { error: "No hay conexión con el servidor. Intente de nuevo." };
    }
    return { error: "No se pudo cargar la ronda. Intente de nuevo." };
  }
}

function Field({
  label,
  name,
  fields,
  onChange,
  hint,
  inputMode,
}: {
  label: string;
  name: keyof VerifyFields;
  fields: VerifyFields;
  onChange: (name: keyof VerifyFields, value: string) => void;
  hint?: string;
  inputMode?: "numeric";
}) {
  const id = `verify-${name}`;
  return (
    <div className="verify-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="wallet-input"
        type="text"
        autoComplete="off"
        spellCheck={false}
        inputMode={inputMode}
        value={fields[name]}
        onChange={(e) => onChange(name, e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="verify-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

/**
 * The provably fair verifier (README §5.3, #15). The player picks a game and pastes the data of a
 * bet or a round, or opens a "Verificar" link that brings it in the URL. The browser checks the
 * revealed seed against the published hash and recomputes the result with the shared rules.
 */
export function VerifyPage() {
  const api = useApi();
  const [searchParams] = useSearchParams();
  const [fields, setFields] = useState(() => withRevealedSeed(fieldsFromParams(searchParams)));
  const [errors, setErrors] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<VerifyOutcome | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const run = useRef(0);
  const game = fields.game as VerifyGame;

  async function verify(current: VerifyFields, quiet = false) {
    const ticket = ++run.current;
    const parsed = parseFields(current);
    if (!parsed.ok) {
      // Opening the page half filled in is not an error yet: the player has not asked.
      if (!quiet) setErrors(parsed.errors);
      setOutcome(null);
      return;
    }
    setErrors([]);
    const result = await runVerification(parsed.value);
    if (ticket === run.current) setOutcome(result);
  }

  async function findRound(current: VerifyFields) {
    setLookingUp(true);
    setOutcome(null);
    const found = await lookUpRound(api, current);
    setLookingUp(false);
    if ("error" in found) {
      setErrors([found.error]);
      return;
    }
    setFields(found.fields);
    await verify(found.fields);
  }

  // A link opens the page filled in: verify at once, or first fetch the round it names.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const initial = withRevealedSeed(fieldsFromParams(searchParams));
    const game = initial.game as VerifyGame;
    if (!isPairGame(game) && initial.round && !initial.serverSeed) void findRound(initial);
    else void verify(initial, true);
  });

  function change(name: keyof VerifyFields, value: string) {
    setFields((prev) =>
      name === "game" ? { ...emptyFields, game: value } : { ...prev, [name]: value },
    );
    setOutcome(null);
    setErrors([]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void verify(fields);
  }

  function fillRevealedSeed(revealed: RevealedSeedPairResponse) {
    if (!isPairGame(game) || revealed.id !== fields.pair || fields.serverSeed) return;
    const next = { ...fields, serverSeed: revealed.serverSeed };
    setFields(next);
    void verify(next);
  }

  const awaitingReveal = isPairGame(game) && fields.pair !== "" && fields.serverSeed === "";
  const fieldProps = { fields, onChange: change };

  return (
    <div className="verify">
      <PageHead
        title={<span className="underline">Verificador</span>}
        kind="Resultados verificables"
      />
      <p className="verify-intro">
        Compruebe en su propio navegador que un resultado fue justo. El servidor publicó el hash de
        su semilla antes de la apuesta; con la semilla revelada, esta página confirma ese hash y
        vuelve a calcular el resultado con las mismas reglas que usa el servidor, sin pedirle nada.
      </p>

      <form className="wallet-card verify-form" onSubmit={submit} noValidate>
        <div className="verify-field">
          <label htmlFor="verify-game">Juego</label>
          <select
            id="verify-game"
            className="wallet-input"
            value={game}
            onChange={(e) => change("game", e.target.value)}
          >
            {VERIFY_GAMES.map((id) => (
              <option key={id} value={id}>
                {GAME_LABELS[id]}
              </option>
            ))}
          </select>
        </div>

        {!isPairGame(game) && (
          <div className="verify-field">
            <label htmlFor="verify-round">Id de la ronda</label>
            <div className="wallet-row">
              <input
                id="verify-round"
                className="wallet-input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={fields.round}
                onChange={(e) => change("round", e.target.value)}
              />
              <button
                type="button"
                className="button button-secondary"
                disabled={lookingUp}
                onClick={() => void findRound(fields)}
              >
                {lookingUp ? "Buscando…" : "Buscar ronda"}
              </button>
            </div>
            <p className="verify-hint">
              La ronda terminada trae su semilla revelada. Compare su hash con el que vio antes de
              apostar.
            </p>
          </div>
        )}

        <Field label="Semilla del servidor (revelada)" name="serverSeed" {...fieldProps} />
        {awaitingReveal && (
          <p className="verify-hint verify-await">
            Esta apuesta usa su par de semillas activo o uno que este navegador no vio revelar. Si
            es el activo, rótelo en el panel de abajo y la semilla se completará sola; si ya lo
            rotó, pegue la semilla que se reveló entonces.
          </p>
        )}
        <Field label="Hash publicado" name="serverSeedHash" {...fieldProps} />

        {isPairGame(game) && (
          <>
            <Field label="Semilla del cliente" name="clientSeed" {...fieldProps} />
            <Field label="Nonce" name="nonce" inputMode="numeric" {...fieldProps} />
          </>
        )}
        {game === "roulette" && (
          <Field
            label="Número registrado (opcional)"
            name="number"
            inputMode="numeric"
            {...fieldProps}
          />
        )}
        {game === "chicken-road" && (
          <>
            <div className="verify-field">
              <label htmlFor="verify-status">Estado de la partida</label>
              <select
                id="verify-status"
                className="wallet-input"
                value={fields.status}
                onChange={(e) => change("status", e.target.value)}
              >
                <option value="">Elija uno</option>
                <option value="lost">Perdida</option>
                <option value="cashed_out">Retirada</option>
                <option value="completed">Llegó a la meta</option>
              </select>
            </div>
            <Field label="Carriles cruzados" name="lanes" inputMode="numeric" {...fieldProps} />
          </>
        )}
        {game === "blackjack" && (
          <>
            <Field
              label="Posición en el zapato"
              name="cardOffset"
              inputMode="numeric"
              hint="La carta del zapato con la que empezó la mano (cardOffset)."
              {...fieldProps}
            />
            <Field
              label="Acciones"
              name="actions"
              hint="En orden y separadas por comas: pedir, plantarse, doblar o separar."
              {...fieldProps}
            />
            {fields.shoe && <p className="verify-hint">Zapato: {fields.shoe}</p>}
          </>
        )}

        {errors.length > 0 && (
          <div className="wallet-error" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}
        <div className="wallet-row">
          <button type="submit" className="button">
            Verificar
          </button>
        </div>
      </form>

      <section
        className="wallet-card verify-output"
        aria-labelledby="verify-result-title"
        aria-live="polite"
      >
        <h2 id="verify-result-title">Resultado de la verificación</h2>
        {outcome ? (
          <VerifyResult outcome={outcome} />
        ) : (
          <p className="verify-hint">Complete los datos y pulse «Verificar».</p>
        )}
      </section>

      {isPairGame(game) && <SeedPairPanel onRotated={fillRevealedSeed} />}
      <p className="verify-hint">
        ¿Dónde están los datos? Cada juego los muestra en su bloque de equidad, con un enlace que
        abre esta página ya completa. Su par de semillas también está en la{" "}
        <Link to="/wallet">billetera</Link>.
      </p>
    </div>
  );
}
