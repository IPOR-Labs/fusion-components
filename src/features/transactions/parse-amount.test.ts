import { describe, expect, it } from "vitest";
import { parseAmount } from "./parse-amount";

describe("parseAmount", () => {
	it("parses decimal text in token units", () => {
		expect(parseAmount("1.5", 6)).toBe(1_500_000n);
		expect(parseAmount(".5", 6)).toBe(500_000n);
		expect(parseAmount("2.", 6)).toBe(2_000_000n);
	});

	it("returns undefined for empty or invalid text", () => {
		expect(parseAmount("", 6)).toBeUndefined();
		expect(parseAmount("abc", 6)).toBeUndefined();
		expect(parseAmount("1.2.3", 6)).toBeUndefined();
		expect(parseAmount("-1", 6)).toBeUndefined();
	});

	it("rejects more decimals than the token has", () => {
		expect(parseAmount("1.1234567", 6)).toBeUndefined();
	});
});
