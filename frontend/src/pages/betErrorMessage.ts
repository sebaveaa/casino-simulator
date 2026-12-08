import { ApiError } from "../api";

/** Shown when the API answers 429: the player sent too many requests in a short time. */
export const RATE_LIMITED_MESSAGE = "Demasiados intentos. Espera unos segundos.";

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
