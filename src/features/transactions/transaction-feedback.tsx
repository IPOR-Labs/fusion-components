import type { TransactionStep } from "./run-transaction";
import type { TransactionState } from "./use-contract-write";

const STEP_TEXT: Record<TransactionStep, string> = {
	simulate: "Checking the transaction…",
	wallet: "Confirm in your wallet…",
	receipt: "Waiting for confirmation…",
};

/** Pending, success and failure text for one transaction. Wallet and RPC
 *  text only ever renders as a text node. */
export function TransactionFeedback({ state }: { state: TransactionState }) {
	if (state.status === "idle") return null;
	if (state.status === "pending") {
		return (
			<p role="status" className="text-sm">
				{STEP_TEXT[state.step]}
			</p>
		);
	}
	if (state.status === "success") {
		return (
			<p role="status" className="text-sm">
				{state.safe
					? "Submitted to your Safe. It runs once the owners sign and execute it."
					: "Transaction confirmed."}{" "}
				<span className="font-mono break-all">{state.hash}</span>
			</p>
		);
	}
	return (
		<p role="alert" className="text-sm text-danger">
			{state.message}
		</p>
	);
}
