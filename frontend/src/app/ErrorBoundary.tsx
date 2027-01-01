import { Component, type ErrorInfo, type ReactNode } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";

function FallbackCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-boundary-wrap" role="alert">
      <div className="error-boundary-card">
        <span className="hero-sticker">Algo salió mal</span>
        <h1>Ocurrió un error inesperado</h1>
        <p>{message}</p>
        <div className="error-boundary-actions">
          <button
            type="button"
            className="button"
            onClick={() => (onRetry ? onRetry() : window.location.reload())}
          >
            Reintentar
          </button>
          <Link to="/" className="button button-secondary">
            Volver al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

/** React Router `errorElement` for unexpected route/render errors. */
export function RouteErrorFallback() {
  const error = useRouteError();
  let message = "No pudimos mostrar esta pantalla. Intenta de nuevo o vuelve al inicio.";
  if (isRouteErrorResponse(error) && error.status === 404) {
    message = "No encontramos la página que buscas.";
  }
  return <FallbackCard message={message} />;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Class ErrorBoundary for wrapping subtrees outside router boundaries. */
export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error is surfaced through the fallback UI.
  }

  render() {
    if (this.state.hasError) {
      return (
        <FallbackCard
          message="No pudimos renderizar este módulo. Intenta recargar la pantalla."
          onRetry={() => this.setState({ hasError: false })}
        />
      );
    }
    return this.props.children;
  }
}
