import { type BackofficeResults, BUSINESS_TIME_ZONE, currentBusinessDate } from "@casino/shared";
import type { ReactNode } from "react";
import { credits, gameName } from "./presentation";

const magnitude = (amount: bigint) => (amount < 0n ? -amount : amount);
const direction = (amount: bigint) => (amount < 0n ? "loss" : amount > 0n ? "gain" : "even");
const maxMagnitude = (amounts: bigint[]) =>
  amounts.map(magnitude).reduce((max, amount) => (amount > max ? amount : max), 1n);

const caracasHour = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  timeZone: BUSINESS_TIME_ZONE,
});

function signedCredits(amount: bigint) {
  return `${amount > 0n ? "+" : ""}${credits(amount.toString())}`;
}

function Bar({ amount, max, color }: { amount: bigint; max: bigint; color: string }) {
  // Divide in integer minor units before converting the bounded ratio for CSS.
  const height = Number((magnitude(amount) * 5000n) / max) / 100;
  return (
    <div className="backoffice-chart-track" aria-hidden="true">
      <span
        className={`backoffice-chart-bar backoffice-chart-bar--${color}`}
        style={{ blockSize: `${height}%` }}
      />
    </div>
  );
}

function Plot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="backoffice-chart-net">
      <div className="backoffice-chart-axis" aria-hidden="true">
        0
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll wide charts */}
      <section className="backoffice-chart-scroll" aria-label={label} tabIndex={0}>
        <ul className="backoffice-chart-columns">{children}</ul>
      </section>
    </div>
  );
}

function HourlyResults({ date, byHour }: Pick<BackofficeResults, "date" | "byHour">) {
  const hourlyNet = new Map(byHour.map(({ hour, net }) => [hour, BigInt(net)]));
  const now = new Date();
  const lastHour =
    date === currentBusinessDate(now)
      ? Math.max(Number(caracasHour.format(now)), ...hourlyNet.keys())
      : 23;
  let runningNet = 0n;
  const history = Array.from({ length: lastHour + 1 }, (_, hour) => {
    runningNet += hourlyNet.get(hour) ?? 0n;
    return runningNet;
  });
  const max = maxMagnitude(history);
  const plotStart = 40;
  const plotEnd = 700;
  const zero = 80;
  const halfRange = 64;
  const points = history.map((amount, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    value: `${signedCredits(amount)} créditos`,
    x: plotStart + ((plotEnd - plotStart) * hour) / Math.max(lastHour, 1),
    y: zero - (Number((amount * 10_000n) / max) / 10_000) * halfRange,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const lastX = lastHour === 0 ? plotStart : plotEnd;

  return (
    <section
      className="backoffice-chart backoffice-chart--history"
      aria-labelledby="house-hourly-net"
    >
      <h3 id="house-hourly-net">Histórico del día</h3>
      <p>Resultado neto acumulado por hora (Caracas)</p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll wide charts */}
      <section className="backoffice-chart-scroll" aria-label="Histórico por hora" tabIndex={0}>
        <svg
          className="backoffice-history-plot"
          viewBox="0 0 720 176"
          role="img"
          aria-label="Resultado neto por hora"
          aria-describedby="house-hourly-values"
        >
          <title>Resultado neto por hora</title>
          <desc id="house-hourly-values">
            {points.map(({ label, value }) => `${label}, ${value}`).join(". ")}
          </desc>
          <path
            className="backoffice-history-grid"
            d={`M${plotStart} ${zero - halfRange}H${plotEnd} M${plotStart} ${zero + halfRange}H${plotEnd}`}
          />
          <polygon
            className="backoffice-history-area"
            points={`${plotStart},${zero} ${line} ${lastX},${zero}`}
          />
          <line
            className="backoffice-history-zero"
            x1={plotStart}
            x2={plotEnd}
            y1={zero}
            y2={zero}
          />
          <text x="28" y={zero} textAnchor="end" dominantBaseline="middle">
            0
          </text>
          <polyline className="backoffice-history-line" points={line} pathLength="1" />
          <g className="backoffice-history-points">
            {points.map(({ label, value, x, y }) => (
              <circle key={label} cx={x} cy={y} r="3.5">
                <title>{`${label} · ${value}`}</title>
              </circle>
            ))}
          </g>
          {points
            .filter(({ hour }) => hour % 4 === 0 || hour === lastHour)
            .map(({ label, x }) => (
              <text key={label} x={x} y="163" textAnchor="middle">
                {label}
              </text>
            ))}
        </svg>
      </section>
    </section>
  );
}

export function ResultsCharts({ date, total, byGame, byHour }: BackofficeResults) {
  const net = BigInt(total.net);
  const balance = [
    {
      label: "Apostado",
      amount: BigInt(total.stake),
      color: "stakes",
      value: credits(total.stake),
    },
    {
      label: "Premios",
      amount: BigInt(total.payout),
      color: "payouts",
      value: credits(total.payout),
    },
    { label: "Neto de la casa", amount: net, color: direction(net), value: signedCredits(net) },
  ];
  const balanceMax = maxMagnitude(balance.map(({ amount }) => amount));
  const games = byGame.map(({ game, net }) => ({ game, amount: BigInt(net) }));
  const gameMax = maxMagnitude(games.map(({ amount }) => amount));

  return (
    <div className="backoffice-charts">
      <section className="backoffice-chart" aria-labelledby="house-day-balance">
        <h3 id="house-day-balance">Balance del día</h3>
        <Plot label="Apostado, premios y neto">
          {balance.map(({ label, amount, color, value }) => (
            <li key={label}>
              <Bar amount={amount} max={balanceMax} color={color} />
              <div className="backoffice-chart-label">
                <span>{label}</span>
                <strong className={`backoffice-chart-value--${color}`}>{value}</strong>
              </div>
            </li>
          ))}
        </Plot>
      </section>
      <section className="backoffice-chart" aria-labelledby="house-net-by-game">
        <h3 id="house-net-by-game">Ganancias y pérdidas por juego</h3>
        <Plot label="Columnas por juego">
          {games.map(({ game, amount }) => {
            const color = direction(amount);
            return (
              <li key={game}>
                <Bar amount={amount} max={gameMax} color={color} />
                <div className="backoffice-chart-label">
                  <span>{gameName(game)}</span>
                  <strong className={`backoffice-chart-value--${color}`}>
                    {signedCredits(amount)}
                  </strong>
                </div>
              </li>
            );
          })}
        </Plot>
      </section>
      <HourlyResults date={date} byHour={byHour} />
    </div>
  );
}
