import { base, katana, mainnet } from "viem/chains";
import { describe, expect, it } from "vitest";
import { config, rpcUrls, SUPPORTED_CHAINS } from "./wagmi-config";

describe("config connectors", () => {
	it("registers exactly injected, WalletConnect and Safe", () => {
		expect(config.connectors.map((c) => c.id).sort()).toEqual([
			"injected",
			"safe",
			"walletConnect",
		]);
	});
});

describe("rpcUrls", () => {
	it("example: one entry per supported chain, Alchemy URL from the key", () => {
		const urls = rpcUrls("key123");

		// Integer object keys come back sorted, so compare sorted ids.
		expect(Object.keys(urls).map(Number)).toEqual(
			SUPPORTED_CHAINS.map((chain) => chain.id).sort((a, b) => a - b),
		);
		expect(urls[base.id]).toBe("https://base-mainnet.g.alchemy.com/v2/key123");
	});

	it("leaves every chain undefined without a key, so viem uses its public RPC", () => {
		expect(rpcUrls("")[mainnet.id]).toBe(undefined);
		expect(rpcUrls(undefined)[base.id]).toBe(undefined);
	});

	it("leaves Katana on its public RPC, Alchemy has no endpoint for it", () => {
		expect(rpcUrls("key123")[katana.id]).toBe(undefined);
	});
});
