import {
  CLIENT_SEED_MAX_LENGTH,
  type RevealedSeedPairResponse,
  type RotateSeedPairResponse,
  type SeedPairResponse,
} from "@casino/shared";
import { type CSSProperties, type FormEvent, useEffect, useState } from "react";
import { ApiError, useApi } from "../../api";
import { latestRevealedPair, rememberRevealedPair } from "./revealedPairs";

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "conflict") {
      return "Termine la partida en curso (Cruza la Calle o Blackjack) antes de cambiar las semillas.";
    }
    if (error.code === "network") return "No hay conexión con el servidor. Intente de nuevo.";
    if (error.code === "invalid_request") return "La semilla del cliente no es válida.";
  }
  return "Ocurrió un error inesperado. Intente de nuevo.";
}

/**
 * The player's seed pair (README §5.1): the hash of the active server seed, the client seed and
 * the next nonce. Changing the client seed or rotating reveals the server seed, which verifies
 * every roulette spin, Cruza la Calle game and Blackjack hand drawn from the old pair.
 */
export function SeedPairPanel({
  onRotated,
}: {
  /** Called with the revealed pair after every rotation, so the verifier can use its seed. */
  onRotated?: (revealed: RevealedSeedPairResponse) => void;
} = {}) {
  const api = useApi();
  const [active, setActive] = useState<SeedPairResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revealed, setRevealed] = useState<RevealedSeedPairResponse | null>(latestRevealedPair);
  const [clientSeed, setClientSeed] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api.getSeedPair().then(
      (pair) => current && setActive(pair),
      () => current && setLoadFailed(true),
    );
    return () => {
      current = false;
    };
  }, [api]);

  async function rotateWith(call: () => Promise<RotateSeedPairResponse>): Promise<boolean> {
    setError(null);
    setPending(true);
    try {
      const rotation = await call();
      rememberRevealedPair(rotation.revealed);
      setRevealed(rotation.revealed);
      setActive(rotation.active);
      setLoadFailed(false);
      onRotated?.(rotation.revealed);
      return true;
    } catch (failure) {
      setError(errorMessage(failure));
      return false;
    } finally {
      setPending(false);
    }
  }

  async function changeClientSeed(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const seed = clientSeed.trim();
    if (seed.length < 1 || seed.length > CLIENT_SEED_MAX_LENGTH) {
      setError(`La semilla del cliente debe tener entre 1 y ${CLIENT_SEED_MAX_LENGTH} caracteres.`);
      return;
    }
    if (await rotateWith(() => api.setClientSeed({ clientSeed: seed }))) setClientSeed("");
  }

  return (
    <section
      className="wallet-card seed-pair rise-in"
      style={{ "--i": 3 } as CSSProperties}
      aria-labelledby="seed-pair-title"
    >
      <h2 id="seed-pair-title">Par de semillas</h2>
      <p className="seed-pair-note">
        Sus tiradas de ruleta, partidas de Cruza la Calle y manos de Blackjack salen de este par. El
        hash de la semilla del servidor se publica antes de apostar; al rotar, la semilla se revela
        y puede verificar con ella cada apuesta hecha con el par.
      </p>

      <section aria-label="Par activo">
        <dl className="seed-pair-values">
          <dt>Hash de la semilla del servidor</dt>
          <dd>
            <code>{active?.serverSeedHash ?? "…"}</code>
          </dd>
          <dt>Semilla del cliente</dt>
          <dd>
            <code>{active?.clientSeed ?? "…"}</code>
          </dd>
          <dt>Próximo nonce</dt>
          <dd className="amount" data-testid="seed-next-nonce">
            {active?.nextNonce ?? "…"}
          </dd>
        </dl>
      </section>
      {loadFailed && <p className="wallet-error">No se pudo cargar el par de semillas.</p>}

      <form onSubmit={changeClientSeed} noValidate>
        <label htmlFor="client-seed">Nueva semilla del cliente</label>
        <div className="wallet-row">
          <input
            id="client-seed"
            className="wallet-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={clientSeed}
            onChange={(e) => setClientSeed(e.target.value)}
          />
          <button type="submit" className="button" disabled={pending}>
            Cambiar semilla
          </button>
        </div>
      </form>
      <div className="wallet-row">
        <button
          type="button"
          className="button button-secondary"
          disabled={pending}
          onClick={() => void rotateWith(() => api.rotateSeedPair())}
        >
          Rotar semillas
        </button>
      </div>
      {error && (
        <p className="wallet-error" role="alert">
          {error}
        </p>
      )}

      {revealed && (
        <section aria-label="Semilla revelada" className="seed-pair-revealed">
          <h3>Última semilla revelada</h3>
          <dl className="seed-pair-values">
            <dt>Semilla del servidor</dt>
            <dd>
              <code data-testid="revealed-server-seed">{revealed.serverSeed}</code>
            </dd>
            <dt>Hash publicado</dt>
            <dd>
              <code>{revealed.serverSeedHash}</code>
            </dd>
            <dt>Semilla del cliente</dt>
            <dd>
              <code>{revealed.clientSeed}</code>
            </dd>
          </dl>
        </section>
      )}
    </section>
  );
}
