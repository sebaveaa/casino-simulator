import {
  type BackofficeActivityDetail,
  type BackofficeActivityItem,
  type BackofficeActivityQueryInput,
  type BackofficeActivityResponse,
  type BackofficeOperationsResponse,
  type BackofficeResultGame,
  type BackofficeResults,
  type BackofficeRoundDetail,
  currentBusinessDate,
  type OperationalRound,
  type Transaction,
} from "@casino/shared";

const DEMO_USER_ID = "00000000-0000-4000-8000-000000000001";
const PLAYER_TWO_ID = "00000000-0000-4000-8000-000000000002";

const SEEDED_ROUNDS: {
  id: string;
  game: OperationalRound["game"];
  status: OperationalRound["status"];
  overdue: boolean;
  minutesAgo: number;
}[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    game: "races",
    status: "open",
    overdue: false,
    minutesAgo: 1,
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    game: "dino-crash",
    status: "resolved",
    overdue: false,
    minutesAgo: 3,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    game: "aviator",
    status: "settled",
    overdue: false,
    minutesAgo: 8,
  },
  {
    id: "20000000-0000-4000-8000-000000000004",
    game: "races",
    status: "resolved",
    overdue: true,
    minutesAgo: 14,
  },
];

const SEEDED_RESULTS: {
  game: BackofficeResultGame;
  settledBets: number;
  stake: bigint;
  payout: bigint;
}[] = [
  { game: "roulette", settledBets: 42, stake: 185000n, payout: 162000n },
  { game: "races", settledBets: 28, stake: 120000n, payout: 99000n },
  { game: "blackjack", settledBets: 34, stake: 160000n, payout: 152500n },
  { game: "chicken-road", settledBets: 21, stake: 64000n, payout: 51200n },
  { game: "dino-crash", settledBets: 37, stake: 145000n, payout: 118400n },
  { game: "aviator", settledBets: 31, stake: 112000n, payout: 121600n },
];

const SEEDED_HOURS: { hour: number; net: bigint }[] = [
  { hour: 8, net: 18000n },
  { hour: 10, net: -6500n },
  { hour: 12, net: 24000n },
  { hour: 14, net: 14200n },
  { hour: 16, net: -9800n },
  { hour: 18, net: 29400n },
  { hour: 20, net: 12000n },
];

interface SeededActivity {
  id: string;
  type: "bet" | "payout" | "deposit";
  amount: string;
  betId: string | null;
  userId: string;
  game: BackofficeResultGame | null;
  roundId: string | null;
  minutesAgo: number;
}

const SEEDED_ACTIVITY: SeededActivity[] = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    type: "deposit",
    amount: "100000",
    betId: null,
    userId: DEMO_USER_ID,
    game: null,
    roundId: null,
    minutesAgo: 45,
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    type: "bet",
    amount: "-5000",
    betId: "30000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    game: "roulette",
    roundId: null,
    minutesAgo: 32,
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    type: "payout",
    amount: "10000",
    betId: "30000000-0000-4000-8000-000000000001",
    userId: DEMO_USER_ID,
    game: "roulette",
    roundId: null,
    minutesAgo: 32,
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    type: "bet",
    amount: "-4000",
    betId: "30000000-0000-4000-8000-000000000002",
    userId: PLAYER_TWO_ID,
    game: "races",
    roundId: "20000000-0000-4000-8000-000000000004",
    minutesAgo: 15,
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    type: "bet",
    amount: "-2500",
    betId: "30000000-0000-4000-8000-000000000003",
    userId: PLAYER_TWO_ID,
    game: "dino-crash",
    roundId: "20000000-0000-4000-8000-000000000002",
    minutesAgo: 4,
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    type: "bet",
    amount: "-3000",
    betId: "30000000-0000-4000-8000-000000000004",
    userId: PLAYER_TWO_ID,
    game: "aviator",
    roundId: "20000000-0000-4000-8000-000000000003",
    minutesAgo: 9,
  },
  {
    id: "10000000-0000-4000-8000-000000000007",
    type: "payout",
    amount: "6750",
    betId: "30000000-0000-4000-8000-000000000004",
    userId: PLAYER_TWO_ID,
    game: "aviator",
    roundId: "20000000-0000-4000-8000-000000000003",
    minutesAgo: 8,
  },
  {
    id: "10000000-0000-4000-8000-000000000008",
    type: "bet",
    amount: "-2000",
    betId: "30000000-0000-4000-8000-000000000005",
    userId: DEMO_USER_ID,
    game: "blackjack",
    roundId: null,
    minutesAgo: 2,
  },
  {
    id: "10000000-0000-4000-8000-000000000009",
    type: "payout",
    amount: "4000",
    betId: "30000000-0000-4000-8000-000000000005",
    userId: DEMO_USER_ID,
    game: "blackjack",
    roundId: null,
    minutesAgo: 2,
  },
];

function isoAgo(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function toOperationalRound(seed: (typeof SEEDED_ROUNDS)[number]): OperationalRound {
  const opensAt = isoAgo(seed.minutesAgo + 1);
  const closesAt = isoAgo(seed.minutesAgo);
  const resolvedAt = seed.status === "resolved" || seed.status === "settled" ? closesAt : null;
  const settledAt = seed.status === "settled" ? isoAgo(Math.max(0, seed.minutesAgo - 1)) : null;
  return {
    id: seed.id,
    game: seed.game,
    status: seed.status,
    opensAt,
    closesAt,
    resolvedAt,
    settledAt,
    expectedNextAt: seed.status === "settled" ? null : isoAgo(Math.max(0, seed.minutesAgo - 1)),
    overdue: seed.overdue,
  };
}

function activityItems(transactions: readonly Transaction[]): BackofficeActivityItem[] {
  const live: BackofficeActivityItem[] = transactions
    .filter(
      (tx): tx is Transaction & { type: "bet" | "payout" | "deposit" } => tx.type !== "withdrawal",
    )
    .map((tx) => ({
      id: tx.id,
      type: tx.type,
      amount: tx.amount,
      betId: tx.betId,
      occurredAt: tx.createdAt,
      userId: DEMO_USER_ID,
      game: tx.type === "deposit" ? null : "roulette",
      roundId: null,
    }));

  const seeded: BackofficeActivityItem[] = SEEDED_ACTIVITY.map((item) => ({
    id: item.id,
    type: item.type,
    amount: item.amount,
    betId: item.betId,
    occurredAt: isoAgo(item.minutesAgo),
    userId: item.userId,
    game: item.game,
    roundId: item.roundId,
  }));

  return [...live, ...seeded].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

export function buildMockBackofficeResults(
  date: string,
  transactions: readonly Transaction[],
): BackofficeResults {
  const isToday = date === currentBusinessDate();
  if (!isToday) {
    // Earlier dates show a lighter scaled snapshot so the date picker demonstrates updates.
    const byGame = SEEDED_RESULTS.slice(0, 4).map((row) => {
      const stake = row.stake / 2n;
      const payout = row.payout / 2n;
      return {
        game: row.game,
        settledBets: Math.max(1, Math.floor(row.settledBets / 2)),
        stake: stake.toString(),
        payout: payout.toString(),
        net: (stake - payout).toString(),
      };
    });
    const totalStake = byGame.reduce((sum, row) => sum + BigInt(row.stake), 0n);
    const totalPayout = byGame.reduce((sum, row) => sum + BigInt(row.payout), 0n);
    const totalBets = byGame.reduce((sum, row) => sum + row.settledBets, 0);
    return {
      date,
      total: {
        settledBets: totalBets,
        stake: totalStake.toString(),
        payout: totalPayout.toString(),
        net: (totalStake - totalPayout).toString(),
      },
      byGame,
      byHour: SEEDED_HOURS.slice(0, 5).map((h) => ({ hour: h.hour, net: (h.net / 2n).toString() })),
    };
  }

  let liveStake = 0n;
  let livePayout = 0n;
  let liveBets = 0;
  for (const tx of transactions) {
    if (tx.type === "bet") {
      const amount = BigInt(tx.amount);
      liveStake += amount < 0n ? -amount : amount;
      liveBets += 1;
    } else if (tx.type === "payout") {
      livePayout += BigInt(tx.amount);
    }
  }

  const byGame = SEEDED_RESULTS.map((row) => {
    const stake = row.game === "roulette" ? row.stake + liveStake : row.stake;
    const payout = row.game === "roulette" ? row.payout + livePayout : row.payout;
    const settledBets = row.game === "roulette" ? row.settledBets + liveBets : row.settledBets;
    return {
      game: row.game,
      settledBets,
      stake: stake.toString(),
      payout: payout.toString(),
      net: (stake - payout).toString(),
    };
  });

  const totalStake = byGame.reduce((sum, row) => sum + BigInt(row.stake), 0n);
  const totalPayout = byGame.reduce((sum, row) => sum + BigInt(row.payout), 0n);
  const totalBets = byGame.reduce((sum, row) => sum + row.settledBets, 0);
  const liveNet = liveStake - livePayout;

  const byHour = SEEDED_HOURS.map((h, idx) => ({
    hour: h.hour,
    net: (idx === SEEDED_HOURS.length - 1 ? h.net + liveNet : h.net).toString(),
  }));

  return {
    date,
    total: {
      settledBets: totalBets,
      stake: totalStake.toString(),
      payout: totalPayout.toString(),
      net: (totalStake - totalPayout).toString(),
    },
    byGame,
    byHour,
  };
}

export function buildMockBackofficeActivityList(
  query: BackofficeActivityQueryInput,
  transactions: readonly Transaction[],
): BackofficeActivityResponse {
  const date = query.date ?? currentBusinessDate();
  const limit = Number(query.limit ?? 25);
  const all = activityItems(transactions);
  const startIndex = query.cursor ? all.findIndex((item) => item.id === query.cursor) + 1 : 0;
  const items = all.slice(startIndex, startIndex + limit);
  const nextCursor = startIndex + limit < all.length ? (items.at(-1)?.id ?? null) : null;
  return { date, items, nextCursor };
}

export function buildMockBackofficeActivityDetail(
  id: string,
  transactions: readonly Transaction[],
): BackofficeActivityDetail | null {
  const item = activityItems(transactions).find((entry) => entry.id === id);
  if (!item) return null;
  const raw = BigInt(item.amount);
  const stake = raw < 0n ? (-raw).toString() : item.type === "payout" ? "5000" : "100";
  return {
    ...item,
    bet:
      item.betId === null
        ? null
        : {
            status: "settled",
            stake,
            payout: item.type === "payout" ? item.amount : "0",
            createdAt: item.occurredAt,
            settledAt: item.occurredAt,
          },
  };
}

export function buildMockBackofficeOperations(
  transactions: readonly Transaction[],
): BackofficeOperationsResponse {
  const liveBets = transactions.filter((tx) => tx.type === "bet").length;
  return {
    acceptedBetsLastFiveMinutes: 18 + liveBets,
    roundsAwaitingSettlement: 2,
    pendingBets: [
      {
        id: "30000000-0000-4000-8000-000000000002",
        userId: PLAYER_TWO_ID,
        game: "races",
        roundId: "20000000-0000-4000-8000-000000000004",
        status: "pending",
        stake: "4000",
        payout: null,
        createdAt: isoAgo(15),
      },
    ],
    overdueRounds: SEEDED_ROUNDS.filter((r) => r.overdue).map(toOperationalRound),
    agingIndividualGames: [],
    limit: 50,
  };
}

export function buildMockBackofficeRoundDetail(id: string): BackofficeRoundDetail | null {
  const round = SEEDED_ROUNDS.find((r) => r.id === id);
  if (!round) return null;
  const bets = SEEDED_ACTIVITY.filter((a) => a.roundId === id && a.type === "bet").map((a) => ({
    id: a.betId ?? a.id,
    userId: a.userId,
    game: a.game ?? "races",
    roundId: id,
    status: (round.status === "settled" ? "settled" : "pending") as "settled" | "pending",
    stake: a.amount.replace("-", ""),
    payout: round.status === "settled" ? "6750" : null,
    createdAt: isoAgo(a.minutesAgo),
  }));
  return { round: toOperationalRound(round), bets, limit: 50 };
}
