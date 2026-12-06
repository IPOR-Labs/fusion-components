import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { type Client, erc4626Abi } from "viem";
import { simulateContract } from "viem/actions";
import { useAccount, usePublicClient, useReadContract } from "wagmi";
import { plasmaVaultAbi } from "../../abi/plasma-vault.abi";
import { withdrawManagerAbi } from "../../abi/withdraw-manager.abi";
import { parseAmount } from "../deposit/deposit-step";
import { useGates } from "../gates/use-gates";
import { useOverviewData } from "../overview/use-overview-data";
import { usePositionData } from "../position/use-position-data";
import { useScopedRefetch } from "../reads/scoped-refetch";
import { useContractWrite } from "../transactions/use-contract-write";
import { useVault } from "../vault-input/vault-context";
import { useWalletChain } from "../wallet/use-wallet-chain";
import type { WithdrawData } from "./withdraw-context";
import {
	findMaxInstantWithdraw,
	hasOpenRequest,
	instantWithdrawSummary,
} from "./withdraw-step";

/** Reads what the withdraw form needs and returns its actions. Position,
 *  overview and gate reads are shared with their views (same query keys). */
export function useWithdrawData(): WithdrawData {
	const { chainId, address: vault } = useVault();
	const { address: account } = useAccount();
	const { wrongNetwork } = useWalletChain();
	const overviewData = useOverviewData();
	const positionData = usePositionData();
	const gatesData = useGates();
	const client = usePublicClient({ chainId });
	const [amountText, setAmountText] = useState("");

	const overview =
		overviewData.status === "ready" ? overviewData.overview : undefined;
	const position =
		positionData.status === "ready" ? positionData.position : undefined;
	const amount = overview
		? parseAmount(amountText, overview.assetDecimals)
		: undefined;

	// The key names the chain, vault and account, so the scoped refetch after
	// a withdraw reruns the search. Shares go in as text: query keys are JSON.
	const maxInstant = useQuery({
		queryKey: [
			"max-instant-withdraw",
			{ chainId, vault, account, shares: position?.shares.toString() },
		],
		queryFn: () => {
			if (!client || !account || !position) throw new Error("Not ready");
			// The search needs pass or fail only; the small ERC-4626 ABI keeps
			// viem's types simple.
			const call = { account, address: vault, abi: erc4626Abi } as const;
			return findMaxInstantWithdraw({
				balance: position.value,
				simulateRedeemAll: () =>
					simulateContract(client as Client, {
						...call,
						functionName: "redeem",
						args: [position.shares, account, account],
					}),
				simulateWithdraw: (assets) =>
					simulateContract(client as Client, {
						...call,
						functionName: "withdraw",
						args: [assets, account, account],
					}),
			});
		},
		enabled: client !== undefined && account !== undefined && !!position,
		retry: false,
	});

	const withdrawManager = overview?.withdrawManager ?? undefined;
	const requestInfo = useReadContract({
		chainId,
		address: withdrawManager,
		abi: withdrawManagerAbi,
		functionName: "requestInfo",
		args: account && [account],
		query: { enabled: withdrawManager !== undefined && !!account },
	});
	// A partial request asks for the amount's shares; Max asks for every share.
	const partialRequest =
		withdrawManager !== undefined &&
		amount !== undefined &&
		amount > 0n &&
		amount !== position?.value;
	// An instant partial withdraw with a fee also needs the amount's net
	// shares, to tell the fee shares from `previewWithdraw`'s gross shares.
	const partialInstant =
		amount !== undefined &&
		amount > 0n &&
		amount <= (position?.value ?? 0n) &&
		amount !== position?.value &&
		(overview?.withdrawFee ?? 0n) > 0n;
	const amountShares = useReadContract({
		chainId,
		address: vault,
		abi: plasmaVaultAbi,
		functionName: "convertToShares",
		args: [amount ?? 0n],
		query: { enabled: partialRequest || partialInstant },
	});
	const grossShares = useReadContract({
		chainId,
		address: vault,
		abi: plasmaVaultAbi,
		functionName: "previewWithdraw",
		args: [amount ?? 0n],
		query: { enabled: partialInstant },
	});
	const feeShares =
		amount !== undefined &&
		amountShares.data !== undefined &&
		grossShares.data !== undefined
			? instantWithdrawSummary({
					amount,
					grossShares: grossShares.data,
					netShares: amountShares.data,
				}).feeShares
			: null;
	const feeValue = useReadContract({
		chainId,
		address: vault,
		abi: plasmaVaultAbi,
		functionName: "convertToAssets",
		args: [feeShares ?? 0n],
		query: { enabled: partialInstant && feeShares !== null },
	});

	const refetch = useScopedRefetch({ chainId, vault, account });
	const { state: tx, write } = useContractWrite({
		units: overview && {
			assetDecimals: overview.assetDecimals,
			assetSymbol: overview.assetSymbol,
			shareDecimals: overview.shareDecimals,
		},
		onConfirmed: () => {
			setAmountText("");
			refetch();
		},
	});

	const failed = [
		maxInstant,
		requestInfo,
		amountShares,
		grossShares,
		feeValue,
	].filter((query) => query.isError);
	const firstError = failed[0]?.error;
	// The raw error goes to the console only; the view shows plain text.
	useEffect(() => {
		if (firstError) console.error(firstError);
	}, [firstError]);

	if (!account) return { status: "no-wallet" };
	if (overviewData.status === "error") return overviewData;
	if (positionData.status === "error") return positionData;
	if (gatesData.status === "error") return gatesData;
	if (failed.length > 0)
		return {
			status: "error",
			retry: () => {
				for (const query of failed) query.refetch();
			},
		};
	if (
		!overview ||
		!position ||
		gatesData.status !== "ready" ||
		(withdrawManager !== undefined && requestInfo.data === undefined)
	)
		return { status: "loading" };

	const requestShares = partialRequest ? amountShares.data : position.shares;
	const nowSeconds = BigInt(Math.floor(Date.now() / 1000));

	return {
		status: "ready",
		asset: { symbol: overview.assetSymbol, decimals: overview.assetDecimals },
		shares: position.shares,
		value: position.value,
		maxInstant: maxInstant.data,
		feeRate: overview.withdrawFee ?? 0n,
		instantFee:
			partialInstant && feeShares !== null && feeValue.data !== undefined
				? { shares: feeShares, value: feeValue.data }
				: undefined,
		hasWithdrawManager: withdrawManager !== undefined,
		requestFeeRate: overview.requestFee ?? 0n,
		shareDecimals: overview.shareDecimals,
		openRequest:
			requestInfo.data && hasOpenRequest(requestInfo.data, nowSeconds)
				? requestInfo.data.shares
				: null,
		amountText,
		setAmountText,
		amount,
		wrongNetwork,
		gates: {
			withdraw: gatesData.gates.withdraw,
			redeem: gatesData.gates.redeem,
			request: gatesData.gates.request,
		},
		tx,
		withdraw: () =>
			write({
				chainId,
				address: vault,
				abi: plasmaVaultAbi,
				functionName: "withdraw",
				args: [amount ?? 0n, account, account],
			}),
		redeem: () =>
			write({
				chainId,
				address: vault,
				abi: plasmaVaultAbi,
				functionName: "redeem",
				args: [position.shares, account, account],
			}),
		request:
			withdrawManager === undefined || requestShares === undefined
				? undefined
				: () =>
						write({
							chainId,
							address: withdrawManager,
							abi: withdrawManagerAbi,
							functionName: "requestShares",
							args: [requestShares],
						}),
	};
}
