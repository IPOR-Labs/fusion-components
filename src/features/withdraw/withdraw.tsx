import { type FormEvent, useId } from "react";
import { formatUnits } from "viem";
import { GateNotice } from "../gates/gate-notice";
import { TransactionFeedback } from "../transactions/transaction-feedback";
import { SwitchChainButton } from "../wallet/switch-chain-button";
import { useWithdrawData } from "./use-withdraw-data";
import {
	useWithdraw,
	WithdrawContext,
	type WithdrawForm,
} from "./withdraw-context";
import {
	amountMinusFee,
	getWithdrawStep,
	type WithdrawStep,
} from "./withdraw-step";

/** The instant withdraw form fed by live reads. Needs a VaultProvider above
 *  it. */
export function Withdraw() {
	return (
		<WithdrawContext value={useWithdrawData()}>
			<WithdrawView />
		</WithdrawContext>
	);
}

export function WithdrawView() {
	const data = useWithdraw();

	return (
		<section aria-labelledby="withdraw-heading" className="flex flex-col gap-4">
			<h2 id="withdraw-heading" className="text-xl font-semibold">
				Withdraw
			</h2>
			{data.status === "no-wallet" && <p>Connect a wallet to withdraw.</p>}
			{data.status === "loading" && <p role="status">Loading your position…</p>}
			{data.status === "error" && (
				<div role="alert" className="flex flex-col items-start gap-2">
					<p className="text-danger">Could not read your position.</p>
					<button
						type="button"
						onClick={data.retry}
						className="rounded border border-border px-3 py-1"
					>
						Retry
					</button>
				</div>
			)}
			{data.status === "ready" && <WithdrawFormView form={data} />}
		</section>
	);
}

// A fee rate is 1e18 for 100%, so 16 decimals give percent.
const formatFee = (fee: bigint) => `${formatUnits(fee, 16)}%`;

function WithdrawFormView({ form }: { form: WithdrawForm }) {
	const inputId = useId();
	const reasonId = useId();
	const { asset } = form;
	const amount = (value: bigint) =>
		`${formatUnits(value, asset.decimals)} ${asset.symbol}`;

	const step = getWithdrawStep({
		amount: form.amount,
		value: form.value,
		maxInstant: form.maxInstant,
		hasWithdrawManager: form.hasWithdrawManager,
		hasOpenRequest: form.openRequest !== null,
	});
	const requesting = step.kind === "request";
	const pending = form.tx.status === "pending";
	const gate = requesting
		? form.gates.request
		: step.kind === "redeem"
			? form.gates.redeem
			: form.gates.withdraw;
	const gated = gate !== null;
	const enabled =
		step.kind === "redeem" ||
		step.kind === "withdraw" ||
		(requesting && form.request !== undefined);
	const reason = reasonText(step, amount);
	const feeRate = requesting ? form.requestFeeRate : form.feeRate;
	// A request and `redeem` take the fee out of the amount; an instant
	// `withdraw` pays the amount and burns the fee as extra shares (D48).
	const feeFromAmount = requesting || step.kind === "redeem";
	const summary =
		form.amount !== undefined && form.amount > 0n
			? feeFromAmount
				? amountMinusFee(form.amount, feeRate)
				: { fee: null, payout: form.amount }
			: undefined;
	const instantFee = feeFromAmount ? undefined : form.instantFee;
	// With a WithdrawManager, Max is the whole position: what the vault cannot
	// pay now goes to a request of every share.
	const max =
		!form.hasWithdrawManager &&
		form.maxInstant !== undefined &&
		form.maxInstant < form.value
			? form.maxInstant
			: form.value;

	const onSubmit = (event: FormEvent) => {
		event.preventDefault();
		if (gated) return;
		if (step.kind === "redeem") form.redeem();
		else if (step.kind === "withdraw") form.withdraw();
		else if (requesting) form.request?.();
	};

	return (
		<form
			aria-labelledby="withdraw-heading"
			onSubmit={onSubmit}
			className="flex flex-col gap-4"
		>
			<div className="flex flex-col gap-1">
				<label htmlFor={inputId}>Amount ({asset.symbol})</label>
				<div className="flex gap-2">
					<input
						id={inputId}
						name="amount"
						type="text"
						inputMode="decimal"
						autoComplete="off"
						placeholder="0.0"
						value={form.amountText}
						onChange={(event) => form.setAmountText(event.target.value)}
						aria-describedby={gated || reason ? reasonId : undefined}
						className="min-h-12 flex-1 rounded border border-border bg-transparent px-3"
					/>
					<button
						type="button"
						disabled={form.maxInstant === undefined}
						onClick={() => form.setAmountText(formatUnits(max, asset.decimals))}
						className="rounded border border-border px-3 disabled:opacity-50"
					>
						Max
					</button>
				</div>
				<p className="text-sm text-text-muted">
					Current value: {amount(form.value)}
				</p>
				<p className="text-sm text-text-muted">
					Available instantly:{" "}
					{form.maxInstant === undefined
						? "checking…"
						: amount(form.maxInstant)}
				</p>
				{form.openRequest !== null && (
					<p className="text-sm text-text-muted">
						Open request: {formatUnits(form.openRequest, form.shareDecimals)}{" "}
						shares
					</p>
				)}
			</div>

			{summary && (
				<dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
					{summary.fee !== null && (
						<>
							<dt className="text-text-muted">
								{`${requesting ? "Request fee" : "Withdraw fee"} (${formatFee(feeRate)})`}
							</dt>
							<dd className="text-right tabular-nums">{amount(summary.fee)}</dd>
						</>
					)}
					{instantFee && (
						<>
							<dt className="text-text-muted">
								{`Withdraw fee (${formatFee(feeRate)})`}
							</dt>
							<dd className="text-right tabular-nums">
								{formatUnits(instantFee.shares, form.shareDecimals)} shares (
								{amount(instantFee.value)})
							</dd>
						</>
					)}
					<dt className="text-text-muted">You receive</dt>
					<dd className="text-right tabular-nums">{amount(summary.payout)}</dd>
				</dl>
			)}

			{gated ? (
				<GateNotice id={reasonId} reason={gate} />
			) : (
				reason && (
					<p id={reasonId} className="text-sm">
						{reason}
					</p>
				)
			)}

			{form.wrongNetwork ? (
				<SwitchChainButton />
			) : (
				<button
					type="submit"
					disabled={gated || !enabled || pending}
					className="min-h-12 rounded-md bg-accent px-4 font-medium text-white disabled:opacity-50"
				>
					{buttonLabel(step)}
				</button>
			)}

			<TransactionFeedback state={form.tx} />
		</form>
	);
}

function reasonText(step: WithdrawStep, amount: (value: bigint) => string) {
	switch (step.kind) {
		case "no-position":
			return "You have no shares in this vault.";
		case "above-balance":
			return "The amount is above your current value.";
		case "checking":
			return "Checking how much the vault can pay now…";
		case "above-instant":
			return `The vault can pay up to ${amount(step.maxInstant)} now.`;
		case "request":
			return `Above what the vault can pay now, so this schedules a request${step.all ? " for all your shares" : ""}. You claim it once the curator releases the funds.${step.replaces ? " It replaces your open request, and that request's fee is not refunded." : ""}`;
		case "redeem":
			return "Redeems all your shares, so no dust is left.";
		default:
			return undefined;
	}
}

// The button names the path that runs (K16).
function buttonLabel(step: WithdrawStep) {
	if (step.kind === "redeem") return "Withdraw all";
	if (step.kind !== "request") return "Withdraw";
	if (step.replaces) return "Replace request";
	return step.all ? "Request all" : "Request withdrawal";
}
