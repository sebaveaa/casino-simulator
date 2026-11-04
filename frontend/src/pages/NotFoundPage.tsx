import { Link } from "react-router";

/** Fallback for unknown paths: the lobby's hero, with the way back as its button. */
export function NotFoundPage() {
  return (
    <section className="hero not-found">
      <span className="hero-sticker">Error 404</span>
      <h1>
        Página <span className="underline">no encontrada</span>
      </h1>
      <p className="hero-text">Esa página no existe.</p>
      <Link to="/" className="button button-large">
        Volver al inicio
      </Link>
    </section>
  );
}
