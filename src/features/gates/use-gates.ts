import { useQuery } from "@tanstack/react-query";
import { useEffect, useReducer } from "react";
import {
	type Address,
	getAddress,
	isAddressEqual,
	toHex,
	zeroAddress,
} from "viem";
import {
	useAccount,
	usePublicClient,
	useReadContract,
	useReadContracts,
} from "wagmi";
import { accessManagerAbi } from "../../abi/access-manager.abi";
import { externalStateExecutorAbi } from "../../abi/external-state-executor.abi";
import { plasmaVaultAbi } from "../../abi/plasma-vault.abi";
import { universalReaderPrehooksInfoAbi } from "../../abi/universal-reader-prehooks-info.abi";
import { useVault } from "../vault-input/vault-context";
import {
	EXTERNAL_STATE_SLOTS,
	type ExternalStateExecutor,
	type ExternalStateStatus,
	getExternalStateStatus,
} from "./external-state";
import {
	ACTION_SELECTORS,
	type Gates,
	getGates,
	onUnlock,
	PUBLIC_ROLE,
} from "./gates";
import {
	EXTERNAL_STATE_PREHOOK_ADDRESSES,
	PREHOOKS_READER_ADDRESSES,
} from "./gates.addresses";

export type GatesData =
	| { status: "loading" }
	| { status: "error"; retry: () => void }
	| { status: "ready"; gates: Gates };

/** Reads every gate of the current vault and account in two multicall rounds,
 *  plus the deposit role check on a private vault and the External State
 *  market only when the vault registers its pre-hook. */
export function useGates(): GatesData {
	const { chainId, address: vault } = useVault();
	const { address: account } = useAccount();
	const user = account ?? zeroAddress;

	// Round 1: the access manager address and the vault's pre-hooks.
	const vaultReads = useReadContracts({
		allowFailure: false,
		contracts: [
			{
				chainId,
				address: vault,
				abi: plasmaVaultAbi,
				functionName: "getAccessManagerAddress",
			},
			{
				chainId,
				address: PREHOOKS_READER_ADDRESSES[chainId],
				abi: universalReaderPrehooksInfoAbi,
				functionName: "getPreHooksInfo",
				args: [vault],
			},
		],
	});
	const [accessManager, prehooks] = vaultReads.data ?? [];

	// Round 2: the access manager's gates for this vault and account.
	const manager = {
		chainId,
		address: accessManager,
		abi: accessManagerAbi,
	} as const;
	const accessReads = useReadContracts({
		allowFailure: false,
		contracts: [
			{
				...manager,
				functionName: "getTargetFunctionRole",
				args: [vault, ACTION_SELECTORS.deposit],
			},
			{ ...manager, functionName: "getAccountLockTime", args: [user] },
			{ ...manager, functionName: "isTargetClosed", args: [vault] },
		],
		query: { enabled: accessManager !== undefined },
	});
	const depositRole = accessReads.data?.[0];
	// The lock is judged with the clock below, so rerender when it ends.
	const lockTime = accessReads.data?.[1];
	const [, rerender] = useReducer((count: number) => count + 1, 0);
	useEffect(
		() => (lockTime === undefined ? undefined : onUnlock(lockTime, rerender)),
		[lockTime],
	);
	const isPrivate = depositRole !== undefined && depositRole !== PUBLIC_ROLE;

	// Round 3, private vaults only: does the account hold the deposit role.
	const roleRead = useReadContract({
		...manager,
		functionName: "hasRole",
		args: [depositRole ?? PUBLIC_ROLE, user],
		query: { enabled: isPrivate },
	});

	const externalStatePrehook = EXTERNAL_STATE_PREHOOK_ADDRESSES[chainId];
	const usesExternalState =
		externalStatePrehook !== undefined &&
		(prehooks ?? []).some((prehook) =>
			isAddressEqual(prehook.implementation, externalStatePrehook),
		);
	const client = usePublicClient({ chainId });
	const externalState = useQuery({
		queryKey: ["external-state", { chainId, vault }],
		queryFn: () => readExternalState(client, vault),
		enabled: usesExternalState && client !== undefined,
	});

	const queries = [vaultReads, accessReads, roleRead, externalState];
	const failed = queries.filter((query) => query.isError);
	const firstError = failed[0]?.error;

	// The raw error goes to the console only; the view shows plain text.
	useEffect(() => {
		if (firstError) console.error(firstError);
	}, [firstError]);

	if (failed.length > 0) {
		return {
			status: "error",
			retry: () => {
				for (const query of failed) query.refetch();
			},
		};
	}
	if (
		prehooks === undefined ||
		accessReads.data === undefined ||
		depositRole === undefined ||
		(isPrivate && roleRead.data === undefined) ||
		(usesExternalState && externalState.data === undefined)
	)
		return { status: "loading" };

	const [, accountLockTime, closed] = accessReads.data;
	return {
		status: "ready",
		gates: getGates({
			chainId,
			depositRole,
			// getGates ignores it on a public vault.
			whitelisted: roleRead.data?.[0] ?? false,
			lockTime: accountLockTime,
			now: BigInt(Math.floor(Date.now() / 1000)),
			closed,
			prehooks,
			externalState: externalState.data,
		}),
	};
}

const ADDRESS_MASK = (1n << 160n) - 1n;

/** The vault's External State storage (no getter, so read by slot) and its
 *  executor's report state, judged at the latest block's time as the pre-hook
 *  judges it. */
async function readExternalState(
	client: ReturnType<typeof usePublicClient>,
	vault: Address,
): Promise<ExternalStateStatus> {
	if (!client) throw new Error("No client for the vault's chain");
	const block = await client.getBlock({ blockTag: "latest" });
	const readSlot = async (slot: bigint) =>
		BigInt(
			(await client.getStorageAt({
				address: vault,
				slot: toHex(slot, { size: 32 }),
				blockNumber: block.number,
			})) ?? "0x0",
		);
	const [executorWord, lastTotalBalance, lastCheckedWatermark, paused] =
		await Promise.all([
			readSlot(EXTERNAL_STATE_SLOTS.executor),
			readSlot(EXTERNAL_STATE_SLOTS.lastTotalBalance),
			readSlot(EXTERNAL_STATE_SLOTS.lastCheckedWatermark),
			readSlot(EXTERNAL_STATE_SLOTS.paused),
		]);
	const executorAddress = getAddress(
		toHex(executorWord & ADDRESS_MASK, { size: 20 }),
	);
	const executor =
		executorAddress === zeroAddress ? undefined : executorAddress;

	let executorState: ExternalStateExecutor | undefined;
	if (executor !== undefined) {
		const contract = { address: executor, abi: externalStateExecutorAbi };
		const [oldestUpdateTimestamp, stalenessMax, snapshot] =
			await client.multicall({
				allowFailure: false,
				blockNumber: block.number,
				contracts: [
					{ ...contract, functionName: "getOldestUpdateTimestamp" },
					{ ...contract, functionName: "stalenessMax" },
					{ ...contract, functionName: "getBalanceFuseSnapshot" },
				],
			});
		const [totalBalance, bigChangeBps, watermark] = snapshot;
		executorState = {
			oldestUpdateTimestamp,
			stalenessMax,
			totalBalance,
			bigChangeBps,
			watermark,
		};
	}

	return getExternalStateStatus({
		storage: {
			executor,
			lastTotalBalance,
			lastCheckedWatermark,
			paused: paused !== 0n,
		},
		executorState,
		nowSeconds: block.timestamp,
	});
}
