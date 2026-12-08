import type { OperationalBet, OperationalRound } from "@casino/shared";
import { useCallback, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useApi } from "../../api";
import { BackLink, PageHead } from "../PageHead";
import "./backoffice.css";
import { credits, DataTable, gameName, statusName, Time } from "./presentation";
import { canRetrySettlement, Interventions, SettlementRetry } from "./SettlementRetry";
import { QueryContent, useBackofficeQuery } from "./useBackofficeQuery";

function Bets({ bets, title, empty }: { bets: OperationalBet[]; title: string; empty: string }) {
  if (!bets.length) return <p>{empty}</p>;
  return (
    <DataTable
      label={title}
      columns={["Apuesta", "Juego", "Estado", "Créditos", "Creación (Caracas)"]}
    >
      {bets.map((bet) => (
        <tr key={bet.id}>
          <th scope="row">{bet.id}</th>
          <td>{gameName(bet.game)}</td>
          <td>{statusName(bet.status)}</td>
          <td>{credits(bet.stake)}</td>
          <td>
            <Time value={bet.createdAt} />
          </td>
        </tr>
      ))}
    </DataTable>
  );
}

function RoundFacts({ round }: { round: OperationalRound }) {
  return (
    <dl className="backoffice-details">
      <dt>Referencia</dt>
      <dd>{round.id}</dd>
      <dt>Estado</dt>
      <dd>
        {statusName(round.status)}
        {round.overdue ? " · Atrasada" : ""}
      </dd>
      <dt>Apertura</dt>
      <dd>
        <Time value={round.opensAt} />
      </dd>
      <dt>Cierre</dt>
      <dd>
        <Time value={round.closesAt} />
      </dd>
      <dt>Resolución</dt>
      <dd>
        <Time value={round.resolvedAt} />
      </dd>
      <dt>Liquidación</dt>
      <dd>
        <Time value={round.settledAt} />
      </dd>
      <dt>Transición prevista</dt>
      <dd>
        <Time value={round.expectedNextAt} />
      </dd>
    </dl>
  );
}

export function Operations() {
  const api = useApi();
  const [params] = useSearchParams();
  const load = useCallback(() => api.getBackofficeOperations(), [api]);
  const operations = useBackofficeQuery(load, true);

  return (
    <section className="wallet-card backoffice-operations" aria-labelledby="operations-status">
      <h2 id="operations-status">Monitoreo actual</h2>
      <QueryContent state={operations}>
        {({
          acceptedBetsLastFiveMinutes,
          roundsAwaitingSettlement,
          pendingBets,
          overdueRounds,
          agingIndividualGames,
          limit,
        }) => (
          <>
            <p>Hasta {limit} registros por lista, actualizados cada 45 segundos.</p>
            <dl className="backoffice-summary">
              <div>
                <dt>Apuestas aceptadas en los últimos 5 minutos</dt>
                <dd>{acceptedBetsLastFiveMinutes.toLocaleString("es-VE")}</dd>
              </div>
              <div>
                <dt>Rondas por liquidar</dt>
                <dd>{roundsAwaitingSettlement.toLocaleString("es-VE")}</dd>
              </div>
            </dl>
            <h3>Rondas compartidas atrasadas</h3>
            {overdueRounds.length ? (
              <DataTable
                label="Rondas compartidas atrasadas"
                columns={["Ronda", "Juego", "Estado", "Transición prevista (Caracas)"]}
              >
                {overdueRounds.map((round) => (
                  <tr key={round.id}>
                    <th scope="row">
                      <Link to={`rounds/${round.id}?${params}`}>{round.id.slice(0, 8)}</Link>
                    </th>
                    <td>{gameName(round.game)}</td>
                    <td>{statusName(round.status)}</td>
                    <td>
                      <Time value={round.expectedNextAt} />
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <p>No hay rondas compartidas atrasadas.</p>
            )}
            <h3>Apuestas pendientes</h3>
            <Bets
              bets={pendingBets}
              title="Apuestas pendientes"
              empty="No hay apuestas pendientes."
            />
            <h3>Partidas individuales inactivas</h3>
            {agingIndividualGames.length ? (
              <DataTable
                label="Partidas individuales inactivas"
                columns={[
                  "Apuesta",
                  "Juego",
                  "Créditos",
                  "Última actividad (Caracas)",
                  "Vencimiento (Caracas)",
                ]}
              >
                {agingIndividualGames.map((bet) => (
                  <tr key={bet.id}>
                    <th scope="row">{bet.id}</th>
                    <td>{gameName(bet.game)}</td>
                    <td>{credits(bet.stake)}</td>
                    <td>
                      <Time value={bet.lastActivityAt} />
                    </td>
                    <td>
                      <Time value={bet.expiresAt} />
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <p>No hay partidas individuales fuera de su plazo de inactividad.</p>
            )}
          </>
        )}
      </QueryContent>
    </section>
  );
}

export function RoundDetailPage() {
  const api = useApi();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  // A retry bumps `reloads`, so the round, its bets and its interventions are read again.
  const [reloads, setReloads] = useState(0);
  const [retryResult, setRetryResult] = useState<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `reloads` only forces a new request
  const load = useCallback(() => api.getBackofficeRound(id), [api, id, reloads]);
  const detail = useBackofficeQuery(load, true);
  return (
    <div className="backoffice">
      <BackLink to={`/admin?${params}`}>Volver a operaciones</BackLink>
      <PageHead title="Detalle de la ronda" />
      <section className="wallet-card">
        {/* Always mounted, so screen readers announce the text when it arrives. */}
        <p role="status" aria-label="Resultado del reintento" className="backoffice-retry-result">
          {retryResult}
        </p>
        <QueryContent state={detail}>
          {({ round, bets, interventions, limit }) => (
            <>
              <h2>{gameName(round.game)}</h2>
              <p>Horas de Caracas.</p>
              <RoundFacts round={round} />
              <h3>Apuestas de la ronda</h3>
              <Bets
                bets={bets}
                title="Apuestas de la ronda"
                empty="La ronda todavía no tiene apuestas."
              />
              {bets.length === limit && <p>Se muestran hasta {limit} apuestas.</p>}
              {canRetrySettlement(round) && (
                <SettlementRetry
                  round={round}
                  onAttempt={() => setRetryResult(null)}
                  onRetried={(summary) => {
                    setRetryResult(summary);
                    setReloads((n) => n + 1);
                  }}
                />
              )}
              <Interventions interventions={interventions} limit={limit} />
            </>
          )}
        </QueryContent>
      </section>
    </div>
  );
}
