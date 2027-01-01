import type {
  AuthResponse,
  BackofficeActivityDetail,
  BackofficeActivityQueryInput,
  BackofficeActivityResponse,
  BackofficeOperationsResponse,
  BackofficeResults,
  BackofficeRoundDetail,
  BalanceResponse,
  BlackjackActionRequest,
  BlackjackActionResponse,
  BlackjackCurrentResponse,
  BlackjackHistoryResponse,
  BlackjackStartRequest,
  BlackjackStartResponse,
  ChickenRoadCashoutRequest,
  ChickenRoadCashoutResponse,
  ChickenRoadCurrentResponse,
  ChickenRoadHistoryResponse,
  ChickenRoadStartRequest,
  ChickenRoadStartResponse,
  ChickenRoadStepRequest,
  ChickenRoadStepResponse,
  CrashBetRequest,
  CrashBetResponse,
  CrashCashoutResponse,
  CrashCurrentResponse,
  CrashEvent,
  CrashGame,
  CrashHistoryResponse,
  CurrentRaceResponse,
  DepositRequest,
  DepositResponse,
  ErrorCode,
  LoginRequest,
  RaceBetRequest,
  RaceBetResponse,
  RaceEvent,
  RaceRound,
  RegisterRequest,
  RotateSeedPairResponse,
  RouletteBetRequest,
  RouletteBetResponse,
  SeedPairResponse,
  SetClientSeedRequest,
  SetClientSeedResponse,
  TransactionHistoryQueryInput,
  TransactionHistoryResponse,
} from "@casino/shared";

/** Error raised by every `ApiClient` implementation. `status` is 0 for network failures. */
export class ApiError extends Error {
  readonly code: ErrorCode | "network" | "invalid_response";
  readonly status: number;

  constructor(code: ApiError["code"], message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

/**
 * The single interface screens use to talk to the backend. Module tickets
 * (#9, #10, #12) only swap the mock for HTTP behavior; the screens' calls
 * never change.
 */
export interface ApiClient {
  /** True when backed by the in-memory/localStorage demo client (no backend URL configured). */
  readonly isDemo?: boolean;
  register(body: RegisterRequest): Promise<AuthResponse>;
  login(body: LoginRequest): Promise<AuthResponse>;
  getBackofficeResults(date: string): Promise<BackofficeResults>;
  listBackofficeActivity(query: BackofficeActivityQueryInput): Promise<BackofficeActivityResponse>;
  getBackofficeActivity(id: string): Promise<BackofficeActivityDetail>;
  getBackofficeOperations(): Promise<BackofficeOperationsResponse>;
  getBackofficeRound(id: string): Promise<BackofficeRoundDetail>;
  getBalance(): Promise<BalanceResponse>;
  deposit(body: DepositRequest, idempotencyKey: string): Promise<DepositResponse>;
  listTransactions(query?: TransactionHistoryQueryInput): Promise<TransactionHistoryResponse>;
  placeRouletteBet(body: RouletteBetRequest, idempotencyKey: string): Promise<RouletteBetResponse>;
  getCurrentRace(): Promise<CurrentRaceResponse>;
  placeRaceBet(body: RaceBetRequest, idempotencyKey: string): Promise<RaceBetResponse>;
  /** One race round by id; it carries `serverSeed` and `result` once resolved. 404 if unknown. */
  getRaceRound(roundId: string): Promise<RaceRound>;
  /**
   * Subscribes to the live race events. `onStatus("connected")` fires on every (re)connection, and
   * the caller should re-fetch `getCurrentRace()` on each one after the first. Returns the function
   * that closes the stream; it is safe to call more than once.
   */
  watchRaces(
    onEvent: (event: RaceEvent) => void,
    onStatus?: (status: "connected" | "reconnecting") => void,
  ): () => void;
  /** The active seed pair: its hash is the one the next game will carry. */
  getSeedPair(): Promise<SeedPairResponse>;
  /**
   * Sets the client seed, which rotates the pair: the old server seed is revealed and a new pair
   * starts at nonce 0. 409 while a game drawn from the active pair is in progress.
   */
  setClientSeed(body: SetClientSeedRequest): Promise<SetClientSeedResponse>;
  /** Reveals the active server seed and starts a new pair with the same client seed; 409 as above. */
  rotateSeedPair(): Promise<RotateSeedPairResponse>;
  startChickenRoadGame(
    body: ChickenRoadStartRequest,
    idempotencyKey: string,
  ): Promise<ChickenRoadStartResponse>;
  stepChickenRoadGame(body: ChickenRoadStepRequest): Promise<ChickenRoadStepResponse>;
  cashOutChickenRoadGame(body: ChickenRoadCashoutRequest): Promise<ChickenRoadCashoutResponse>;
  getCurrentChickenRoadGame(): Promise<ChickenRoadCurrentResponse>;
  /** Latest finished games, newest first; the server defaults `limit` to 5 (max 20). */
  listChickenRoadHistory(query?: { limit?: number }): Promise<ChickenRoadHistoryResponse>;
  /** Starts a hand; a natural on either side answers it already settled. */
  startBlackjackHand(
    body: BlackjackStartRequest,
    idempotencyKey: string,
  ): Promise<BlackjackStartResponse>;
  /** Plays one action at its `index`; repeating an index replays it. */
  playBlackjackAction(body: BlackjackActionRequest): Promise<BlackjackActionResponse>;
  getCurrentBlackjackHand(): Promise<BlackjackCurrentResponse>;
  /** Latest settled hands, newest first; the server defaults `limit` to 5 (max 20). */
  listBlackjackHistory(query?: { limit?: number }): Promise<BlackjackHistoryResponse>;
  /** The current round of a Crash game, the caller's bet in it and the server clock. */
  getCurrentCrash(game: CrashGame): Promise<CrashCurrentResponse>;
  placeCrashBet(
    game: CrashGame,
    body: CrashBetRequest,
    idempotencyKey: string,
  ): Promise<CrashBetResponse>;
  /** Cashes a bet out; the server decides the multiplier with its own clock. */
  cashOutCrash(game: CrashGame, betId: string): Promise<CrashCashoutResponse>;
  /**
   * Subscribes to a Crash game's live events. `onStatus("connected")` fires on every (re)connection,
   * and the caller should re-fetch `getCurrentCrash(game)` on each one after the first. Returns the
   * function that closes the stream; it is safe to call more than once.
   */
  watchCrash(
    game: CrashGame,
    onEvent: (event: CrashEvent) => void,
    onStatus?: (status: "connected" | "reconnecting") => void,
  ): () => void;
  /** Latest finished rounds of a Crash game, newest first; the server defaults `limit` to 20 (max 50). */
  listCrashHistory(game: CrashGame, query?: { limit?: number }): Promise<CrashHistoryResponse>;
}
