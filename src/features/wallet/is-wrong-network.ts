/** True when a wallet is connected on another chain than the vault's. */
export const isWrongNetwork = (
  isConnected: boolean,
  walletChainId: number | undefined,
  vaultChainId: number,
) => {
  return isConnected && walletChainId !== vaultChainId;
};
