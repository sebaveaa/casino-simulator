import type { WalletService } from "../wallet/wallet-service";

/**
 * What one settlement batch did. `processed: false` means the round was not taken: another
 * transaction holds its row (`FOR UPDATE SKIP LOCKED`) or it is no longer `resolved`. The worker
 * loop only needs `roundSettled`; the backoffice retry (#88) reports all of it.
 */
export type SettlementBatch =
  | { processed: false }
  | { processed: true; settledBets: number; roundSettled: boolean };

/** What a batch needs: the ledger and, in tests, a smaller batch. */
export type SettlementDeps = {
  wallet: WalletService;
  /** Overrides the game's `SETTLEMENT_BATCH_SIZE`; tests use a small one. */
  settlementBatchSize?: number;
};
