import type { ReactNode } from "react";

/**
 * "¿Cómo se juega?": the rules of a mini game as a few numbered steps, folded by default so the
 * panel stays short. Anything after the steps (a note on the odds, say) goes in `children`.
 */
export function HowToPlay({ steps, children }: { steps: readonly string[]; children?: ReactNode }) {
  return (
    <details className="mini-howto">
      <summary className="mini-howto-summary">¿Cómo se juega?</summary>
      <ol className="mini-howto-steps">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {children}
    </details>
  );
}
