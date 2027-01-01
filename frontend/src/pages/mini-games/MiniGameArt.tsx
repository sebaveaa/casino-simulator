import { Portrait } from "../arcade/Portrait";
import { GuacharasaurioFigure } from "../crash/GuacharasaurioFigure";
import { PlaneFigure } from "../crash/PlaneFigure";

/** Ids of the mini games, as the hub lists them. */
export type MiniGameId = "chicken-road" | "dino-crash" | "aviator";

/** The ticket and its live scene use the same actor in a fixed pose. */
export function MiniGameArt({ id }: { id: MiniGameId }) {
  return (
    <div aria-hidden="true" className="ticket-art" data-game={id}>
      {id === "chicken-road" ? (
        <Portrait subject="hen" className="ticket-hen" />
      ) : (
        <svg className="ticket-figure" viewBox="0 0 332 222" aria-hidden="true">
          {id === "aviator" ? (
            <>
              <path d="M50 134Q-20 170-130 187" stroke="white" strokeWidth="8" fill="none" />
              <PlaneFigure />
            </>
          ) : (
            <GuacharasaurioFigure time={0.187} />
          )}
        </svg>
      )}
    </div>
  );
}
