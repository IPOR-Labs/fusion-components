import { formatEther, parseEther } from "viem";
import { base } from "viem/chains";

export interface AgentSpendLimits {
	/** Chains agent mode may sign and send on. Reads are never restricted. */
	sendChainIds: readonly number[];
	maxTransactions: number;
	/** Native currency, in wei. */
	maxTransactionValue: bigint;
	/** Native currency, in wei, across one run. */
	maxRunValue: bigint;
}

export interface AgentRunSpend {
	transactionCount: number;
	/** Native currency, in wei, broadcast so far in this run. */
	valueSent: bigint;
}

type RawAgentSpendLimits = Partial<
	Record<
		| "AGENT_SEND_CHAINS"
		| "AGENT_MAX_TXS"
		| "AGENT_MAX_TX_VALUE"
		| "AGENT_MAX_RUN_VALUE",
		string
	>
>;

// Base only by default: a transaction there costs a fraction of a cent, so an
// agent that loops spends little. 40 transactions is a few full flows.
const DEFAULTS = {
	AGENT_SEND_CHAINS: String(base.id),
	AGENT_MAX_TXS: "40",
	AGENT_MAX_TX_VALUE: "0.01",
	AGENT_MAX_RUN_VALUE: "0.1",
} as const;

const WHOLE_NUMBER = /^\d+$/;
const DECIMAL_AMOUNT = /^\d+(\.\d+)?$/;
const PREFIX = "[agent-mode]";

function read(raw: RawAgentSpendLimits, variable: keyof typeof DEFAULTS) {
	const value = raw[variable]?.trim();
	return value ? value : DEFAULTS[variable];
}

function refuse(variable: string, expectation: string): never {
	throw new Error(
		`${PREFIX} ${variable} ${expectation}. Fix it in .env and restart pnpm dev:agent.`,
	);
}

function nativeAmount(
	raw: RawAgentSpendLimits,
	variable: keyof typeof DEFAULTS,
) {
	const value = read(raw, variable);
	if (!DECIMAL_AMOUNT.test(value)) {
		refuse(variable, "must be an amount of native currency, e.g. 0.01");
	}
	return parseEther(value);
}

export function parseAgentSpendLimits(
	raw: RawAgentSpendLimits,
): AgentSpendLimits {
	const chainIds = read(raw, "AGENT_SEND_CHAINS")
		.split(",")
		.map((id) => id.trim());
	if (chainIds.some((id) => !WHOLE_NUMBER.test(id))) {
		refuse(
			"AGENT_SEND_CHAINS",
			"must be a comma-separated list of chain ids, e.g. 8453 or 8453,42161",
		);
	}
	const maxTransactions = read(raw, "AGENT_MAX_TXS");
	if (!WHOLE_NUMBER.test(maxTransactions)) {
		refuse("AGENT_MAX_TXS", "must be a whole number of transactions, e.g. 40");
	}
	return {
		sendChainIds: chainIds.map(Number),
		maxTransactions: Number(maxTransactions),
		maxTransactionValue: nativeAmount(raw, "AGENT_MAX_TX_VALUE"),
		maxRunValue: nativeAmount(raw, "AGENT_MAX_RUN_VALUE"),
	};
}

/** The parts of a viem `Chain` a refusal message needs. */
interface SendChain {
	id: number;
	name: string;
	nativeCurrency: { symbol: string };
}

export const sum = (values: readonly bigint[]) =>
	values.reduce((total, value) => total + value, 0n);

/** The refusal message, or undefined when the chain may sign and send. */
export function refuseOffAllowlistChain(args: {
	chain: SendChain;
	action: "sign" | "send";
	limits: AgentSpendLimits;
}): string | undefined {
	const { chain, action, limits } = args;
	if (limits.sendChainIds.includes(chain.id)) return undefined;
	return `${PREFIX} refusing to ${action} on ${chain.name} (chain ${chain.id}). AGENT_SEND_CHAINS allows ${limits.sendChainIds.join(", ")}; reads work on every chain.`;
}

/**
 * The refusal message for a send, or undefined when it fits every limit.
 * `callValues` holds the native currency of each transaction in the request.
 */
export function refuseAgentSend(args: {
	chain: SendChain;
	callValues: readonly bigint[];
	limits: AgentSpendLimits;
	spent: AgentRunSpend;
}): string | undefined {
	const { chain, callValues, limits, spent } = args;
	const symbol = chain.nativeCurrency.symbol;

	const offAllowlist = refuseOffAllowlistChain({
		chain,
		action: "send",
		limits,
	});
	if (offAllowlist) return offAllowlist;

	if (spent.transactionCount + callValues.length > limits.maxTransactions) {
		return `${PREFIX} refusing to send: this run has already broadcast ${spent.transactionCount} of the ${limits.maxTransactions} transactions AGENT_MAX_TXS allows. Restart pnpm dev:agent for a fresh budget.`;
	}

	const overLimit = callValues.find(
		(value) => value > limits.maxTransactionValue,
	);
	if (overLimit !== undefined) {
		return `${PREFIX} refusing to send ${formatEther(overLimit)} ${symbol} in one transaction: AGENT_MAX_TX_VALUE is ${formatEther(limits.maxTransactionValue)} ${symbol}.`;
	}

	const requested = sum(callValues);
	if (spent.valueSent + requested > limits.maxRunValue) {
		return `${PREFIX} refusing to send ${formatEther(requested)} ${symbol}: this run has already sent ${formatEther(spent.valueSent)} of the ${formatEther(limits.maxRunValue)} ${symbol} AGENT_MAX_RUN_VALUE allows.`;
	}

	return undefined;
}
