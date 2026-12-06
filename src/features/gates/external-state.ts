import type { Address } from "viem";

/** The vault's `ExternalStateStorage` (read from its storage slots). */
export interface ExternalStateStorage {
	/** Undefined until the market's executor is deployed. */
	executor: Address | undefined;
	lastTotalBalance: bigint;
	/** Compare only with the executor's `watermark`. */
	lastCheckedWatermark: bigint;
	paused: boolean;
}

/** The executor's report freshness and big-change inputs. */
export interface ExternalStateExecutor {
	/** Unix seconds of the oldest report; 0 before the first one. */
	oldestUpdateTimestamp: bigint;
	stalenessMax: bigint;
	totalBalance: bigint;
	bigChangeBps: bigint;
	watermark: bigint;
}

export type ExternalStateStatus =
	| { kind: "open" }
	| { kind: "stale"; lastReportAt: bigint; stalenessMax: bigint }
	| { kind: "big-change-pending"; bigChangeBps: bigint }
	| { kind: "paused" }
	| { kind: "not-deployed" };

/** ERC-7201 base slot of `ExternalStateStorage` (ipor-fusion
 *  `ExternalStateExecutorStorageLib`); fields follow in struct order. */
const BASE_SLOT =
	0x1781023874512ec457c16827ad102f41a5c5ce1cd7ba8aa8fcd2da52541d8a00n;
export const EXTERNAL_STATE_SLOTS = {
	executor: BASE_SLOT,
	lastTotalBalance: BASE_SLOT + 1n,
	lastCheckedWatermark: BASE_SLOT + 2n,
	paused: BASE_SLOT + 3n,
} as const;

const abs = (value: bigint) => (value < 0n ? -value : value);

/** What `ExternalStatePausePreHook.run` would decide, with its checks in its
 *  order: executor deployed, pause flag, unconfirmed big change, staleness.
 *  Ported from the IPOR Fusion SDK (`get-external-state-status.ts`). */
export function getExternalStateStatus({
	storage,
	executorState,
	nowSeconds,
}: {
	storage: ExternalStateStorage;
	executorState: ExternalStateExecutor | undefined;
	nowSeconds: bigint;
}): ExternalStateStatus {
	if (storage.executor === undefined || executorState === undefined)
		return { kind: "not-deployed" };
	if (storage.paused) return { kind: "paused" };

	const { lastTotalBalance, lastCheckedWatermark } = storage;
	const { totalBalance, bigChangeBps, watermark, stalenessMax } = executorState;
	if (
		watermark !== lastCheckedWatermark &&
		lastTotalBalance !== 0n &&
		(abs(totalBalance - lastTotalBalance) * 10_000n) / lastTotalBalance >
			bigChangeBps
	)
		return { kind: "big-change-pending", bigChangeBps };

	const oldest = executorState.oldestUpdateTimestamp;
	if (oldest !== 0n && nowSeconds - oldest > stalenessMax)
		return { kind: "stale", lastReportAt: oldest, stalenessMax };

	return { kind: "open" };
}
