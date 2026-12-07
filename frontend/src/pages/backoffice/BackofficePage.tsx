import { businessDateSchema, currentBusinessDate } from "@casino/shared";
import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { useApi } from "../../api";
import { PageHead } from "../PageHead";
import { Activity } from "./Activity";
import "./backoffice.css";
import { Operations } from "./Operations";
import { credits, DataTable, gameName } from "./presentation";
import { ResultsCharts } from "./ResultsCharts";
import { QueryContent, useBackofficeQuery } from "./useBackofficeQuery";

export function BackofficePage() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const today = currentBusinessDate();
  const selected = businessDateSchema.safeParse(params.get("date"));
  const date = selected.success && selected.data <= today ? selected.data : today;
  const loadResults = useCallback(() => api.getBackofficeResults(date), [api, date]);
  const results = useBackofficeQuery(loadResults, date === today);

  return (
    <div className="backoffice">
      <PageHead title="Operaciones del casino" />
      <div className="backoffice-controls">
        <label htmlFor="business-date">Fecha (Caracas)</label>
        <input
          className="wallet-input"
          type="date"
          id="business-date"
          max={today}
          value={date}
          onChange={({ target }) => {
            if (businessDateSchema.safeParse(target.value).success && target.value <= today) {
              setParams({ date: target.value });
            }
          }}
        />
        <button type="button" className="button button-secondary" onClick={() => setParams({})}>
          Hoy
        </button>
      </div>
      <section className="wallet-card" aria-labelledby="house-results">
        <h2 id="house-results">Resultado de la casa</h2>
        <p>Créditos ficticios. El resultado neto resta los premios de lo apostado.</p>
        <QueryContent state={results}>
          {({ total, byGame, byHour }) => (
            <>
              <dl className="backoffice-summary">
                <div>
                  <dt>Resultado neto</dt>
                  <dd>{credits(total.net)}</dd>
                </div>
                <div>
                  <dt>Apostado</dt>
                  <dd>{credits(total.stake)}</dd>
                </div>
                <div>
                  <dt>Premios</dt>
                  <dd>{credits(total.payout)}</dd>
                </div>
                <div>
                  <dt>Apuestas liquidadas</dt>
                  <dd>{total.settledBets.toLocaleString("es-VE")}</dd>
                </div>
              </dl>
              {byGame.length ? (
                <>
                  <ResultsCharts date={date} total={total} byGame={byGame} byHour={byHour} />
                  <DataTable
                    label="Resultado por juego"
                    columns={["Juego", "Apuestas", "Apostado", "Premios", "Neto"]}
                  >
                    {byGame.map((row) => (
                      <tr key={row.game}>
                        <th scope="row">{gameName(row.game)}</th>
                        <td>{row.settledBets.toLocaleString("es-VE")}</td>
                        <td>{credits(row.stake)}</td>
                        <td>{credits(row.payout)}</td>
                        <td>{credits(row.net)}</td>
                      </tr>
                    ))}
                  </DataTable>
                </>
              ) : (
                <p>No hubo apuestas liquidadas en esta fecha.</p>
              )}
            </>
          )}
        </QueryContent>
      </section>
      <Activity date={date} live={date === today} />
      <Operations />
    </div>
  );
}
