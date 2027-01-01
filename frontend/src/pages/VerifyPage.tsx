import {
  chickenRoad,
  computeOutcome,
  computeRoundOutcome,
  crashResultFromOutcome,
  createRng,
  describeCard,
  hashServerSeed,
  pocketColor,
  resolveRace,
  roulette,
  shuffleShoe,
} from "@casino/shared";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ApiError, useApi } from "../api";
import { useSession } from "../session";
import { BackLink, PageHead } from "./PageHead";
import { animals } from "./races/animals";
import { lookupRevealedSeed, rememberRevealedSeed } from "./revealedSeeds";
import type { VerifiableGame } from "./verifyUrl";

const GAME_OPTIONS: { id: VerifiableGame; label: string; shared: boolean }[] = [
  { id: "roulette", label: "Ruleta", shared: false },
  { id: "races", label: "Carreras", shared: true },
  { id: "chicken-road", label: "Cruza la Calle", shared: false },
  { id: "crash", label: "Crash (Guacharasaurio / Despegue)", shared: true },
  { id: "blackjack", label: "Blackjack", shared: false },
];

const SUIT_SYMBOLS: Record<string, string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

const COLOR_LABELS: Record<string, string> = {
  red: "Rojo",
  black: "Negro",
  green: "Verde",
};

const SAMPLES: Record<
  VerifiableGame,
  { serverSeed: string; clientSeed: string; nonce: string; roundId: string; cardOffset: string }
> = {
  roulette: {
    serverSeed: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    clientSeed: "casino-cloud-demo",
    nonce: "0",
    roundId: "",
    cardOffset: "0",
  },
  races: {
    serverSeed: "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
    clientSeed: "",
    nonce: "0",
    roundId: "20000000-0000-4000-8000-000000000004",
    cardOffset: "0",
  },
  "chicken-road": {
    serverSeed: "ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d",
    clientSeed: "casino-cloud-demo",
    nonce: "1",
    roundId: "",
    cardOffset: "0",
  },
  crash: {
    serverSeed: "e7f6c011776e8db7cd330b54174fd76f7d0216b612387a5ffcfb81e6f0919683",
    clientSeed: "",
    nonce: "0",
    roundId: "20000000-0000-4000-8000-000000000002",
    cardOffset: "0",
  },
  blackjack: {
    serverSeed: "7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451",
    clientSeed: "casino-cloud-demo",
    nonce: "0",
    roundId: "",
    cardOffset: "0",
  },
};

function parseGame(raw: string | null): VerifiableGame {
  if (
    raw === "roulette" ||
    raw === "races" ||
    raw === "chicken-road" ||
    raw === "crash" ||
    raw === "blackjack"
  ) {
    return raw;
  }
  return "roulette";
}

interface VerificationOutput {
  outcome: string;
  computedHash: string;
  hashMatches: boolean | null;
  summary: string;
  details: string[];
  cards?: { label: string; red: boolean }[];
}

function formatMultiplier(hundredths: number): string {
  return `${(hundredths / 100).toFixed(2).replace(".", ",")}x`;
}

/** Interactive browser verifier executing the exact pure functions from `@casino/shared`. */
export function VerifyPage() {
  const api = useApi();
  const session = useSession();
  const [params] = useSearchParams();
  const initialGame = parseGame(params.get("game"));
  const initialHash = params.get("serverSeedHash") ?? "";
  const initialSeed = params.get("serverSeed") || lookupRevealedSeed(initialHash) || "";

  const [game, setGame] = useState<VerifiableGame>(initialGame);
  const [serverSeed, setServerSeed] = useState(initialSeed);
  const [serverSeedHash, setServerSeedHash] = useState(initialHash);
  const [clientSeed, setClientSeed] = useState(params.get("clientSeed") ?? "");
  const [nonceText, setNonceText] = useState(params.get("nonce") ?? "0");
  const [roundId, setRoundId] = useState(params.get("roundId") ?? "");
  const [cardOffsetText, setCardOffsetText] = useState(params.get("cardOffset") ?? "0");
  const [error, setError] = useState<string | null>(null);
  const [rotateNote, setRotateNote] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [output, setOutput] = useState<VerificationOutput | null>(null);
  const [pending, setPending] = useState(false);

  const isShared = GAME_OPTIONS.find((opt) => opt.id === game)?.shared ?? false;

  const verify = useCallback(
    async (input: {
      game: VerifiableGame;
      serverSeed: string;
      serverSeedHash: string;
      clientSeed: string;
      nonceText: string;
      roundId: string;
      cardOffsetText: string;
    }) => {
      const seed = input.serverSeed.trim();
      const expectedHash = input.serverSeedHash.trim().toLowerCase();
      if (!seed) {
        setError("Ingresa el server seed revelado para calcular el resultado.");
        setOutput(null);
        return;
      }
      const sharedRound = input.game === "races" || input.game === "crash";
      const nonce = Number(input.nonceText);
      const cardOffset = Number(input.cardOffsetText);
      if (!sharedRound && (!Number.isSafeInteger(nonce) || nonce < 0)) {
        setError("El nonce debe ser un número entero mayor o igual que 0.");
        setOutput(null);
        return;
      }
      if (sharedRound && !input.roundId.trim()) {
        setError("Ingresa el ID de la ronda para verificar este juego.");
        setOutput(null);
        return;
      }
      if (!sharedRound && !input.clientSeed.trim()) {
        setError("Ingresa el client seed para verificar este juego.");
        setOutput(null);
        return;
      }
      if (
        input.game === "blackjack" &&
        (!Number.isInteger(cardOffset) || cardOffset < 0 || cardOffset >= 312)
      ) {
        setError("El desplazamiento de carta debe ser un entero entre 0 y 311.");
        setOutput(null);
        return;
      }

      setError(null);
      setPending(true);
      try {
        const computedHash = await hashServerSeed(seed);
        const hashMatches = expectedHash ? computedHash === expectedHash : null;
        const outcome = sharedRound
          ? await computeRoundOutcome(seed, input.roundId.trim())
          : await computeOutcome({
              serverSeed: seed,
              clientSeed: input.clientSeed.trim(),
              nonce,
            });
        const rng = createRng(outcome);

        if (input.game === "roulette") {
          const result = roulette.resolve(
            { stake: 100n, selection: { type: "color", color: "red" } },
            rng,
          );
          const color = COLOR_LABELS[pocketColor(result.number)] ?? "";
          setOutput({
            outcome,
            computedHash,
            hashMatches,
            summary: `Número ganador: ${result.number} (${color})`,
            details: [`Fórmula: HMAC-SHA256(server_seed, "${input.clientSeed.trim()}:${nonce}")`],
          });
        } else if (input.game === "races") {
          const result = resolveRace(rng);
          const podium = result.order.map((id, pos) => {
            const animal = animals.find((a) => a.id === id);
            return `${pos + 1}.º ${animal ? `${animal.emoji} ${animal.name}` : `Animal ${id}`}`;
          });
          setOutput({
            outcome,
            computedHash,
            hashMatches,
            summary: `Ganador: ${podium[0]}`,
            details: podium,
          });
        } else if (input.game === "chicken-road") {
          const result = chickenRoad.resolve({ stake: 1000n, cashOutAt: 6 }, rng);
          setOutput({
            outcome,
            computedHash,
            hashMatches,
            summary:
              result.hitLane === null
                ? "Sin choque: camino despejado hasta la meta"
                : `Choque en el carril ${result.hitLane}`,
            details: ["Probabilidad de sobrevivir cada carril: 80% (rng.int(100) < 80)."],
          });
        } else if (input.game === "crash") {
          const result = crashResultFromOutcome(outcome);
          setOutput({
            outcome,
            computedHash,
            hashMatches,
            summary:
              result.outcome === "cap"
                ? `Tope alcanzado: ${formatMultiplier(result.crashHundredths)}`
                : `Punto de impacto: ${formatMultiplier(result.crashHundredths)}`,
            details: [`Ronda: ${input.roundId.trim()}`, "Rango: 1,00x hasta el tope de 20,00x."],
          });
        } else {
          const shoe = shuffleShoe(rng);
          const slice = shoe.slice(cardOffset, cardOffset + 10);
          const cards = slice.map((card) => {
            const desc = describeCard(card);
            return {
              label: `${desc.rank}${SUIT_SYMBOLS[desc.suit] ?? ""}`,
              red: desc.suit === "hearts" || desc.suit === "diamonds",
            };
          });
          setOutput({
            outcome,
            computedHash,
            hashMatches,
            summary: `Primeras ${cards.length} cartas desde la posición ${cardOffset}`,
            details: ["Zapato de 6 barajas (312 cartas). Carta de corte fija en la posición 234."],
            cards,
          });
        }
      } catch {
        setError("No se pudo verificar con esos datos. Revisa el formato e intenta de nuevo.");
        setOutput(null);
      } finally {
        setPending(false);
      }
    },
    [],
  );

  // Auto-run verification once when arriving with a revealed or cached server seed.
  useEffect(() => {
    if (!initialSeed) return;
    void verify({
      game: initialGame,
      serverSeed: initialSeed,
      serverSeedHash: initialHash,
      clientSeed: params.get("clientSeed") ?? "",
      nonceText: params.get("nonce") ?? "0",
      roundId: params.get("roundId") ?? "",
      cardOffsetText: params.get("cardOffset") ?? "0",
    });
  }, [initialSeed, initialGame, initialHash, params, verify]);

  async function rotateAndVerify() {
    if (rotating) return;
    setError(null);
    setRotateNote(null);
    setRotating(true);
    try {
      const { revealed } = await api.rotateSeedPair();
      rememberRevealedSeed(revealed.serverSeedHash, revealed.serverSeed);
      const expected = serverSeedHash.trim().toLowerCase();
      if (!expected || revealed.serverSeedHash.toLowerCase() === expected) {
        setServerSeed(revealed.serverSeed);
        if (!expected) setServerSeedHash(revealed.serverSeedHash);
        await verify({
          game,
          serverSeed: revealed.serverSeed,
          serverSeedHash: expected || revealed.serverSeedHash,
          clientSeed,
          nonceText,
          roundId,
          cardOffsetText,
        });
      } else {
        setRotateNote(
          "Tu apuesta pertenece a un par de semillas anterior que ya fue rotado; pega su server seed revelado para comprobarla.",
        );
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "conflict") {
        setError(
          "Termina tu partida en curso (Blackjack o Cruza la Calle) antes de rotar la semilla.",
        );
      } else if (caught instanceof ApiError && caught.code === "unauthorized") {
        setError("Inicia sesión para rotar tu par de semillas.");
      } else {
        setError("No se pudo rotar el par de semillas. Intenta de nuevo.");
      }
    } finally {
      setRotating(false);
    }
  }

  async function loadSample() {
    const sample = SAMPLES[game];
    const hash = await hashServerSeed(sample.serverSeed);
    setServerSeed(sample.serverSeed);
    setServerSeedHash(hash);
    setClientSeed(sample.clientSeed);
    setNonceText(sample.nonce);
    setRoundId(sample.roundId);
    setCardOffsetText(sample.cardOffset);
    setError(null);
    setRotateNote(null);
    await verify({
      game,
      serverSeed: sample.serverSeed,
      serverSeedHash: hash,
      clientSeed: sample.clientSeed,
      nonceText: sample.nonce,
      roundId: sample.roundId,
      cardOffsetText: sample.cardOffset,
    });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void verify({
      game,
      serverSeed,
      serverSeedHash,
      clientSeed,
      nonceText,
      roundId,
      cardOffsetText,
    });
  }

  const awaitingIndividualReveal =
    !isShared && Boolean(serverSeedHash.trim()) && !serverSeed.trim();
  const awaitingRoundReveal =
    isShared && Boolean(roundId.trim()) && Boolean(serverSeedHash.trim()) && !serverSeed.trim();

  return (
    <div className="verify">
      <BackLink to="/">Volver al inicio</BackLink>

      <PageHead
        title={
          <>
            Verificador <span className="underline">justo</span>
          </>
        }
        kind="HMAC-SHA256 · @casino/shared"
        sticker="100% en tu navegador"
      />

      <p className="verify-lead">
        Comprueba que el servidor no alteró el resultado. Esta pantalla ejecuta las mismas funciones
        puras de <code>@casino/shared</code> directamente en tu navegador, sin enviar datos a ningún
        servidor.
      </p>

      <div className="verify-grid">
        <form className="wallet-card verify-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="verify-games">
            <legend>Juego</legend>
            <div className="verify-tabs">
              {GAME_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={game === option.id ? "verify-tab is-active" : "verify-tab"}
                  aria-pressed={game === option.id}
                  onClick={() => {
                    setGame(option.id);
                    setOutput(null);
                    setError(null);
                    setRotateNote(null);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>

          {awaitingIndividualReveal && (
            <div className="verify-callout">
              <p>
                Por seguridad, el servidor mantiene secreto el <strong>server seed</strong> mientras
                el par esté activo. Rótalo para revelarlo y verificar esta apuesta automáticamente.
              </p>
              {session && (
                <button
                  type="button"
                  className="button"
                  disabled={rotating || pending}
                  onClick={() => void rotateAndVerify()}
                >
                  {rotating ? "Rotando…" : "Rotar semilla y verificar automáticamente"}
                </button>
              )}
              {rotateNote && <p>{rotateNote}</p>}
            </div>
          )}

          {awaitingRoundReveal && (
            <div className="verify-callout verify-callout-info">
              <p>
                La ronda aún está en curso. Cuando termine, el servidor revelará el server seed
                automáticamente al abrir este enlace desde el juego.
              </p>
            </div>
          )}

          <div className="verify-field">
            <label htmlFor="verify-server-seed">Server seed (revelado)</label>
            <input
              id="verify-server-seed"
              className="wallet-input"
              type="text"
              autoComplete="off"
              value={serverSeed}
              onChange={(e) => setServerSeed(e.target.value)}
              placeholder="Ej: 9f86d081…"
            />
          </div>

          <div className="verify-field">
            <label htmlFor="verify-server-hash">Hash SHA-256 publicado (opcional)</label>
            <input
              id="verify-server-hash"
              className="wallet-input"
              type="text"
              autoComplete="off"
              value={serverSeedHash}
              onChange={(e) => setServerSeedHash(e.target.value)}
              placeholder="Para comprobar que coincide con el server seed"
            />
          </div>

          {isShared ? (
            <div className="verify-field">
              <label htmlFor="verify-round-id">ID de ronda</label>
              <input
                id="verify-round-id"
                className="wallet-input"
                type="text"
                autoComplete="off"
                value={roundId}
                onChange={(e) => setRoundId(e.target.value)}
                placeholder="UUID de la ronda"
              />
            </div>
          ) : (
            <div className="verify-row">
              <div className="verify-field">
                <label htmlFor="verify-client-seed">Client seed</label>
                <input
                  id="verify-client-seed"
                  className="wallet-input"
                  type="text"
                  autoComplete="off"
                  value={clientSeed}
                  onChange={(e) => setClientSeed(e.target.value)}
                />
              </div>
              <div className="verify-field verify-field-narrow">
                <label htmlFor="verify-nonce">Nonce</label>
                <input
                  id="verify-nonce"
                  className="wallet-input"
                  type="number"
                  min={0}
                  step={1}
                  value={nonceText}
                  onChange={(e) => setNonceText(e.target.value)}
                />
              </div>
            </div>
          )}

          {game === "blackjack" && (
            <div className="verify-field verify-field-narrow">
              <label htmlFor="verify-card-offset">Desplazamiento (cardOffset)</label>
              <input
                id="verify-card-offset"
                className="wallet-input"
                type="number"
                min={0}
                max={311}
                step={1}
                value={cardOffsetText}
                onChange={(e) => setCardOffsetText(e.target.value)}
              />
            </div>
          )}

          {error && (
            <p className="wallet-error" role="alert">
              {error}
            </p>
          )}

          <div className="verify-actions">
            <button type="submit" className="button" disabled={pending || rotating}>
              {pending ? "Verificando…" : "Verificar resultado"}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={pending || rotating}
              onClick={() => void loadSample()}
            >
              Cargar ejemplo
            </button>
          </div>
        </form>

        <section className="wallet-card verify-result" aria-live="polite" aria-label="Resultado">
          <h2>Resultado recalculado</h2>
          {!output ? (
            <p className="verify-empty">
              Introduce los datos de una apuesta o ronda, o pulsa <strong>Cargar ejemplo</strong>{" "}
              para probar el verificador al instante.
            </p>
          ) : (
            <div className="verify-output">
              {output.hashMatches !== null && (
                <p
                  className={output.hashMatches ? "verify-badge is-ok" : "verify-badge is-mismatch"}
                >
                  {output.hashMatches ? "Hash verificado: coincide" : "El hash no coincide"}
                </p>
              )}

              <p className="verify-summary">{output.summary}</p>

              {output.cards && (
                <ul className="verify-cards" aria-label="Cartas del zapato">
                  {output.cards.map((card, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: shoe order is positional
                    <li key={i} className={card.red ? "verify-card is-red" : "verify-card"}>
                      {card.label}
                    </li>
                  ))}
                </ul>
              )}

              <ul className="verify-details">
                {output.details.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>

              <dl className="verify-hashes">
                <dt>SHA-256 calculado del server seed</dt>
                <dd>
                  <code>{output.computedHash}</code>
                </dd>
                <dt>Outcome HMAC-SHA256</dt>
                <dd>
                  <code>{output.outcome}</code>
                </dd>
              </dl>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
