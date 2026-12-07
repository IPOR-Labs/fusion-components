import { describe, expect, it } from "vitest";
import { formatAmount } from "./overview";

describe("formatAmount", () => {
	it("adds thousands separators and caps an 18-decimal value at 6 fraction digits", () => {
		expect(formatAmount(1234567891234567890123n, 18)).toBe("1,234.567891");
	});

	it("drops trailing zeros", () => {
		expect(formatAmount(1_000_000_000_000n, 6)).toBe("1,000,000");
	});
});
