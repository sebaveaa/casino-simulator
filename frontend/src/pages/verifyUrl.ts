export type VerifiableGame = "roulette" | "races" | "chicken-road" | "crash" | "blackjack";

export interface VerifyUrlParams {
  game: VerifiableGame;
  serverSeedHash?: string;
  serverSeed?: string;
  clientSeed?: string;
  nonce?: number;
  roundId?: string;
  cardOffset?: number;
}

/** Builds a `/verify?...` link pre-filled with the fairness data from a game or round. */
export function buildVerifyUrl(params: VerifyUrlParams): string {
  const search = new URLSearchParams();
  search.set("game", params.game);
  if (params.serverSeedHash) search.set("serverSeedHash", params.serverSeedHash);
  if (params.serverSeed) search.set("serverSeed", params.serverSeed);
  if (params.clientSeed) search.set("clientSeed", params.clientSeed);
  if (params.nonce !== undefined) search.set("nonce", String(params.nonce));
  if (params.roundId) search.set("roundId", params.roundId);
  if (params.cardOffset !== undefined) search.set("cardOffset", String(params.cardOffset));
  return `/verify?${search.toString()}`;
}
