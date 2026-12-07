import { type BackofficeResults, BUSINESS_TIME_ZONE, currentBusinessDate } from "@casino/shared";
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

function Bar({ amount, max }: { amount: bigint; max: bigint }) {
  // Divide in integer minor units before converting the bounded ratio for CSS.
  const height = Number((magnitude(amount) * 5000n) / max) / 100;
  return (
    <div className="backoffice-chart-track" aria-hidden="true">
      <span
        className={`backoffice-chart-bar backoffice-chart-bar--${direction(amount)}`}
        style={{ blockSize: `${height}%` }}
      />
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
  const plotStart = 52;
  const plotEnd = 672;
  const zero = 92;
  const halfRange = 72;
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
    <section className="backoffice-chart--history" aria-labelledby="house-hourly-net">
      <h3 id="house-hourly-net">Histórico del día</h3>
      <p>Resultado neto acumulado por hora (Caracas)</p>
      <svg
        className="backoffice-history-plot"
        viewBox="0 0 720 214"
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
        <line className="backoffice-history-zero" x1={plotStart} x2={plotEnd} y1={zero} y2={zero} />
        <text x="38" y={zero} textAnchor="end" dominantBaseline="middle">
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
          .filter(
            ({ hour }) =>
              hour === 0 || hour === lastHour || (hour % 4 === 0 && hour < lastHour - 1),
          )
          .map(({ label, x }) => (
            <text key={label} x={x} y="201" textAnchor="middle">
              {label}
            </text>
          ))}
      </svg>
    </section>
  );
}

function DailySummary({ total }: Pick<BackofficeResults, "total">) {
  const net = BigInt(total.net);

  return (
    <section className="backoffice-results-summary" aria-label="Balance del día">
      <dl>
        <div className="backoffice-results-net">
          <dt>Resultado neto</dt>
          <dd className={`backoffice-chart-value--${direction(net)}`}>{signedCredits(net)}</dd>
        </div>
        <div>
          <dt>Apostado</dt>
          <dd>{credits(total.stake)}</dd>
        </div>
        <div>
          <dt>Premios</dt>
          <dd>{credits(total.payout)}</dd>
        </div>
        <div>
          <dt>Apuestas liquidadas</dt>
          <dd>{total.settledBets.toLocaleString("es-VE")}</dd>
        </div>
      </dl>
    </section>
  );
}

export function ResultsCharts({ date, total, byGame, byHour }: BackofficeResults) {
  const games = byGame.map(({ game, net }) => ({ game, amount: BigInt(net) }));
  const gameMax = maxMagnitude(games.map(({ amount }) => amount));

  return (
    <div className="backoffice-charts">
      <div className="backoffice-chart backoffice-results-overview">
        {games.length > 0 && <HourlyResults date={date} byHour={byHour} />}
        <DailySummary total={total} />
      </div>
      {games.length > 0 && (
        <section className="backoffice-chart" aria-labelledby="house-net-by-game">
          <h3 id="house-net-by-game">Ganancias y pérdidas por juego</h3>
          <div className="backoffice-chart-net">
            <div className="backoffice-chart-axis" aria-hidden="true">
              0
            </div>
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need to scroll wide charts */}
            <section className="backoffice-chart-scroll" aria-label="Neto por juego" tabIndex={0}>
              <ul className="backoffice-chart-columns">
                {games.map(({ game, amount }) => (
                  <li key={game}>
                    <Bar amount={amount} max={gameMax} />
                    <div className="backoffice-chart-label">
                      <span>{gameName(game)}</span>
                      <strong className={`backoffice-chart-value--${direction(amount)}`}>
                        {signedCredits(amount)}
                      </strong>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </section>
      )}
    </div>
  );
}
