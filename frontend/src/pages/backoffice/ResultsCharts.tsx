import type { BackofficeResults } from "@casino/shared";
import { credits, gameName } from "./presentation";

const magnitude = (amount: bigint) => (amount < 0n ? -amount : amount);

// Divide in integer minor units before converting the bounded ratio for CSS.
function barWidth(amount: bigint, max: bigint, width: 50 | 100) {
  return `${Number((magnitude(amount) * BigInt(width * 100)) / max) / 100}%`;
}

export function ResultsCharts({ total, byGame }: Pick<BackofficeResults, "total" | "byGame">) {
  const cashFlow = [
    { label: "Total apostado", amount: total.stake, color: "stakes" },
    { label: "Premios pagados", amount: total.payout, color: "payouts" },
  ];
  const cashFlowMax = cashFlow.reduce((max, { amount }) => {
    const value = BigInt(amount);
    return value > max ? value : max;
  }, 1n);
  const netMax = byGame.reduce((max, { net }) => {
    const absolute = magnitude(BigInt(net));
    return absolute > max ? absolute : max;
  }, 1n);

  return (
    <div className="backoffice-charts">
      <section className="backoffice-chart" aria-labelledby="house-stakes-payouts">
        <h3 id="house-stakes-payouts">Apuestas y premios</h3>
        <ul className="backoffice-chart-rows">
          {cashFlow.map(({ label, amount, color }) => (
            <li key={color}>
              <div className="backoffice-chart-label">
                <span>{label}</span>
                <strong>{credits(amount)}</strong>
              </div>
              <div className="backoffice-chart-track" aria-hidden="true">
                <span
                  className={`backoffice-chart-bar backoffice-chart-bar--${color}`}
                  style={{ inlineSize: barWidth(BigInt(amount), cashFlowMax, 100) }}
                />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="backoffice-chart" aria-labelledby="house-net-by-game">
        <h3 id="house-net-by-game">Ganancias y pérdidas por juego</h3>
        <div className="backoffice-chart-axis" aria-hidden="true">
          <span>Pérdida</span>
          <span>0</span>
          <span>Ganancia</span>
        </div>
        <ul className="backoffice-chart-rows">
          {byGame.map(({ game, net }) => {
            const amount = BigInt(net);
            const result = amount < 0n ? "loss" : amount > 0n ? "gain" : "even";
            return (
              <li key={game}>
                <div className="backoffice-chart-label">
                  <span>{gameName(game)}</span>
                  <strong className={`backoffice-chart-value--${result}`}>
                    {amount > 0n ? "+" : ""}
                    {credits(net)}
                  </strong>
                </div>
                <div
                  className="backoffice-chart-track backoffice-chart-track--net"
                  aria-hidden="true"
                >
                  <span
                    className={`backoffice-chart-bar backoffice-chart-bar--${result}`}
                    style={{ inlineSize: barWidth(amount, netMax, 50) }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
