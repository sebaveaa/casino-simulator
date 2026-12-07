import { check } from "k6";
import exec from "k6/execution";
import http from "k6/http";
import { Counter, Trend } from "k6/metrics";
import sse from "k6/x/sse";

const api = (__ENV.API_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const accounts = __ENV.ACCOUNTS_FILE ? JSON.parse(open(__ENV.ACCOUNTS_FILE)) : null;
if (__ENV.ACCOUNTS_FILE && !Array.isArray(accounts)) {
  throw new Error("ACCOUNTS_FILE must contain an array of test accounts");
}
const players = Number(__ENV.PLAYERS ?? accounts?.length ?? 20);
const stake = __ENV.STAKE || "1000";
const jsonHeaders = { "Content-Type": "application/json" };
const acceptedBets = new Counter("race_bets_accepted");
const observedSettlements = new Counter("race_settlements_observed");
const betDuration = new Trend("race_bet_duration", true);

if (!Number.isInteger(players) || players < 1 || players > 200) {
  throw new Error("PLAYERS must be an integer between 1 and 200");
}
if (accounts && accounts.length < players) {
  throw new Error("ACCOUNTS_FILE must contain at least PLAYERS entries");
}
if (!accounts && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(api)) {
  throw new Error("Use pre-funded test accounts via ACCOUNTS_FILE outside local Compose");
}

export const options = {
  setupTimeout: "3m",
  scenarios: {
    shared_race: {
      executor: "per-vu-iterations",
      vus: players,
      iterations: 1,
      maxDuration: "3m",
      gracefulStop: "0s",
    },
  },
  thresholds: {
    checks: ["rate==1"],
    http_req_failed: ["rate==0"],
    race_bets_accepted: [`count==${players}`],
    race_settlements_observed: [`count==${players}`],
  },
};

function authorization(token) {
  return { Authorization: `Bearer ${token}` };
}

function requireStatus(response, status, action) {
  if (response.status !== status) throw new Error(`${action} returned HTTP ${response.status}`);
}

export function setup() {
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const tokens = [];
  for (let index = 0; index < players; index += 1) {
    const credentials = accounts?.[index] ?? {
      email: `load-races-${runId}-${index}@test.local`,
      password: `k6-local-${runId}`,
    };
    const action = accounts ? "login" : "register";
    const auth = http.post(`${api}/auth/${action}`, JSON.stringify(credentials), {
      headers: jsonHeaders,
    });
    requireStatus(auth, accounts ? 200 : 201, action);
    const token = auth.json("token");
    if (!accounts) {
      const deposit = http.post(`${api}/wallet/deposits`, JSON.stringify({ amount: "100000" }), {
        headers: {
          ...jsonHeaders,
          ...authorization(token),
          "Idempotency-Key": `race-load-fund-${runId}-${index}`,
        },
      });
      requireStatus(deposit, 201, "deposit");
    }
    tokens.push(token);
  }
  // Let every VU subscribe before choosing the first opening after the same server timestamp.
  const snapshot = http.get(`${api}/races/current`, { headers: authorization(tokens[0]) });
  requireStatus(snapshot, 200, "race snapshot");
  const opensAfter = Date.parse(snapshot.json("now")) + 5000;
  console.log(
    `Race load run ${runId}, ${players} players, opening after ${new Date(opensAfter).toISOString()}`,
  );
  return { tokens, opensAfter };
}

export default function ({ tokens, opensAfter }) {
  const player = exec.vu.idInTest;
  const headers = authorization(tokens[player - 1]);
  let roundId;
  let accepted = false;
  let streamFailed = false;
  const transitions = [];

  const stream = sse.open(`${api}/races/stream`, { headers, timeout: "2m" }, (client) => {
    // Older k6 versions map exported Go methods and fields to lowercase JS names.
    const on = (client.on ?? client.On).bind(client);
    const close = (client.close ?? client.Close).bind(client);
    on("error", () => {
      streamFailed = true;
    });
    on("event", (message) => {
      const data = message.data ?? message.Data;
      if (!data) return;
      const event = JSON.parse(data);
      if (!roundId && event.type === "opened" && Date.parse(event.round.opensAt) >= opensAfter) {
        roundId = event.round.id;
        if (player === 1) console.log(`Race round ${roundId}`);
        const bet = http.post(
          `${api}/games/races/bets`,
          JSON.stringify({ roundId, animal: (player - 1) % 5, stake }),
          {
            headers: {
              ...jsonHeaders,
              ...headers,
              "Idempotency-Key": `race-load-${roundId}`,
            },
            tags: { name: "place_race_bet" },
          },
        );
        betDuration.add(bet.timings.duration);
        accepted = bet.status === 201 && bet.json("roundId") === roundId;
        acceptedBets.add(accepted ? 1 : 0);
      } else if (roundId && event.roundId === roundId) {
        transitions.push(event.type);
        if (event.type === "settled") close();
      }
    });
  });

  const lifecycleComplete = transitions.join(",") === "closed,result,settled";
  observedSettlements.add(lifecycleComplete ? 1 : 0);
  check(stream, {
    "SSE subscription succeeded": (response) =>
      (response?.status ?? response?.Status) === 200 && !streamFailed,
    "bet was accepted for this round": () => accepted,
    "race closed, resolved and settled over SSE": () => lifecycleComplete,
  });
}
