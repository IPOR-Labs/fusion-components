import { parseUnits } from "viem";

/** Decimal text to token units; undefined when it is not a valid amount. */
export function parseAmount(text: string, decimals: number) {
	const match = /^(\d*)(?:\.(\d*))?$/.exec(text);
	if (!match || text === "" || text === ".") return undefined;
	if ((match[2] ?? "").length > decimals) return undefined;
	return parseUnits(text, decimals);
}
