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

  return (
    <section
      className="backoffice-chart backoffice-chart--history"
      aria-labelledby="house-hourly-net"
    >
      <h3 id="house-hourly-net">Histórico del día</h3>
      <p>Resultado neto acumulado por hora (Caracas)</p>
      <Plot label="Resultado neto por hora">
        {history.map((amount, hour) => {
          const label = `${String(hour).padStart(2, "0")}:00`;
          const value = signedCredits(amount);
          return (
            <li key={label} title={`${label} · ${value} créditos`}>
              <Bar amount={amount} max={max} color={direction(amount)} />
              <span className="backoffice-chart-hour">{label}</span>
              <span className="backoffice-chart-hour-value">{value} créditos acumulados</span>
            </li>
          );
        })}
      </Plot>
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
