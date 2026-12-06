import { base, mainnet } from "viem/chains";
import { describe, expect, it } from "vitest";
import {
	config,
	RPC_ENV_KEYS,
	rpcUrls,
	SUPPORTED_CHAINS,
} from "./wagmi-config";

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
	it("example: one entry per supported chain, URL from its env key", () => {
		const urls = rpcUrls({
			VITE_RPC_URL_BASE_MAINNET: "https://base.example",
		});

		// Integer object keys come back sorted, so compare sorted ids.
		expect(Object.keys(urls).map(Number)).toEqual(
			SUPPORTED_CHAINS.map((chain) => chain.id).sort((a, b) => a - b),
		);
		expect(urls[base.id]).toBe("https://base.example");
	});

	it("leaves a chain without a URL undefined, so viem uses its public RPC", () => {
		expect(rpcUrls({ VITE_RPC_URL_ETHEREUM_MAINNET: "" })[mainnet.id]).toBe(
			undefined,
		);
	});

	it("names an env key for every supported chain", () => {
		for (const chain of SUPPORTED_CHAINS) {
			expect(RPC_ENV_KEYS[chain.id]).toMatch(/^VITE_RPC_URL_/);
		}
	});
});
