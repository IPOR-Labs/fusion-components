import { Claim } from "../claim/claim";
import { Deposit } from "../deposit/deposit";
import { Overview } from "../overview/overview";
import { Position } from "../position/position";
import { parseVaultQuery } from "../vault-input/parse-vault-query";
import { VaultProvider } from "../vault-input/vault-context";
import { VaultInput } from "../vault-input/vault-input";
import { SwitchChainButton } from "../wallet/switch-chain-button";
import { Wallet } from "../wallet/wallet";
import { Withdraw } from "../withdraw/withdraw";

export function AppShell() {
	const query = parseVaultQuery(window.location.search);

	return (
		<div className="min-h-dvh">
			<header className="flex items-center justify-between border-b border-border px-6 py-4">
				<h1 className="text-lg font-semibold">Fusion vault</h1>
				<Wallet />
			</header>
			<main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10">
				<VaultInput query={query} />
				{query.status === "ok" && (
					<VaultProvider vault={query}>
						<SwitchChainButton />
						<Overview />
						<Position />
						<Deposit />
						<Withdraw />
						<Claim />
					</VaultProvider>
				)}
			</main>
		</div>
	);
}
