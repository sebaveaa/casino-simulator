import { ApiError } from "../api";

/** Shown when the API answers 429: the player sent too many requests in a short time. */
export const RATE_LIMITED_MESSAGE = "Demasiados intentos. Espera unos segundos.";

/**
 * Whether a failed bet keeps its Idempotency-Key for the retry. A network failure may have reached
 * the server, and a 429 records nothing, so a retry after either must carry the same key to be
 * charged once. Any other error is a final answer: a new attempt is a new bet.
 */
export function keepsIdempotencyKey(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.code === "network" || error.code === "too_many_requests")
  );
}

/** Spanish message for an error from a bet request; shared by the game screens. */
export function betErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "insufficient_funds") return "Saldo insuficiente.";
    if (error.code === "network") return "No hay conexión con el servidor. Intente de nuevo.";
    if (error.code === "unauthorized") return "Inicie sesión para continuar.";
    if (error.code === "invalid_request") return "La apuesta no es válida.";
    if (error.code === "too_many_requests") return RATE_LIMITED_MESSAGE;
  }
  return "Ocurrió un error inesperado. Intente de nuevo.";
}
