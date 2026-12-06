import { type ReactNode, useEffect, useState } from "react";
import { ApiError } from "../../api";

type QueryState<T> = { data: T } | { error: unknown } | null;

export function useBackofficeQuery<T>(load: () => Promise<T>, refresh = false) {
  const [result, setResult] = useState<{ load: typeof load; state: QueryState<T> }>();

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function update() {
      try {
        const data = await load();
        if (active) setResult({ load, state: { data } });
      } catch (error) {
        if (active) setResult({ load, state: { error } });
      } finally {
        if (active && refresh) timer = setTimeout(update, 45_000);
      }
    }
    void update();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load, refresh]);

  return result?.load === load ? result.state : null;
}

export function QueryContent<T>({
  state,
  children,
}: {
  state: QueryState<T>;
  children: (data: T) => ReactNode;
}) {
  if (!state) return <p role="status">Cargando…</p>;
  if ("data" in state) return children(state.data);
  const status = state.error instanceof ApiError ? state.error.status : 0;
  let message = "No se pudieron cargar los datos. Vuelve a intentarlo.";
  if (status === 403) message = "Tu cuenta no tiene acceso a estos datos.";
  if (status === 404) message = "No se encontró el registro solicitado.";
  return (
    <p role="alert" className="wallet-error">
      {message}
    </p>
  );
}
