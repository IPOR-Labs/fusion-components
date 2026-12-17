import { parseAbi } from 'viem';

/**
 * `ExternalStateExecutor` views used to read a market's report freshness and big-change state.
 *
 * Mirrors `contracts/fuses/external_state/IExternalStateExecutor.sol` in ipor-fusion. `confirmCount()`
 * is deliberately absent: executors deployed before it existed (e.g. Sentinel's HYPE Basis USDC)
 * revert on it. The third value of `getBalanceFuseSnapshot()` is the big-change watermark on every
 * build (a confirm counter or a confirm timestamp).
 */
export const externalStateExecutorAbi = parseAbi([
  'function getOldestUpdateTimestamp() view returns (uint256 oldest)',
  'function stalenessMax() view returns (uint256 value)',
  'function getBalanceFuseSnapshot() view returns (uint256 totalBalance, uint256 bigChangeBps, uint256 watermark)',
]);
