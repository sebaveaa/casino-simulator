import {
  type OperationalRound,
  SETTLEMENT_REASON_MAX,
  SETTLEMENT_REASON_MIN,
  type SettlementIntervention,
  type SettlementOutcome,
  settlementRetryRequestSchema,
} from "@casino/shared";
import { type FormEvent, useState } from "react";
import { ApiError, useApi } from "../../api";
import { DataTable, Time } from "./presentation";

const outcomeNames: Record<SettlementOutcome, string> = {
  batch_processed: "Lote liquidado",
  settled: "Ronda liquidada",
  already_settled: "Ya estaba liquidada",
  locked: "En proceso por otra ejecución",
};

/** The retry runs on a resolved round past its normal settlement time, as the API checks. */
export const canRetrySettlement = (round: OperationalRound) =>
  round.status === "resolved" && round.overdue;

export function describeRetry({
  outcome,
  settledBets,
  pendingBets,
}: SettlementIntervention): string {
  switch (outcome) {
    case "batch_processed":
      return `Se liquidaron ${settledBets} apuestas. Quedan ${pendingBets} pendientes: reintenta para continuar.`;
    case "settled":
      return `La ronda quedó liquidada. Se liquidaron ${settledBets} apuestas en este intento.`;
    case "already_settled":
      return "La ronda ya estaba liquidada. No se hizo ningún pago.";
    case "locked":
      return "Otra ejecución está liquidando la ronda. No se liquidó nada en este intento.";
  }
}

function failure(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) {
    return "La ronda no admite el reintento: aún no tiene resultado o sigue dentro de su plazo normal.";
  }
  if (error instanceof ApiError && error.status === 403) {
    return "Tu cuenta no tiene permiso para reintentar liquidaciones.";
  }
  return "No se pudo completar el reintento. Vuelve a intentarlo.";
}

/**
 * The audited settlement retry of one shared round (#88, `docs/backoffice.md`). The server checks
 * eligibility on its own clock and runs one batch; the screen only sends the reason and hands what
 * the server reports to `onRetried`, which reloads the round (this form may then be gone).
 * `onAttempt` runs as a request starts, so the page can drop the previous attempt's result.
 */
export function SettlementRetry({
  round,
  onAttempt,
  onRetried,
}: {
  round: OperationalRound;
  onAttempt: () => void;
  onRetried: (summary: string) => void;
}) {
  const api = useApi();
  const [reason, setReason] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = settlementRetryRequestSchema.safeParse({ reason });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    setBusy(true);
    onAttempt();
    setError(null);
    try {
      const response = await api.retrySettlement(round.id, parsed.data);
      setReason("");
      onRetried(describeRetry(response.intervention));
    } catch (caught) {
      setError(failure(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="settlement-retry">
      <h3 id="settlement-retry">Reintento de liquidación</h3>
      <p>
        Procesa un lote de apuestas pendientes con las reglas del juego. Cada intento queda
        registrado con su responsable y su motivo.
      </p>
      <form className="backoffice-retry" onSubmit={submit} noValidate>
        <label htmlFor="settlement-reason">Motivo del reintento</label>
        <textarea
          id="settlement-reason"
          value={reason}
          maxLength={SETTLEMENT_REASON_MAX}
          onChange={(event) => setReason(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? "settlement-reason-error" : undefined}
          rows={3}
        />
        {invalid && (
          <p id="settlement-reason-error" className="wallet-error">
            Escribe un motivo de {SETTLEMENT_REASON_MIN} a {SETTLEMENT_REASON_MAX} caracteres.
          </p>
        )}
        <button type="submit" className="button" disabled={busy}>
          Reintentar liquidación
        </button>
      </form>
      {error && (
        <p role="alert" className="wallet-error">
          {error}
        </p>
      )}
    </section>
  );
}

export function Interventions({
  interventions,
  limit,
}: {
  interventions: SettlementIntervention[];
  limit: number;
}) {
  return (
    <>
      <h3>Intervenciones manuales</h3>
      {interventions.length ? (
        <DataTable
          label="Intervenciones manuales"
          columns={[
            "Fecha (Caracas)",
            "Responsable",
            "Motivo",
            "Resultado",
            "Apuestas liquidadas",
            "Pendientes después",
          ]}
        >
          {interventions.map((row) => (
            <tr key={row.id}>
              <th scope="row">
                <Time value={row.createdAt} />
              </th>
              <td>{row.actorEmail}</td>
              <td>{row.reason}</td>
              <td>{outcomeNames[row.outcome]}</td>
              <td>{row.settledBets.toLocaleString("es-VE")}</td>
              <td>{row.pendingBets.toLocaleString("es-VE")}</td>
            </tr>
          ))}
        </DataTable>
      ) : (
        <p>Sin intervenciones manuales en esta ronda.</p>
      )}
      {interventions.length === limit && (
        <p>Se muestran las {limit} intervenciones más recientes.</p>
      )}
    </>
  );
}
