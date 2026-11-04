import type { ReactNode } from "react";
import { Link } from "react-router";

/** A chevron and where it goes ("Volver al inicio"), above a page's head. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="back-link">
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10 3L5 8l5 5" />
      </svg>
      {children}
    </Link>
  );
}

/**
 * A page's head in the lobby's language, in one row: the title, heavy and tight, with a sun
 * underline on the word the caller wraps in `.underline`; then what kind of game it is, a floating
 * sun sticker, and the page's own extras (balance, sound) at the end of the row. A plain block,
 * not a `<header>`: the site header stays the page's only banner.
 */
export function PageHead({
  title,
  kind,
  sticker,
  children,
}: {
  title: ReactNode;
  /** A quiet pill after the title: "Contra la banca". */
  kind?: string;
  /** The tilted sun sticker; on a game, its payout, as the mini games show theirs. */
  sticker?: string;
  /** At the end of the row. */
  children?: ReactNode;
}) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
      {kind && <span className="page-head-kind">{kind}</span>}
      {sticker && <span className="page-head-sticker">{sticker}</span>}
      {children && <div className="page-head-end">{children}</div>}
    </div>
  );
}
