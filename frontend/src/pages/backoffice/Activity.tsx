import type { BackofficeActivityItem } from "@casino/shared";
import { useCallback } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useApi } from "../../api";
import { BackLink, PageHead } from "../PageHead";
import "./backoffice.css";
import { credits, DataTable, gameName, statusName, Time } from "./presentation";
import { QueryContent, useBackofficeQuery } from "./useBackofficeQuery";

const movementNames: Record<BackofficeActivityItem["type"], string> = {
  bet: "Apuesta",
  payout: "Premio",
  deposit: "Depósito simulado",
};

export function Activity({ date, live }: { date: string; live: boolean }) {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const cursor = params.get("cursor") ?? undefined;
  const load = useCallback(() => api.listBackofficeActivity({ date, cursor }), [api, date, cursor]);
  const activity = useBackofficeQuery(load, live && !cursor);

  return (
    <section className="wallet-card" aria-labelledby="daily-activity">
      <h2 id="daily-activity">Movimientos del día</h2>
      <QueryContent state={activity}>
        {({ items, nextCursor }) => (
          <>
            {items.length ? (
              <DataTable
                label="Movimientos del día"
                columns={["Hora (Caracas)", "Movimiento", "Juego", "Créditos", "Referencia"]}
              >
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Time value={item.occurredAt} />
                    </td>
                    <td>{movementNames[item.type]}</td>
                    <td>{item.game ? gameName(item.game) : "—"}</td>
                    <td>{credits(item.amount)}</td>
                    <td>
                      <Link to={`activity/${item.id}?${params}`}>{item.id.slice(0, 8)}</Link>
                    </td>
                  </tr>
                ))}
              </DataTable>
            ) : (
              <p>No hay movimientos para mostrar.</p>
            )}
            {(cursor || nextCursor) && (
              <div className="backoffice-controls">
                {cursor && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setParams({ date })}
                  >
                    Primera página
                  </button>
                )}
                {nextCursor && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => setParams({ date, cursor: nextCursor })}
                  >
                    Siguiente página
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </QueryContent>
    </section>
  );
}

export function ActivityDetailPage() {
  const api = useApi();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const load = useCallback(() => api.getBackofficeActivity(id), [api, id]);
  const activity = useBackofficeQuery(load);
  return (
    <div className="backoffice">
      <BackLink to={`/admin?${params}`}>Volver a operaciones</BackLink>
      <PageHead title="Detalle del movimiento" />
      <section className="wallet-card">
        <QueryContent state={activity}>
          {(item) => (
            <>
              <h2>{movementNames[item.type]}</h2>
              <dl className="backoffice-details">
                <dt>Referencia</dt>
                <dd>{item.id}</dd>
                <dt>Fecha y hora (Caracas)</dt>
                <dd>
                  <Time value={item.occurredAt} />
                </dd>
                <dt>Créditos del jugador</dt>
                <dd>{credits(item.amount)}</dd>
                <dt>Jugador</dt>
                <dd>{item.userId}</dd>
                {item.game && (
                  <>
                    <dt>Juego</dt>
                    <dd>{gameName(item.game)}</dd>
                  </>
                )}
                {item.roundId && (
                  <>
                    <dt>Ronda</dt>
                    <dd>
                      <Link to={`/admin/rounds/${item.roundId}?${params}`}>{item.roundId}</Link>
                    </dd>
                  </>
                )}
                {item.bet && (
                  <>
                    <dt>Apuesta</dt>
                    <dd>{item.betId}</dd>
                    <dt>Estado de la apuesta</dt>
                    <dd>{statusName(item.bet.status)}</dd>
                    <dt>Total apostado</dt>
                    <dd>{credits(item.bet.stake)}</dd>
                    <dt>Premio</dt>
                    <dd>{item.bet.payout === null ? "—" : credits(item.bet.payout)}</dd>
                    <dt>Creación</dt>
                    <dd>
                      <Time value={item.bet.createdAt} />
                    </dd>
                    <dt>Liquidación</dt>
                    <dd>
                      <Time value={item.bet.settledAt} />
                    </dd>
                  </>
                )}
              </dl>
            </>
          )}
        </QueryContent>
      </section>
    </div>
  );
}
