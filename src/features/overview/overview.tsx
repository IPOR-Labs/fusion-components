import type { ReactNode } from "react";
import { formatUnits } from "viem";
import { OverviewContext, useOverview } from "./overview-context";
import { useOverviewData } from "./use-overview-data";

/** The overview fed by live reads. Needs a VaultProvider above it. */
export function Overview() {
	return (
		<OverviewContext value={useOverviewData()}>
			<OverviewView />
		</OverviewContext>
	);
}

// A fee rate is 1e18 for 100%, so 16 decimals give percent.
export const formatFee = (fee: bigint) => `${formatUnits(fee, 16)}%`;

const amountFormat = new Intl.NumberFormat(undefined, {
	maximumFractionDigits: 6,
});

// A string input keeps every digit; a Number would round above 2^53.
export const formatAmount = (value: bigint, decimals: number) =>
	amountFormat.format(
		formatUnits(value, decimals) as Intl.StringNumericLiteral,
	);

export function OverviewView() {
	const data = useOverview();

	if (data.status === "loading") {
		return <p role="status">Loading vault…</p>;
	}
	if (data.status === "error") {
		return (
			<div role="alert" className="flex flex-col items-start gap-2">
				<p className="text-danger">
					Could not read this vault. Check the chain and the address.
				</p>
				<button
					type="button"
					onClick={data.retry}
					className="rounded border border-border px-3 py-1"
				>
					Retry
				</button>
			</div>
		);
	}

	const o = data.overview;
	const amount = (value: bigint) =>
		`${formatAmount(value, o.assetDecimals)} ${o.assetSymbol}`;

	return (
		<section aria-labelledby="overview-heading" className="flex flex-col gap-6">
			<h2 id="overview-heading" className="text-xl font-semibold">
				{o.name}
			</h2>
			<dl className="grid grid-cols-2 gap-x-6 gap-y-3">
				<Row label="Asset">{o.assetSymbol}</Row>
				<Row label="Share price">{amount(o.sharePrice)}</Row>
				<Row label="Supply cap">{o.cap ? amount(o.cap.assets) : "No cap"}</Row>
				<Row label="Deposit fee">{formatFee(o.depositFee)}</Row>
				<Row label="Withdraw fee">
					{o.withdrawFee === null
						? "No WithdrawManager"
						: formatFee(o.withdrawFee)}
				</Row>
				<Row label="Request fee">
					{o.requestFee === null
						? "No WithdrawManager"
						: formatFee(o.requestFee)}
				</Row>
			</dl>
			{o.cap && (
				<div className="flex flex-col gap-1">
					<label htmlFor="vault-capacity" className="text-sm text-text-muted">
						Capacity used
					</label>
					{/* Cap and supply are both in shares, so the ratio is exact. */}
					<progress
						id="vault-capacity"
						max={Number(o.cap.shares)}
						value={Number(o.totalSupply)}
						className="w-full accent-accent"
					/>
				</div>
			)}
		</section>
	);
}

function Row(props: { label: string; children: ReactNode }) {
	return (
		<>
			<dt className="text-text-muted">{props.label}</dt>
			<dd className="text-right tabular-nums">{props.children}</dd>
		</>
	);
}
