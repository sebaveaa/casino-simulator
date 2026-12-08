import type { ReactNode } from "react";

/**
 * The heading every mini game shares: the game's art on a round sun badge, the title, and the
 * game's own pills after it. The badge is decorative; the `h1` carries the name.
 */
export function MiniGameHeading({
  title,
  art,
  children,
}: {
  title: string;
  /** The game's existing art, drawn to fit a square box, with the class `mini-head-art`. */
  art: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mini-head">
      <span className="mini-head-badge" aria-hidden="true">
        {art}
      </span>
      <h1>{title}</h1>
      {children}
    </header>
  );
}
