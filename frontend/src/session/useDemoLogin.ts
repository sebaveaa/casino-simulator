import { useState } from "react";
import { useNavigate } from "react-router";
import { DEMO_USER_EMAIL, DEMO_USER_PASSWORD, useApi } from "../api";
import { useSessionStore } from "./context";

/** Logs into the pre-seeded demo account (staff role in mock mode) with one click. */
export function useDemoLogin() {
  const api = useApi();
  const store = useSessionStore();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enterDemo(redirectTo?: string) {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const response = await api.login({
        email: DEMO_USER_EMAIL,
        password: DEMO_USER_PASSWORD,
      });
      store.set({ token: response.token, user: response.user });
      if (redirectTo) await navigate(redirectTo);
    } catch {
      setError("No se pudo iniciar la demo. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return { enterDemo, pending, error, isDemo: Boolean(api.isDemo) };
}
