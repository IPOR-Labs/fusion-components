/**
 * WARNING: advanced option, for testing purposes only. Never use it in a
 * production environment. STORYBOOK_TEST_PRIVATE_KEY is exposed in the
 * browser, and anyone who can open the page can use it. If you don't know how
 * to use it, don't use it. Use it only in controlled, sandboxed environments.
 *
 * Agent mode's replacement for `src/wagmi-config.ts`, swapped in by
 * `vite.agent.config.ts`. Same chains and transports; the only connector is a
 * private-key wallet, already connected, with the spend limits around every
 * send and signature. Dev only: nothing under `src/features/` imports it and
 * `pnpm build` never reaches it.
 *
 * The console prints `[agent-mode] run <id> may send on chain(s) …` at boot.
 * `window.__agent` returns `{ address, chainId, balance, runId, limits, txs }`.
 * Sends and signatures beyond the limits (AGENT_SEND_CHAINS default 8453,
 * AGENT_MAX_TXS 40, AGENT_MAX_TX_VALUE 0.01, AGENT_MAX_RUN_VALUE 0.1) throw an
 * `[agent-mode]` refusal, and a refused send is logged in `txs` as `blocked`.
 * Reads and chain switching are never limited. The budget survives a reload
 * and resets when `pnpm dev:agent` restarts.
 */
import {
  type Address,
  BaseError,
  createClient,
  createWalletClient,
  type EIP1193RequestFn,
  formatEther,
  fromHex,
  getAddress,
  type Hex,
  http,
  numberToHex,
  type TransactionRequest,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createConfig, createConnector } from 'wagmi';
import {
  connect,
  getBalance,
  getConnection,
  getPublicClient,
  waitForTransactionReceipt,
  watchConnection,
} from 'wagmi/actions';
import {
  rpcUrls,
  SUPPORTED_CHAINS,
  type SupportedChainId,
} from '../wagmi-config';
import {
  type AgentRunSpend,
  parseAgentSpendLimits,
  refuseAgentSend,
  refuseOffAllowlistChain,
} from './spend-limits';

export { SUPPORTED_CHAINS, type SupportedChainId } from '../wagmi-config';

interface AgentTx {
  method: string;
  to: Address | undefined;
  /** Native currency, in wei, decimal notation. */
  value: string;
  hash: Hex | undefined;
  status: 'pending' | 'success' | 'reverted' | 'blocked';
  error: string | undefined;
}

/**
 * A viem error, not a plain one: viem rewrites a foreign throw from a provider
 * into "An unknown RPC error occurred.", which hides the `[agent-mode]` text.
 */
class AgentModeRefusalError extends BaseError {
  constructor(refusal: string) {
    super(refusal, { name: 'AgentModeRefusalError' });
  }
}

const requireRunId = (): string => {
  const runId = import.meta.env.AGENT_RUN_ID as string | undefined;
  if (!runId) {
    throw new Error(
      '[agent-mode] AGENT_RUN_ID is not set. Start agent mode with pnpm dev:agent.',
    );
  }
  return runId;
};

export const runId = requireRunId();

export const limits = parseAgentSpendLimits({
  AGENT_SEND_CHAINS: import.meta.env.AGENT_SEND_CHAINS,
  AGENT_MAX_TXS: import.meta.env.AGENT_MAX_TXS,
  AGENT_MAX_TX_VALUE: import.meta.env.AGENT_MAX_TX_VALUE,
  AGENT_MAX_RUN_VALUE: import.meta.env.AGENT_MAX_RUN_VALUE,
});

// viem's own error for a bad key names nothing useful, and the rejected value
// is never echoed: it would reach the console and screenshots.
const accountFromEnv = () => {
  try {
    return privateKeyToAccount(
      import.meta.env.STORYBOOK_TEST_PRIVATE_KEY as Hex,
    );
  } catch {
    throw new Error(
      '[agent-mode] needs STORYBOOK_TEST_PRIVATE_KEY set to 0x followed by 64 hex characters. Set it in .env and restart pnpm dev:agent.',
    );
  }
};

const account = accountFromEnv();

// sessionStorage keyed by the dev server's run id: a reload keeps the run's
// budget, a restart of pnpm dev:agent starts from zero. One send at a time is
// assumed: two concurrent sends would read the same spend.
const spendKey = `agent-mode:spend:${runId}`;

const readRunSpend = (): AgentRunSpend => {
  const stored = sessionStorage.getItem(spendKey);
  if (stored === null) return { transactionCount: 0, valueSent: 0n };
  const { transactionCount, valueSent } = JSON.parse(stored);
  return { transactionCount, valueSent: BigInt(valueSent) };
};

const recordRunSpend = (value: bigint) => {
  const spent = readRunSpend();
  sessionStorage.setItem(
    spendKey,
    JSON.stringify({
      transactionCount: spent.transactionCount + 1,
      valueSent: (spent.valueSent + value).toString(),
    }),
  );
};

const txs: AgentTx[] = [];
let balance = 0n;

const urls = rpcUrls(import.meta.env.VITE_ALCHEMY_API_KEY);
const transports = Object.fromEntries(
  SUPPORTED_CHAINS.map((chain) => [chain.id, http(urls[chain.id])]),
) as Record<SupportedChainId, ReturnType<typeof http>>;

const chainById = (chainId: number) => {
  const chain = SUPPORTED_CHAINS.find((candidate) => candidate.id === chainId);
  if (!chain)
    throw new Error(`[agent-mode] chain ${chainId} is not configured`);
  return chain;
};

const readRejection = (error: unknown) => {
  if (error instanceof BaseError) return error.shortMessage;
  return error instanceof Error ? error.message : String(error);
};

const refreshBalance = async (chainId: number) => {
  balance = (
    await getBalance(config, {
      address: account.address,
      chainId: chainId as SupportedChainId,
    })
  ).value;
};

// Settles a broadcast send's log entry from its receipt. Never awaited: the
// send already returned its hash, and an agent polls `window.__agent.txs`.
const track = async (entry: AgentTx, chainId: number) => {
  if (!entry.hash) return;
  try {
    const receipt = await waitForTransactionReceipt(config, {
      hash: entry.hash,
      chainId: chainId as SupportedChainId,
    });
    entry.status = receipt.status;
    if (receipt.status === 'reverted') entry.error = 'reverted';
    await refreshBalance(chainId);
  } catch (error) {
    console.error('[agent-mode] could not confirm a sent transaction', error);
  }
};

const agentConnector = () => {
  let chainId: number = SUPPORTED_CHAINS[0].id;
  let connected = true;

  return createConnector((wagmiConfig) => {
    const setChain = (id: number) => {
      chainById(id);
      chainId = id;
      wagmiConfig.emitter.emit('change', { chainId: id });
    };

    const sendTransaction = async (tx: TransactionRequest) => {
      const chain = chainById(chainId);
      const value = tx.value ? BigInt(tx.value) : 0n;
      const logged = { method: 'eth_sendTransaction', to: tx.to ?? undefined };

      const refusal = refuseAgentSend({
        chain,
        value,
        limits,
        spent: readRunSpend(),
      });
      if (refusal) {
        txs.push({
          ...logged,
          value: value.toString(),
          hash: undefined,
          status: 'blocked',
          error: refusal,
        });
        throw new AgentModeRefusalError(refusal);
      }

      let hash: Hex;
      try {
        const transport = transports[chain.id];
        // Real wallets pad the gas estimate; without it a vault call
        // estimated on the latest block can run out of gas once included.
        let gas = tx.gas ? BigInt(tx.gas) : undefined;
        if (gas === undefined) {
          const estimate = await getPublicClient(config, {
            chainId: chain.id,
          }).estimateGas({
            account: account.address,
            to: tx.to ?? undefined,
            data: tx.data,
            value,
          });
          gas = (estimate * 12n) / 10n;
        }
        hash = await createWalletClient({
          account,
          chain,
          transport,
        }).sendTransaction({
          to: tx.to ?? undefined,
          data: tx.data,
          value,
          gas,
        });
      } catch (error) {
        // Nothing was broadcast, but the attempt belongs in the log.
        txs.push({
          ...logged,
          value: value.toString(),
          hash: undefined,
          status: 'blocked',
          error: readRejection(error),
        });
        throw error;
      }

      // Counted only once the node accepted it: a rejected send pays no gas.
      recordRunSpend(value);
      const entry: AgentTx = {
        ...logged,
        value: value.toString(),
        hash,
        status: 'pending',
        error: undefined,
      };
      txs.push(entry);
      void track(entry, chain.id);
      return hash;
    };

    const refuseSigning = () => {
      const refusal = refuseOffAllowlistChain({
        chain: chainById(chainId),
        action: 'sign',
        limits,
      });
      if (refusal) throw new AgentModeRefusalError(refusal);
    };

    const request = async ({
      method,
      params,
    }: {
      method: string;
      params?: unknown;
    }) => {
      if (method === 'eth_chainId') return numberToHex(chainId);
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') {
        return [account.address];
      }
      if (method === 'personal_sign') {
        refuseSigning();
        const [data] = params as [Hex];
        return account.signMessage({ message: { raw: data } });
      }
      if (method === 'eth_signTypedData_v4') {
        refuseSigning();
        const [, typedData] = params as [Address, string];
        return account.signTypedData(JSON.parse(typedData));
      }
      if (method === 'eth_sendTransaction') {
        const [tx] = params as [TransactionRequest];
        return sendTransaction(tx);
      }
      if (method === 'wallet_switchEthereumChain') {
        const [{ chainId: hexId }] = params as [{ chainId: Hex }];
        setChain(fromHex(hexId, 'number'));
        return null;
      }
      // Reads go to the chain's RPC, unrestricted.
      const chain = chainById(chainId);
      const delegate = createClient({
        chain,
        transport: transports[chain.id],
      }).request as unknown as (args: {
        method: string;
        params?: unknown;
      }) => Promise<unknown>;
      return delegate({ method, params });
    };

    return {
      id: 'agent-private-key',
      name: 'Agent wallet',
      type: 'private-key',
      async connect({ chainId: requested } = {}) {
        if (requested) chainId = requested;
        connected = true;
        return { accounts: [account.address], chainId } as never;
      },
      async disconnect() {
        connected = false;
      },
      async getAccounts() {
        return [account.address];
      },
      async getChainId() {
        return chainId;
      },
      async isAuthorized() {
        return connected;
      },
      async switchChain({ chainId: id }) {
        setChain(id);
        return chainById(id);
      },
      async getProvider() {
        return { request: request as EIP1193RequestFn };
      },
      onAccountsChanged(accounts) {
        wagmiConfig.emitter.emit('change', {
          accounts: accounts.map((address) => getAddress(address)),
        });
      },
      onChainChanged(id) {
        wagmiConfig.emitter.emit('change', { chainId: Number(id) });
      },
      onDisconnect() {
        connected = false;
        wagmiConfig.emitter.emit('disconnect');
      },
    };
  });
};

export const config = createConfig({
  chains: SUPPORTED_CHAINS,
  connectors: [agentConnector()],
  multiInjectedProviderDiscovery: false,
  transports,
  batch: { multicall: true },
});

const pin = () => {
  const [connector] = config.connectors;
  if (!connector) return;
  connect(config, { connector }).catch((error) =>
    console.error('[agent-mode] could not connect the agent wallet', error),
  );
};

// Keeps the wallet connected: pressing Disconnect reconnects it, and the
// balance follows the connected chain.
watchConnection(config, {
  onChange(connection, previous) {
    if (connection.status === 'disconnected') pin();
    if (
      connection.chainId &&
      (connection.chainId !== previous.chainId ||
        connection.address !== previous.address)
    ) {
      void refreshBalance(connection.chainId).catch(() => {});
    }
  },
});
pin();

console.info(
  `[agent-mode] run ${runId} may send on chain(s) ${limits.sendChainIds.join(', ')}, up to ${limits.maxTransactions} transactions, ${formatEther(limits.maxTransactionValue)} per transaction and ${formatEther(limits.maxRunValue)} in total.`,
);

// A getter, so every read of `window.__agent` is computed fresh.
Object.defineProperty(window, '__agent', {
  configurable: true,
  get() {
    const { address, chainId } = getConnection(config);
    const spent = readRunSpend();
    const runValueLeft = limits.maxRunValue - spent.valueSent;
    return {
      address,
      chainId,
      balance: formatEther(balance),
      runId,
      limits: {
        sendChainIds: limits.sendChainIds,
        maxTransactions: limits.maxTransactions,
        transactionsLeft: Math.max(
          limits.maxTransactions - spent.transactionCount,
          0,
        ),
        maxTransactionValue: formatEther(limits.maxTransactionValue),
        maxRunValue: formatEther(limits.maxRunValue),
        runValueLeft: formatEther(runValueLeft > 0n ? runValueLeft : 0n),
      },
      txs,
    };
  },
});
